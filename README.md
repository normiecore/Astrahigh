# Riftmine

A portrait, single-player orbital mining game. Hold anywhere on the playfield to mine, then release as the spark crosses gold. A timed strike starts at 6× power. A chain increases the next strike by 10% per success up to 50%. Space also works in a desktop browser. Settings control effects, haptics and motion.

## Run locally

Serve the www directory on port 3000 with npm start (requires Python 3). Visit http://localhost:3000. Game assets and fonts are bundled. Saves live in localStorage on the current device and origin. Clearing app data erases progress.

## iPhone

The Capacitor 8 project targets portrait iPhones running iOS 16 or newer. Use Node 22+ and a Mac with Xcode 26 or newer.

    npm ci
    npm run ios
    npx cap open ios

Select a signing team and replace the provisional bundle ID games.riftmine.orbit in capacitor.config.json and both Xcode build configurations before distribution. Build on a simulator and a physical device. Run npm run ios after web changes. Check safe areas, haptics, backgrounding, offline launch and save recovery on hardware. The supplied project has been synced on Linux, without a native build or signing.

The web game is shared. For Android later, install @capacitor/android at the matching Capacitor version, run npx cap add android and npx cap sync android, then configure and test in Android Studio.

## Progression

- Three stages per core type. Ember uses a single zone, Glacier adds a second and accelerates, Prism reverses direction and Verdant moves the zone.
- Drones unlock at stage 3 and the refinery at 5. Titans appear every five stages. Their bonuses last for the current rift.
- Clear stage 25 to travel from the Vault. Later targets increase by five up to stage 75. Travel resets coin tools and Titan bonuses, adds 40% base power and keeps permanent progress. Alternate rigs unlock at ranks 1, 2, 4, 7 and 10.
- Missions reward cumulative achievements. Every shattered core awards gems, with five from Titans. Gems buy permanent drill power and selectable visual trails.

## Commerce and release

Prices and gem pack credits are local simulations. No payment details, external services, advertising or tracking are used. Demo balances must stay separate from production. Before selling currency, replace the simulation with Apple StoreKit consumables, localized prices, verified transactions, duplicate-safe fulfillment and a durable balance ledger. Test pending, cancelled, refunded and interrupted transactions in Sandbox. Prepare listing, privacy disclosures and age rating before App Store review. Use Play Billing for a later Android release. The current balance is a prototype and has no retention or conversion study.

## Verification

npm test checks JavaScript syntax. With the local server running and Python Playwright and Chromium installed, run python3 tests/smoke.py from a writable project folder. It uses a fresh mobile browser context, writes screenshots and accelerates selected milestones to test saves, upgrades, missions, the shop, Titan picks and rift travel.

## Assets

Original generated space imagery and game sprites. Exo 2 and Space Grotesk are bundled with their SIL Open Font License files in www/art.

## GitHub Actions

[Riftmine CI](https://github.com/normiecore/Astrahigh/actions/workflows/ci.yml) runs on changes to main, pull requests and manual dispatch. The Linux job exercises the game in a mobile Chromium viewport. The macOS job syncs Capacitor and builds the Debug app for iPhone Simulator. Both jobs use read-only repository permissions.

Open a run to download gameplay screenshots and the iOS Simulator artifact within seven days. Extract the artifact and its inner ZIP, then drag App.app into an open iPhone Simulator on a Mac. Physical iPhones and TestFlight require a separately signed device build.
