# Star Wars: Rebellion – Solo Variant

A companion app for playing **Star Wars: Rebellion** solo as the Rebels, using Dale Buonocore's
["Empire Attacks" solitaire variant](https://boardgamegeek.com/thread/1697801/solitaire-variant-empire-attacks-revised-version-1).
It walks you through each phase of the round and tracks the Empire's decisions for you.

**Play it here: https://oz10.github.io/SWR_SoloVariant/**

## Features

- **Phase-by-phase rules:** Setup, Assignment, Command, Refresh, Build Queue and Remote Systems, each on its own tab.
- **Build Queue:** set each system to Rebel, Empire or neutral and mark it subjugated, and the app works out what the Empire builds.
- **Remote Systems:** tick off the systems your probes have scanned, and the app tells you when the Rebel base is found.
- **Round tracker:** the time and reputation markers, with a warning when the Rebels are within five rounds of winning.
- **D6 roller** for the Empire's choices.
- **Expansion and variants:** switch on Rise of the Empire units and advanced tactic cards, plus optional Movement, Deployment Priority, Unplayable Missions and Assignment Action Card variants. The rules on each tab change to match.
- **Saves as you play:** your game and settings stay in the browser between visits. Reset Game clears the game but keeps your settings.
- **Light and dark mode:** follows your device, or you can pick one in Settings.
- **Works offline and installs as an app:** add it to your home screen or desktop and it runs without a connection.

## Credits

- Solo variant: [Dale Buonocore](https://boardgamegeek.com/user/Elad)
- App: [OZ10](https://boardgamegeek.com/user/OZ10), with additional design by [Vortilion](https://boardgamegeek.com/user/Vortilion)
- Star Wars icons: [Star Wars Glyph Icons](http://starwarsglyphicons.com/)

This is an unofficial fan project. Star Wars: Rebellion is published by Fantasy Flight Games. You need the game to play.

## Development

The app is a static site (`index.html` and `resources/`) served by GitHub Pages, and the page itself has no build step. Node.js is only needed for the stylesheet, the icons and the tests.

```
npm install          # once
npm run css          # rebuild resources/css/index.css from resources/scss/
npm run icons        # re-render the app icons and favicon from resources/images/manifest/icon.svg
npm test             # run all browser tests (Edge on Windows, Chrome elsewhere)
```

- **Tests** are in `tests/`. They serve the site locally and drive a headless browser through the app, and screenshots go to `tests/output/`. They also run on GitHub Actions on every push.
- **Visual checks:** run `npm run snap -- before`, make your change, run `npm run snap -- after`, then run `npm run diff -- before after`. This lists how much each view changed. Screenshots go to `tests/output/screens/`.
- **Offline support:** when you add or remove a file the app loads, update `PRECACHE_URLS` in `service-worker.js` and bump `CACHE_VERSION`. `npm test` fails if a file the page loads isn't cached.
- **Colours and dark mode:** the app's colours are CSS variables with light and dark values in `resources/scss/partials/_theme.scss`. Use those variables, not fixed colours, in new styles so both themes work. `npm run snap` captures every view in both themes.
- **Version number:** shown at the bottom of the Settings panel. Update it in `index.html` (`id="appVersion"`) to match the commit, in the `ddmmyy.nn` format.
- **App icon:** edit `resources/images/manifest/icon.svg`, then run `npm run icons`. This writes the manifest PNGs (including the maskable versions), `apple-touch-icon.png` and `favicon.ico`.
- **Sass:** use `npm run css`, which uses Dart Sass. Bootstrap 5.3 doesn't build with older compilers.
