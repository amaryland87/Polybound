# Polybound

A tactical two-player polyomino game on a 14×14 grid. Play a friend on the same screen, a friend online, an AI (Easy, Medium, Hard), climb 100 levels, or take on the daily mini challenge. New players can start with a six-lesson interactive tutorial.

## Run locally

**Prerequisites:** Node.js

1. Install dependencies: `npm install`
2. Start the dev server: `npm run dev` (http://localhost:3000)

**Trying any level:** development builds have a **DEV: LEVELS** button on the menu that opens any of the 100 levels, cleared or not, with unlimited lives. `http://localhost:3000/?level=46` goes straight to one. For a development build you can host, run `NODE_ENV=development npx vite build --mode development --outDir dist-dev`.

Other scripts: `npm test` runs the unit tests (Vitest), `npm run typecheck` runs TypeScript, and `npm run build` makes a production build in `dist/`.

**Music:** the background playlist is composed in code (`utils/lofiSynth.ts`) but the game plays a recording of it, `public/music/lofi-loop.m4a`, because synthesizing every note live drains the battery. After changing the synth, run `npm run render-music` to re-record it (needs Playwright with Chromium and `ffmpeg`).

## Rules in brief

- Your first piece must touch your home row (Crimson: bottom, Cobalt: top).
- Each new piece must touch your own pieces corner to corner, never side by side.
- **The Core** (the gold 4×4 in the middle) is worth double, and it's the only place your pieces can sit side by side: two of your squares may share a side only when *both* are inside it. Each piece still needs a corner touch.
- **Bridge pieces** have dashed squares that can hop over opponent squares (and rocks) without capturing them. Bridge squares never connect: only solid squares can touch your home row or link corner to corner, and later pieces can't link to a bridge square.
- **Rocks** appear on daily challenge boards. Nobody can place on them, and they count as walls for enclosing.
- A player with no legal move is skipped. The game ends when neither player can move, when someone resigns, or when a clock runs out.
- Scoring: +1 per square you place, +1 more per square in the Core, +2 for each opponent piece that ends up enclosed (every edge touching a square, a rock or the board edge, whoever closed the last gap), and +3 for placing every piece.

## Controls

Click or tap a piece, then click or drag on the board to place it.
`R` or right-click rotates, `F` flips, `Esc` deselects, and `H` toggles the move-hint diamonds.
Keyboard only: tab to a piece in the tray, press Space, move it with the arrow keys and press Enter.

## Features

- **Menu:** a bottom tab bar switches between Locker, Puzzles, Play, Daily and Awards. The Play tab is a scrolling map of the 100 levels, with a big PLAY button for the next level and Quick Match for any other game.
- **Daily mini challenge:** a quick game on a 10×10 board with a 9-piece hand, mirrored rocks and one of the seven rivals. The board, hand and rival come from the date, so everyone gets the same game on the same day. You get **three tries** to win it (Daily Puzzle days too: resetting a puzzle after a move or leaving it part way uses a try), with no AI hints; a try counts as soon as it starts, and a win ends the day, so the score you share is a real one. Win to keep your streak 🔥 going, then share your result, Wordle style: the tries you took (`2/3`, or `X/3`), the score of each try, a row of your moves in the last one, and your week so far. Once the day is over, the Daily card's button becomes Share Result. Tap the streak on the menu for **This Week**, a Monday-to-Sunday leaderboard of your best daily scores. Add friends by pasting the result they shared; each share carries their whole week. There's no server, so this is a friends board rather than a global one.
- **Puzzles:** six set positions with a goal to reach in one or two moves (enclose a piece, take the Core, hop a wall). Solved puzzles are ticked off on the menu.
- **AI hints:** in Quick Match and levels (not the Daily), the Ask AI button sets the strongest AI's best move on the board for you to confirm. One hint is free each day, every 3 wins against the AI (Quick Match or levels) earn one more, and more come in packs from the hint shop. In the iOS app, purchases go through StoreKit via RevenueCat (`utils/revenuecat.ts`), with prices shown in the player's local currency; this needs `VITE_REVENUECAT_IOS_KEY` set at build time (see `.env.example`). The website has no checkout: development builds grant packs for free, and production web builds (or an iOS build without the key) say purchases aren't available.
- **100 levels** in ten worlds (`utils/levels.ts`), each generated from its number so everyone gets the same ones. Seven named rivals take turns, each with its own style (Core hoarder, hunter, blocker, look-ahead…), and they get sharper as you climb: less randomness and deeper look-ahead. Later levels add rocks (scattered, walls with gaps, Core guards), bigger boards, a clock, and goals on top of winning (hold the Core, win big, place most of your hand, keep every piece safe, hold squares in the rival's half, and on levels with them cover gems, bridge over water or shatter ice; from world 6 a regular level may ask for every piece placed, and from world 6 bosses ask for two easier goals at once). Each world follows the same sawtooth: it opens with a breather, then easy, medium and hard levels take turns, with another breather after the hardest stretch. Medium levels carry the goals; hard levels get a sharper rival (and, from World 8, one extra piece). Every 10th level is a boss: an extra piece for the rival, a goal, and a clock in every other world. No level gives the rival the first move or a piece already down, because an extra move decides this game more than anything else. Levels the formulas leave out of line are tuned by hand in `LEVEL_TUNING`, found by simulating every level against AI stand-ins for players. Each level shows its rival, obstacles and goal on an intro card, and earns 1–3 stars by winning margin; clearing it unlocks the next. Level games are played in their world's colours.
- **Lives:** levels use up to 7 lives, with one coming back every 15 minutes. Losing or resigning a level costs a life (winning or a draw doesn't), but **World 1 is free**: levels 1–10 never cost a life, which the level cards say, and clearing level 10 says lives count from World 2 on. **Unlimited lives** (1 or 3 hours) are sold in the lives screen, and 30 minutes come with every boss clear and as a bonus wheel prize.
- **Continue after a loss:** when a level is about to be lost (you're behind or missed the goal once no moves remain, or your clock ran out), you can keep playing instead: **undo your last 2 turns**, **remove one of the rival's pieces** (the rival keeps its points), or, when the clock ran out, add **30 seconds**. Each is paid with its booster if you hold one (Undo, Shockwave), otherwise with coins, and each continue in a try costs more than the last (up to 5 a try). An option is only offered when it could still win the level, goal included (`utils/continues.ts`), and the offer says honestly how far behind you are. Missing only the goal never costs a life, so turning that offer down is free.
- **Coins:** one soft currency (`utils/coins.ts`), earned by level wins (30, 45 or 60 for one to three stars, and a bonus for a first boss clear), the Daily and the Spin Wheel, and sold in packs. Coins pay for continues, single boosters in the Shop and life refills. An empty booster in a level shows a **+** and opens the Shop on it.
- **Boosters** (levels only, one of each per level, `utils/boosterPower.ts`):
  - **Undo** takes back your last move.
  - **Shockwave** clears a 2×2 area of rocks and rival squares, and each rival square it clears moves its point to you. Tap to aim (the banner shows the score swing), tap again to fire.
  - **Wild Square** is a single square that goes on any empty square, with no corner or side rules. It's a free action: you keep your turn.
  - **Core Bridge** is a 3-long bridge whose middle hops over anything and whose star end scores double anywhere on the board. Also a free action, except on a turn you've already fired a Shockwave (then a Wild Square or Core Bridge uses your move). If none of your pieces fit, you're offered a Wild Square or Core Bridge you hold before your turn is skipped.
  - **Swap** takes the unplayed rival piece you choose (they lose it) for one of yours that you give up.
  - **Combo:** two different boosters (not Undo) on the same turn add half that turn's move score on top, at most +4.
  - Before you spend one, its first tap says what it's worth right now (the best spot, blast or trade), and every booster lands with a zoom, a burst and its points floating up.
  - They arrive one at a time: Undo on level 3, Shockwave on level 5, Wild Square on level 7, Core Bridge on level 9 and Swap on level 14, each with a card that explains it and one on the house.
- **Before you start:** the level card offers picks for coins (`utils/preLevel.ts`): **Head Start** (the strongest AI puts your best opening piece down, 100 coins) or **Rival Naps** (the rival skips its first turn, 100 coins), one or the other and never on a boss level, plus a **Core Bridge** in hand (50 coins).
- **Help on tough levels:** losing a level twice in a row gives the next try a free Core Bridge in your hand (and a Wild Square after four), and the rival plays a little looser. From the third loss in a row the rival also loses its extra piece. Winning resets it (`utils/levelHelp.ts`).
- **Awards:** nineteen achievements (wins, enclosures, Core squares, big scores, levels and stars, daily streaks, puzzles) with progress bars, announced on the end screen when reached.
- **Locker:** board themes and piece skins unlocked by wins, levels cleared, streaks, enclosures and Core control.
- **Piece tray:** always one or two rows, so it looks the same in every game; a hand too big for two rows scrolls sideways.
- **Live feedback:** a glow on the opponent's newest piece (with its last three moves numbered), the words CORE ×2 inside the Core for your first few games, a Core control bar, a points preview on the piece you're placing, a red marker on the exact edge that makes a move illegal, and a dashed **+2** on the last open side of any piece.
- **Post-game summary:** score, rewards, a details table, and **Replay**: step through the game move by move (or let it play), with the score after each move.
- **Rating:** Quick Match games against the AI are rated (Elo, starting at 1000; Easy, Medium and Hard play at fixed ratings), shown on the Battle tab and on the end screen with the change.
- **Undo:** an Undo button (tap twice to confirm) in Easy and Medium Quick Match against the AI. There's no free undo in Local 1v1, Hard, online games or the Daily; levels have the Undo booster instead.
- **Saved games:** a game against the AI or a local friend is saved in the browser and can be resumed from the menu.
- **New game:** the menu's New Game button opens a setup screen for the opponent and time limit. A coin flip decides who moves first; in a rematch (Quick Match, Local 1v1 or online), whoever lost moves first. Win/loss records are kept per mode.
- **Settings** (gear on the menu): sound and vibration, move hints, the Locker, the tutorial and the rules. In a game, the pause button opens sound, hints, the rules and the way back to the menu; offline clocks stop while it's open.
- **Online play:** one player creates a room and shares the 5-letter code or invite link. Moves travel directly between the two browsers over WebRTC ([PeerJS](https://peerjs.com)). Only the initial matchmaking goes through PeerJS's free public server. To use your own [PeerServer](https://github.com/peers/peerjs-server) instead, build with `VITE_PEER_SERVER=https://your-host/path`. Some strict networks block direct connections; there is no relay (TURN) server. In the iOS app, invite links open the app straight into the lobby (Universal Links, see [IOS.md](IOS.md)).
- **Offline and installable:** production builds include a web app manifest and a service worker (generated by the plugin in `vite.config.ts` from `pwa/sw.js`), so the game can be added to a home screen and works offline after the first visit.
- **AI in a Web Worker:** the AI searches off the main thread, so the page stays responsive while it thinks.
- **Haptics:** each event feels different: a light tap to place, a rising run of taps for Core squares, a thump and a success buzz for an enclosure, a warning for an illegal move, and success or error at the end.
- **Reduce motion:** follows the device setting, and Settings has a switch to turn it on regardless. It stops shaking, pulsing and confetti.
- **Accessibility:** Crimson squares carry a dot and Cobalt squares a ring, so colour isn't needed to tell them apart. Moves and piece positions are announced to screen readers.

## iOS app

The game is also set up as an iOS app with Capacitor (`ios/`). See [IOS.md](IOS.md) for building it on a Mac, shipping to the App Store, and what's left to do.

## Deployment

Pull requests run type-checking, tests and a build (`.github/workflows/ci.yml`). Pushes to `main` are published to sometimesfunctional.com/polybound/ by `.github/workflows/deploy.yml`.
