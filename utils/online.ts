// Peer-to-peer connection for online games, using PeerJS and its free public signalling server.
// Nothing about the game goes through a server: once connected, moves travel directly between browsers.
import type { DataConnection, Peer, PeerOptions } from 'peerjs';
import { ChannelState, isChannelState, NetMessage, parseWire, PROTOCOL_VERSION, ReliableChannel, WireMessage } from './netProtocol';
import { onAppStateChange } from './native';

const ID_PREFIX = 'polybound-v1-';
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I/L
export const CODE_LENGTH = 5;

// Optional self-hosted PeerServer, e.g. VITE_PEER_SERVER=https://peer.example.com/polybound at build time
function peerOptions(): PeerOptions {
  const server = import.meta.env.VITE_PEER_SERVER as string | undefined;
  if (!server) return { debug: 0 };
  const url = new URL(server);
  const secure = url.protocol === 'https:';
  return { host: url.hostname, port: Number(url.port) || (secure ? 443 : 80), path: url.pathname, secure, debug: 0 };
}

export const makeCode = () =>
  Array.from({ length: CODE_LENGTH }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');

export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);

// The room code in an invite link (…/polybound/?join=ABCDE), or '' when the link carries none
export function joinCodeFromUrl(url: string): string {
  try {
    const code = normalizeCode(new URL(url).searchParams.get('join') ?? '');
    return code.length === CODE_LENGTH ? code : '';
  } catch {
    return '';
  }
}

export interface Link {
  send: (msg: NetMessage) => void;
}

export interface LinkEvents {
  onCode?: (code: string) => void; // host only: the room code is ready to share
  onOpen: (link: Link) => void;
  onMessage: (msg: NetMessage) => void;
  onDrop?: () => void; // the link went quiet mid-game; it is being restored
  onResume?: () => void; // the link is back and nothing was lost
  onClose: () => void; // the other player left, or never came back
  onError: (text: string) => void;
}

function describe(err: { type?: string; message?: string }): string {
  switch (err.type) {
    case 'peer-unavailable': return 'No game found with that code.';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed': return "Couldn't reach the matchmaking server. Check your connection and try again.";
    case 'browser-incompatible': return "This browser doesn't support online play.";
    default: return err.message || 'Connection failed.';
  }
}

const TICK_MS = 2000;
// Silence this long (while this page is in the foreground) means the link is gone
const SILENCE_MS = 9000;
// However long a player was away, their page gets this long to find the other one again once it's back in front
const MIN_RETRY_MS = 30000;
// A dial that hasn't opened by now is abandoned and tried again
const DIAL_TIMEOUT_MS = 8000;
// How long a game waits for a player who went away (a phone call, a locked phone, a lost signal) before ending
export const RESUME_WINDOW_MS = 10 * 60 * 1000;

// What a page saves to pick an online game back up after it reloads
export interface LinkSnapshot {
  v: number; // PROTOCOL_VERSION
  role: 'host' | 'guest';
  code: string;
  token: string; // the guest's
  guestToken: string | null; // the host's record of its guest
  channel: ChannelState;
  lastHeard: number;
}

export function parseLinkSnapshot(v: unknown): LinkSnapshot | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as Record<string, unknown>;
  if (s.v !== PROTOCOL_VERSION || (s.role !== 'host' && s.role !== 'guest')) return null;
  if (typeof s.code !== 'string' || normalizeCode(s.code).length !== CODE_LENGTH || typeof s.token !== 'string') return null;
  if (s.guestToken !== null && typeof s.guestToken !== 'string') return null;
  if (typeof s.lastHeard !== 'number' || !isChannelState(s.channel)) return null;
  // Past the window the other player has given up on us
  if (Date.now() - s.lastHeard > RESUME_WINDOW_MS) return null;
  return s as unknown as LinkSnapshot;
}

export interface LinkHandle {
  // Ends the link. With farewell (the default) the other player is told you left.
  close: (farewell?: boolean) => void;
  // The state to save, once a game is under way
  snapshot: () => LinkSnapshot | null;
}

const makeToken = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

