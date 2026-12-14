# Polybound for iOS

The iOS app wraps the same web game with [Capacitor](https://capacitorjs.com). The Xcode project lives
in `ios/` and loads the built game from `dist/`. Game logic, UI and saves are shared with the website.

## What's already set up

- **Xcode project** (`ios/App`) using Swift Package Manager, so CocoaPods isn't needed.
- **Bundle ID** `com.sometimesfunctional.polybound` (in `capacitor.config.ts`). Change it before the
  first App Store upload if you want a different one; it can't change afterwards.
- **App icon** (1024×1024, no transparency) and a **launch screen** in the game's colours. Sources are
  in `resources/`.
- **Portrait only**, full screen on iPad, light status bar text, no rubber-band scrolling, no text
  selection or long-press callouts.
- **Native features** through `utils/native.ts`:
  - Taptic Engine haptics on placing pieces and enclosures (iPhones ignore the web vibration API).
  - The native share sheet for invite links and daily results.
  - Invite and share links point to the website (`WEB_URL`), not the app's internal address.
  - The launch screen stays up until the first screen has drawn.
  - Online games pause their clock when the app goes to the background (`onAppStateChange`).
  - Invite links (`?join=CODE`) open the app straight into the online lobby once the website hosts
    the association file (see **Invite links open the app** below).
- **Saves are durable.** `utils/kv.ts` mirrors every save to `@capacitor/preferences` (UserDefaults),
  so iOS clearing web storage under low space doesn't lose progress or purchases.
- **In-app purchases** through RevenueCat (`utils/revenuecat.ts`), with localized StoreKit prices.
- **Game Center** bridge (`ios/App/App/GameCenterPlugin.swift`, `utils/gameCenter.ts`) and its entitlement.
- **Privacy manifest** (`ios/App/App/PrivacyInfo.xcprivacy`): no tracking, UserDefaults access declared.
  Capacitor and RevenueCat ship their own manifests.
- **Fonts are bundled** (`public/fonts`), so the app looks right with no connection.
- `ITSAppUsesNonExemptEncryption` is `false`: the app only uses standard HTTPS/WebRTC encryption,
  so App Store Connect won't ask the export-compliance question on every upload.

## Build and run (needs a Mac)

Requirements: macOS with **Xcode 26+**, **Node 24+** (the Capacitor 9 command-line tool needs it), and
an Apple ID. A paid Apple Developer Program membership ($99/year) is needed to put it on TestFlight or
the App Store; a free Apple ID is enough to run it on your own phone.

```sh
npm install
npm run ios        # builds the game, copies it into the Xcode project and opens Xcode
```

In Xcode:

1. Select the **App** target → **Signing & Capabilities** → pick your **Team**.
2. Choose a simulator or your plugged-in iPhone at the top and press **Run** (⌘R).

After changing the game's code, run `npm run ios:sync` (or `npm run ios` again) to copy the new
build into the app.

## Shipping to the App Store

1. In [App Store Connect](https://appstoreconnect.apple.com), create the app with the same bundle ID.
2. In Xcode set the version (**General → Identity**): Version `1.0`, Build `1`. Raise the build
   number for every upload.
3. **Product → Archive**, then **Distribute App → App Store Connect**. Test it through TestFlight.
4. Fill in the listing: screenshots (6.9" and 6.5" iPhone, plus iPad if you keep iPad support),
   description, keywords, a support URL and a **privacy policy URL**.
5. **App Privacy**: the game stores progress only on the device and has no accounts, ads or
   analytics, but it is **not** "Data Not Collected": RevenueCat receives purchase history and an
   app user ID (the Game Center player ID when signed in), and online play goes through PeerJS's
   public matchmaking server. Answer using
   [RevenueCat's App Privacy guide](https://www.revenuecat.com/docs/platform-resources/apple-platform-resources/apple-app-privacy)
   (typically Purchases and Identifiers, used for app functionality, not for tracking), and keep
   `public/privacy.html` consistent with what you declare.

## Still to do before a store release

These are the gaps between "runs on an iPhone" and "ready for review". Roughly in priority order:

- [ ] **Set up Game Center in App Store Connect.** The capability is already in `App.entitlements`;
      check that **Signing & Capabilities** in Xcode shows Game Center once your Team is selected.
      - In App Store Connect → **Game Center → Leaderboards**, create:
        `polybound.leaderboard.stars`, `polybound.leaderboard.streak`, and `polybound.leaderboard.best_score`.
      - Achievements map automatically to `polybound.achievement.<id>` (with hyphens replaced by underscores).
- [x] **Configure RevenueCat & In-App Purchases.** Before submitting, build with
      `VITE_REVENUECAT_IOS_KEY` in `.env` (without it the release build says purchases are
      unavailable) and buy each product once in the sandbox or on TestFlight.
      - In App Store Connect → **In-App Purchases**, create these Consumable products (matching `utils/store.ts`):
        - `polybound.coins.300` ($0.99 — 300 Coins)
        - `polybound.coins.1200` ($2.99 — 1200 Coins)
        - `polybound.hints.5` ($0.99 — 5 AI Hints)
        - `polybound.hints.20` ($2.99 — 20 AI Hints)
        - `polybound.lives.refill` ($0.99 — Refill to 7 Lives)
        - `polybound.lives.unlimited1h` ($1.99 — 1 hour of Unlimited Lives)
        - `polybound.lives.unlimited3h` ($3.99 — 3 hours of Unlimited Lives)
        - `polybound.boosters.starter` ($1.99 — Booster Pack, +2 each)
        - `polybound.boosters.mega` ($4.99 — Mega Booster Pack, +6 each)
      - Connect your App Store Connect app in [RevenueCat](https://app.revenuecat.com), import the 9 products,
        and set `VITE_REVENUECAT_IOS_KEY` in `.env` (see `.env.example`).
- [ ] **Invite links open the app.** The app side is done: the Associated Domains entitlement
      (`applinks:sometimesfunctional.com`) and the handler in `App.tsx` (`onAppLinkOpen`), which opens
      the lobby with the code filled in (or, mid-game, fills it in and leaves the game alone). Left to do:
      1. Copy `resources/universal-links/apple-app-site-association`, replacing `TEAMID` with your
         Apple Developer Team ID (Membership details on developer.apple.com), into the **portfolio**
         repo so it's served at
         `https://sometimesfunctional.com/.well-known/apple-app-site-association`: the domain root,
         not under `/polybound/`. It must be served over HTTPS with no redirect, ideally as
         `application/json`; it has no file extension, so you may need a header rule on the host.
         If the site already has this file, merge the `details` entry into it instead.
      2. Check it with `curl -i https://sometimesfunctional.com/.well-known/apple-app-site-association`
         and Apple's CDN copy at `https://app-site-association.cdn-apple.com/a/v1/sometimesfunctional.com`
         (Apple fetches through its CDN, so a change can take a day to show up there).
      3. Install the app fresh (iOS reads the file at install), then tap an invite link in Notes or
         Messages. Typing it into Safari's address bar doesn't open apps. Only links with `?join=`
         open the app; every other page stays on the website.
      4. On a development build you can skip the CDN wait: add `?mode=developer` to the entitlement
         entry and turn on **Settings → Developer → Associated Domains Development**.
- [ ] **Sound check on device.** Web Audio starts after the first tap; make sure the first sounds
      aren't swallowed, that the game respects the silent switch the way you want, and that the
      music (a looping AAC recording) loops without a gap and resumes after backgrounding.
- [ ] **App Privacy answers** in App Store Connect (step 5 above): not "Data Not Collected".
- [ ] **Store assets:** screenshots, an optional app preview video, and the privacy policy page.