// Opens a connection as host (code omitted) or guest, or picks up a saved one after the page reloaded.
//
// Once a game is under way the link survives drops: an app sent to the background, a phone call, a switch from
// Wi-Fi to mobile data. Both pages keep their place, the guest dials the host's room again, and any game messages
// the other side missed are sent again. Only a goodbye from the other player, or a long absence, ends it.
export function connect(events: LinkEvents, joinCode?: string, resume?: LinkSnapshot): LinkHandle {
  const isGuest = resume ? resume.role === 'guest' : joinCode !== undefined;
  const hostId = isGuest ? ID_PREFIX + normalizeCode(resume ? resume.code : joinCode!) : '';
  const token = resume?.token ?? makeToken(); // lets the host tell its own guest coming back from a stranger
  const channel = new ReliableChannel(resume?.channel);

  let PeerCtor: typeof Peer | null = null;
  let peer: Peer | null = null;
  let myId = resume && !isGuest ? ID_PREFIX + normalizeCode(resume.code) : ''; // host: its room id, kept across reconnects
  let conn: DataConnection | null = null;
  let guestToken: string | null = resume?.guestToken ?? null;
  let closed = false;
  let opened = !!resume; // the first connection has opened; from here on drops are recovered
  let live = false;
  let closeNotified = false;
  let lastHeard = resume?.lastHeard ?? 0;
  let giveUpAt = resume ? Math.max(lastHeard + RESUME_WINDOW_MS, Date.now() + MIN_RETRY_MS) : 0;
  let dialAt = 0;
  let failedDials = 0;

  let helloTimer = 0;
  const stopHello = () => { if (helloTimer) { window.clearInterval(helloTimer); helloTimer = 0; } };
  let tickTimer = 0;

  const raw = (c: DataConnection | null, msg: WireMessage) => {
    if (!c?.open) return;
    try { c.send(msg); } catch { /* a dying channel; the watchdog notices */ }
  };

  const link: Link = {
    send: msg => raw(conn, channel.wrap(msg)),
  };

  const finish = (notify: boolean) => {
    if (closed) return;
    if (notify && !closeNotified) {
      closeNotified = true;
      events.onClose();
    }
    shutdown(false);
  };

  const drop = () => {
    if (closed || !opened || !live) return;
    live = false;
    // The window runs from the last word heard: a page that slept through a phone call has already used up that time
    giveUpAt = Math.max(lastHeard + RESUME_WINDOW_MS, Date.now() + MIN_RETRY_MS);
    failedDials = 0;
    dialAt = 0;
    events.onDrop?.();
    tick();
  };

  const restore = () => {
    if (closed || live) return;
    live = true;
    lastHeard = Date.now();
    failedDials = 0;
    events.onResume?.();
  };

  // Brings the other side up to date: what we've seen, and every game message they haven't confirmed
  const sync = (c: DataConnection) => {
    raw(c, { t: 'ping', ack: channel.ack });
    for (const env of channel.pending()) raw(c, env);
  };

  const wire = (c: DataConnection) => {
    const previous = conn;
    conn = c;
    if (previous && previous !== c) previous.close();

    const pc = (c as unknown as { peerConnection?: RTCPeerConnection }).peerConnection;
    const onIce = () => {
      if (c === conn && pc && (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed')) drop();
    };
    pc?.addEventListener('iceconnectionstatechange', onIce);

    c.on('open', () => {
      if (closed || c !== conn) return;
      lastHeard = Date.now();
      if (!opened) {
        opened = true;
        live = true;
        events.onOpen(link);
        raw(c, { t: 'hello', v: PROTOCOL_VERSION });
        // Messages sent the instant a channel opens can be lost, so the guest repeats its hello until the host answers
        if (isGuest) helloTimer = window.setInterval(() => raw(conn, { t: 'hello', v: PROTOCOL_VERSION }), 700);
      } else {
        restore();
      }
      sync(c);
    });
    c.on('data', data => {
      if (closed || c !== conn) return;
      const msg = parseWire(data);
      if (!msg) return;
      lastHeard = Date.now();
      if (!live && opened) {
        restore();
        sync(c);
      }
      switch (msg.t) {
        case 'hello':
          if (msg.v !== PROTOCOL_VERSION) {
            events.onError('Your opponent is running a different version of the game. Both of you should reload the page.');
            return;
          }
          events.onMessage(msg);
          break;
        case 'ping':
          channel.confirm(msg.ack);
          // Anything still unconfirmed went missing on the way; send it again (repeats are ignored on arrival)
          if (channel.unconfirmed) for (const env of channel.pending()) raw(c, env);
          break;
        case 'env': {
          stopHello();
          const m = channel.accept(msg);
          if (m) events.onMessage(m);
          break;
        }
        case 'bye':
          finish(true);
          break;
      }
    });
    c.on('close', () => {
      pc?.removeEventListener('iceconnectionstatechange', onIce);
      if (c !== conn) return;
      conn = null;
      if (closed) return;
      if (!opened) {
        stopHello();
        finish(true);
      } else {
        drop();
      }
    });
    c.on('error', err => {
      if (closed || c !== conn || opened) return;
      events.onError(describe(err));
    });
  };

  const dial = () => {
    if (!peer || peer.destroyed || !peer.open) return;
    dialAt = Date.now();
    wire(peer.connect(hostId, { reliable: true, metadata: { token } }));
  };

  const makePeer = (id: string | null) => {
    if (!PeerCtor || closed) return;
    const p = id ? new PeerCtor(id, peerOptions()) : new PeerCtor(peerOptions());
    peer = p;
    p.on('open', () => {
      if (closed || p !== peer) return;
      if (!opened) {
        if (isGuest) dial();
        else events.onCode?.(myId.slice(ID_PREFIX.length));
      } else if (isGuest && !live) {
        dial();
      }
    });
    p.on('connection', c => {
      if (closed || p !== peer) { c.close(); return; }
      const t = (c.metadata as { token?: unknown } | undefined)?.token;
      // One opponent per room: the first guest in, and later that same guest coming back
      if (guestToken === null && !conn && typeof t === 'string') guestToken = t;
      if (typeof t !== 'string' || t !== guestToken) { c.close(); return; }
      wire(c);
    });
    p.on('error', err => {
      if (closed || p !== peer) return;
      if (!opened) {
        if (err.type === 'unavailable-id' && !isGuest && !conn) {
          // The random room code is taken: pick another
          p.destroy();
          myId = ID_PREFIX + makeCode();
          makePeer(myId);
          return;
        }
        events.onError(describe(err));
        return;
      }
      // Mid-game, every failure (the host not back yet, the server unreachable, our old room id not released yet)
      // is retried by the tick
    });
  };

  // Runs every few seconds, and at once when the app comes back to the foreground or the network returns
  const tick = () => {
    if (closed || !opened) return;
    const now = Date.now();
    const foreground = typeof document === 'undefined' || document.visibilityState !== 'hidden';
    if (live) {
      // A page in the background may be paused; it judges the silence once it's back in front
      if (foreground && now - lastHeard > SILENCE_MS) drop();
      else raw(conn, { t: 'ping', ack: channel.ack });
      return;
    }
    if (!foreground) return;
    if (now > giveUpAt) {
      finish(true);
      return;
    }
    if (!peer || peer.destroyed) {
      makePeer(isGuest ? null : myId);
      return;
    }
    if (peer.disconnected) {
      try { peer.reconnect(); } catch { peer.destroy(); }
      return;
    }
    if (isGuest && peer.open && (!dialAt || now - dialAt > DIAL_TIMEOUT_MS)) {
      // After a few unanswered dials, start over with a fresh link to the matchmaking server
      if (dialAt && ++failedDials % 3 === 0) {
        peer.destroy();
        makePeer(null);
        return;
      }
      dial();
    }
  };

  const onWake = () => {
    if (!closed && opened && !live) giveUpAt = Math.max(giveUpAt, Date.now() + MIN_RETRY_MS);
    tick();
  };
  const removeWake = onAppStateChange(active => { if (active) onWake(); });
  window.addEventListener('online', onWake);
  window.addEventListener('pageshow', onWake);

  function shutdown(farewell: boolean) {
    if (closed) return;
    if (farewell && opened) raw(conn, { t: 'bye' });
    closed = true;
    stopHello();
    window.clearInterval(tickTimer);
    removeWake();
    window.removeEventListener('online', onWake);
    window.removeEventListener('pageshow', onWake);
    const c = conn;
    const p = peer;
    conn = null;
    peer = null;
    // Give the goodbye a moment to leave before the channel closes
    window.setTimeout(() => { c?.close(); p?.destroy(); }, farewell ? 300 : 0);
  }

  void (async () => {
    try {
      PeerCtor = (await import('peerjs')).Peer;
    } catch {
      if (!closed) events.onError("Couldn't load online play. Check your connection and try again.");
      return;
    }
    if (closed) return;
    if (!isGuest && !myId) myId = ID_PREFIX + makeCode();
    makePeer(isGuest ? null : myId);
    tickTimer = window.setInterval(tick, TICK_MS);
  })();

  if (resume) events.onOpen(link);

  return {
    close: (farewell = true) => shutdown(farewell),
    snapshot: () => (opened && !closed ? {
      v: PROTOCOL_VERSION,
      role: isGuest ? 'guest' : 'host',
      code: isGuest ? hostId.slice(ID_PREFIX.length) : myId.slice(ID_PREFIX.length),
      token,
      guestToken,
      channel: channel.save(),
      lastHeard: live ? Date.now() : lastHeard,
    } : null),
  };
}
