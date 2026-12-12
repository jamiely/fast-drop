# Fast Drop

Browser-first 3D timing arcade game with physics-driven ball drops into rotating jars.

## Tech stack

- TypeScript
- Vite
- Three.js
- Rapier
- Vitest + coverage
- Playwright
- ESLint + Prettier
- Electron + electron-builder (desktop packaging)

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:5173.

For the component StorybookJS site, run `npm run storybook` and open http://localhost:6006.

Storybook stories currently included:

- Ball (size/material/color controls)
- Jar (bonus jar body/rim controls)
- Center Platform (radius/bridge/material controls)
- Outer Ring (diameter/material + LED chase tuning)
- Light Rig Lab (interactive light source/type/position/intensity experimentation)
- Jar Spinner (orbit radius/spin speed tuning)
- Score Panel (value/LED color/scale controls)
- Status Display (timer ring + balls remaining display with placement controls)
- Round Complete Dialog (summary UI states)

## Debug / camera / gameplay tuning toggles

- Use `?debug=1` in the URL to open the debug panel:
  - `http://localhost:5173/?debug=1`
- Mobile auto-performance mode is enabled by default on mobile user agents:
  - shader effects default to off (unless explicitly overridden),
  - renderer starts with lower pixel ratio / antialias off,
  - gameplay visuals start in a lighter LED preset,
  - adaptive quality drops further if FPS stays low.
- Use `?effects=0` (or `?fx=0`) to force-disable shader-driven LED/reflection effects on any device:
  - `http://localhost:5173/?effects=0`
- Use `?effects=1` to force-enable shader effects on mobile when you want max visuals.
- Use `?mobileQuality=0` (or `?mq=0`) to disable automatic mobile quality tuning.
- Use `?inputDebug=1` to print pointer/touch/click input decisions in the browser console (handy for mobile simulator debugging):
  - `http://localhost:5173/?inputDebug=1`
- Debug panel includes:
  - pause/resume + step
  - score/time mutators
  - speed controls
  - gameplay tuning (including jar spin speed, center dome diameter/steepness/height, ring diameter, ball size, drop height, screen display X/Y/Z placement + size, drop cooldown, ring LED enable/speed/head count/trail/reverse chance)
  - camera tuning (distance/pitch/yaw + lateral pan X, with wider zoom-out range)
  - lighting rig tuning (move lights, change light type, toggle each light on/off, add lights, and show light-source markers while debugging)
  - light legend showing each light id/name plus marker mapping (`●` source color, `◆` target)
  - stronger light helper emphasis: selected source markers render with a bright white halo + filled core; non-selected source markers stay dim and outline-only
  - live numeric values + selected light color hex value + copyable JSON snapshot for sharing tuned settings (including lights)
  - preset save/load
- Controls:
  - click/tap the page (outside UI controls) or press `Space` to drop
  - when a round ends, tap/click the playfield (outside UI controls) or press `Enter` / `Space` to play again
  - in `?debug=1`, scroll wheel zooms camera in/out (outside debug UI elements)

## Scripts

- `npm run dev` — start classic dev server
- `npm run dev:fever` — start Fast Drop Fever (`--mode fever`, `.env.fever`, no platform-specific shell env syntax)
- `npm run build:fever` — typecheck + Fever web build into `dist-fever/` (separate from classic `dist/`)
- `npm run test:classic-bundle` — build classic and assert that no juice marker or Fever UI is bundled
- `npm run storybook` — run StorybookJS locally on port 6006
- `npm run build-storybook` — build static StorybookJS output
- `npm run build` — typecheck + production web build (root-relative assets)
- `npm run build:electron:web` — typecheck + Electron-friendly web build (relative assets)
- `npm run preview` — preview production build
- `npm run typecheck` — TypeScript checks
- `npm run lint` — ESLint
- `npm run lint:fix` — ESLint with auto-fixes
- `npm run format` — Prettier write
- `npm run format:check` — Prettier formatting validation
- `npm run test` — Vitest tests
- `npm run coverage` — Vitest with coverage metrics (`text`, `json-summary`, `html`, `lcov`)
- `npm run test:e2e` — Playwright tests
- `npm run check` — typecheck + lint + prettier check + coverage
- `npm run electron:start` — build Electron-friendly web assets, then run desktop app
- `npm run electron:smoke` — build Electron-friendly web assets, validate packaging inputs, and perform a real Electron startup/load smoke check
- `npm run build:electron:win` — package Windows desktop artifacts
- `npm run build:electron:mac` — package macOS desktop artifacts (`dmg` + `zip`)
- `npm run build:electron:linux` — package Linux desktop artifacts (`AppImage` + `tar.gz`)
- `npm run electron:start:fever` — build and run the Fever desktop app locally
- `npm run electron:smoke:fever` — build and smoke-test the Fever renderer in Electron
- `npm run build:electron:win:fever` — package Fever Windows portable only (no NSIS)
- `npm run build:electron:mac:fever` — package Fever macOS `dmg` + `zip`
- `npm run build:electron:linux:fever` — package Fever Linux `AppImage` + `tar.gz`
- `npm run release:electron:win` — run full quality gate, then package Windows artifacts

## Fast Drop Fever — juice core

The first build-time edition slice follows [the approved design](docs/JUICY_EDITION.md). Classic remains the default; its build prunes the conditional Fever import (including Fever CSS). Three is emitted as a shared chunk so Fever's dynamic import cannot depend back on the main entry while its top-level startup await is pending. Fever desktop packaging is isolated in `electron-builder.fever.json`: appId `com.fastdrop.fever`, package name `fast-drop-fever`, product name **Fast Drop Fever**, and its own userData profile. `build:electron:web:fever` uses `--mode fever --base ./ --outDir dist-fever`; packaging maps only that renderer to the app's `dist/`, without touching classic's build. Local `electron:start:fever` uses the same shared Electron entry with `--fever` to load `dist-fever/`.

Fever adds bounded camera trauma, simulation-only hit-stop/slow-mo (at least 0.25×, at most two **real seconds under distortion** per round), jar/full-screen flashes, one additive 1,500-quad instanced pool (at most 300 particles per burst), and world-anchored spring popups. All effect animation uses real time rather than slowed simulation time. Explicit debug pause freezes effects too.

Consecutive hits earn ×2 at five, ×3 at ten; a miss clears combo and meter. Fifteen hits (or a full meter) start six real seconds of FEVER with ×5 scoring (from the hit that starts it; a real step up from HOT ×3) and 1.25× orbit speed. When FEVER expires, a run still at ten or more scores ×3 again. Active Fever survives a miss but never extends on hits. The meter resets at entry, stays empty while Fever is active, and can fill again afterwards; heat cools to calm on expiry until the next hit, without erasing consecutive combo or its earned multiplier. Scoring changes only in Fever; classic still awards exactly ten per jar ball.

Fever sound is entirely procedural in `src/juice/sound.ts`, loaded only with the Fever import. The first key or pointer press unlocks its AudioContext (no autoplay before a gesture). Pentatonic jar chimes climb with combo; misses fizzle, and bonus/milestone/Fever/end-of-round stingers punctuate the pulse/percussion/bass loop. Heat raises tempo and adds layers; FEVER switches the pattern, the eight-second warning adds a heartbeat, and simulation distortion sweeps the master low-pass. Scheduled and playing sources share a hard 24-voice cap, conservative envelopes and a compressed master bus. Reset cancels all voices; destruction closes the context. The classic AudioSystem and its existing cues are unchanged.

Fever's game-over screen starts an attract demo after 20 seconds without input. Orbit-predicted, imperfect autopilot drops show off the real machine under a pulsing **PRESS DROP** banner, with Fever audio at 40% volume (after a user gesture unlocks audio). Space or a tap/click immediately starts a real 50-ball round without dropping. A completed demo returns to game over and another 20-second idle wait; launch flow is unchanged. Fever-only `getAttractState()` and `startAttract()` test hooks expose the lifecycle and skip the wait from an ended round. See the [portrait captures and 60-second Chrome proof](docs/history/20261125-225300-fever-attract/README.md).

Tune event channels in `src/juice/table.ts`. Following the existing test bridge convention, Fever adds `scriptJarHit(jarIndex?, isBonusJar?)`, `getJuiceState()` and `getGameState()`. Scripted hits use the same settlement/scoring/effects path as actual jar entries; they do not simulate a dropped ball. These additional hooks are absent from classic.

## Desktop window, fullscreen and vertical monitors

- The Electron window opens maximized to the primary display's work area in whatever orientation it has, so a rotated (portrait) cabinet monitor gets a tall window instead of a fixed 1280×800 landscape one.
- `--fullscreen` starts the app fullscreen, e.g. `"Fast Drop.exe" --fullscreen` (for LaunchBox, add `--fullscreen` to the application's command-line parameters).
- **F11** toggles fullscreen at any time.
- When the window (or browser viewport) is taller than it is wide, the game switches to a portrait layout with no flags: the camera looks down more steeply and backs off until the whole ring, jars, platform and drop button fit, and the status display rises above the ring and grows so time, balls and the final score stay readable. Resizing back to landscape restores the original view. `#app[data-layout]` reports the active layout (`landscape` / `portrait`).

## Test timeout policy

The project keeps test timeouts intentionally short to surface hangs quickly.

Local defaults:

- Playwright test timeout: `15s`
- Playwright expect timeout: `3s`
- Playwright web server startup timeout: `45s`
- Vitest test/hook timeout: `10s`

GitHub Actions automatically uses a `2x` multiplier for these timeouts.

Playwright runs tests one at a time (`1` worker) locally and in CI; CI adds `1` retry. The npm e2e scripts build classic and Fever sequentially before starting preview servers, avoiding competing builds without raising timeouts.

## Git hooks (Husky)

- Hooks are installed via `npm run prepare` (also runs during `npm install`).
- Pre-commit runs:
  - `npm run format` (Prettier `--write`)
  - re-stages previously staged files after formatting
  - `npm run format:check`
  - `npm run lint`
  - `npm run test`
  - `npm run coverage` (enforces global 90% minimum for statements/branches/functions/lines)
  - `npm run test:e2e`
- `.gitattributes` enforces LF line endings across platforms to prevent Windows CRLF drift from failing `npm run format:check` in CI.
- Fever rendering (`src/juice/fever.ts`, `src/juice/particles.ts`), the procedural Web Audio graph (`src/juice/sound.ts`) and its type-only sink contract are also excluded. The pure combo/heat/Fever machine, trauma/time core, tuning table, classic no-op and musical scale/heat/voice-limit logic (`src/juice/soundLogic.ts`) remain covered by the 90% gate. A minimal AudioContext test covers unlock, the scheduled voice cap and cleanup; the Fever e2e observes the real context running after the first key press.
- Playwright serves classic on port 4173 and Fever on 4174. Existing smoke/portrait tests run only against classic; `fever.spec.ts` runs the Fever production build at 1050×1680. The sequential prebuild also checks classic bundle isolation.
- Coverage excludes runtime-heavy orchestration/render/audio UI files (`Game.ts`, `SceneRoot.ts`, `scene/lighting.ts`, `ui/debugMenu.ts`, `systems/AudioSystem.ts`, `systems/OrbitSystem.ts`, `ui/hud.ts`, `entities/StatusDisplay.ts`, `entities/ArcadeShell.ts`, `stories/**`) and pure type-only modules from threshold accounting so the 90% gate targets deterministic unit-testable logic.

## Distribution notices

`third-party-notices/` is the single source for both editions' readable notices.
Vite emits identical copies under `dist/third-party-notices/` or
`dist-fever/third-party-notices/`; desktop builds also copy them outside ASAR to
`resources/third-party-notices/` (macOS: `<product>.app/Contents/Resources/third-party-notices/`).
The afterExtract hook copies both Electron MIT and Chromium notices from the actual
unpacked target runtime before builder deletes macOS originals. The afterPack hook
verifies all notices survived inside the final resources; either hook fails on missing files.
No host runtime license is used. See the notice README for exact upstream provenance.

`npm run test:notices` builds both editions and tests target runtime copying and
missing-license failures for macOS, Windows and Linux. It is included in `npm run check`.
Before publishing, extract each target artifact and compare all readable notices
to these sources and that target Electron archive. Local tests are not release certification.

## Privacy checks

After `npm ci`, run `node scripts/privacy-check.mjs` to check tracked HEAD source for private paths, machine identities, and agent scratch. CI also runs pinned Gitleaks against fetched history. Ignored local files are not generally audited by the privacy check.

The one explicit exception is the reviewed upstream compiler-path inventory in
`scripts/rapier-privacy-allowlist.json`: 163 exact paths embedded in official
`@dimforge/rapier3d-compat` 0.19.3 WASM, pinned by SHA256. This documents accepted
upstream build provenance, not this project's author or workstation. The checker
verifies the installed WASM bytes and version, requires the manifest to equal
its complete path inventory, and permits only standalone manifest entries in
that single file. Those same strings in application source still fail. Unknown
paths, changed bytes/versions, wildcards, extra manifest fields and arbitrary
content remain failures. `npm run test:privacy` tests this boundary and runs in
both the privacy workflow and quality gate. No WASM bytes are patched; dependency
updates require renewed review rather than broadening a prefix exception.

## CI/CD

- Quality workflow: `.github/workflows/quality.yml`
- GitHub Pages deployment: `.github/workflows/deploy-pages.yml` — classic at https://jamiely.github.io/fast-drop/, Fast Drop Fever at https://jamiely.github.io/fast-drop/fever/ (a second `--mode fever` build into `dist/fever/`)
- Electron desktop build + release packaging: `.github/workflows/release-electron.yml` (runs on pull requests, pushes to `main`, or manual dispatch)

Electron desktop workflow behavior:

- only runs when app/source files change (for example `src/**`, `electron/**`, build/test config, and package manifests), so markdown-only/doc-only changes do not trigger desktop packaging,
- runs a build matrix on `windows-latest`, `macos-latest`, and `ubuntu-latest`,
- runs `npm run check` and `npm run build` on each platform,
- runs `npm run electron:smoke` and `npm run electron:smoke:fever` on Windows and macOS,
- builds platform artifacts via:
  - `build:electron:win` (`nsis` + `portable`)
  - `build:electron:mac` (`dmg` + `zip`)
  - `build:electron:linux` (`AppImage` + `tar.gz`)
- builds Fever in the same three jobs with `build:electron:{win,mac,linux}:fever`, writing to `dist_electron_fever/` separately from classic's `dist_electron/`,
- uploads platform artifacts with 14-day retention on every run; Fever uploads/publishes only `*Fever*` executables/archives, never `latest*.yml`,
- publishes a rolling prerelease tagged `latest` with Windows + macOS + Linux assets only on manual dispatch with `release_approved` enabled after public-release audit approval,
- uploads diagnostics (`dist_electron/`, `dist_electron_fever/`, `test-results/`, `playwright-report/`) on failures.

Fever artifacts are named `Fast.Drop.Fever.<version>.exe` on Windows and `Fast.Drop.Fever.<version>-<arch>.{dmg,zip,AppImage,tar.gz}` elsewhere. Both editions share the rolling `latest` release, but Fever disables update metadata generation (`publish: null`). Classic's package names, builder configuration and `latest*.yml` publish paths are unchanged. The unit test `tests/unit/release-assets.test.ts` (included in `npm run test` / `npm run check`) verifies the cabinet's classic updater regex matches `Fast.Drop.0.1.0.exe` but rejects Fever, while the Fever regex matches its portable executable.

## Current status

Implemented in this pass:

- deterministic round lifecycle (`playing`/`ended`) + restart flow,
- hit/miss/balls-dropped stats + derived accuracy,
- deterministic round-end conditions (timer expiry or immediate ball exhaustion),
- end-of-round summary overlay with Play Again (`Enter`/`Space` shortcuts),
- e2e regressions for summary/round-end behavior,
- configurable drop cooldown (default 160ms, debug-tunable),
- click-anywhere drop input (outside UI controls),
- visual style refresh inspired by the neon reference image,
- decorative outer ring around the jar orbit,
- in-world status display above the jars (left timer ring shifts from green to red with a needle, right side shows balls remaining),
- status display visual refresh: rounded monitor-style bezel, recessed screen, and larger default scale (1.3),
- round-end status display now uses stronger depth cues (layered screen glass/frame, pedestal/jar shadows, richer gradients, and raised result badge styling),
- LED chase effect on the outer ring with moving multi-color heads, soft gradient blending, and trailing glow,
- center dome now receives a subtle shader-based animated reflection driven by the outer-ring LED phase,
- material/lighting polish pass (metallic center, glass jars, red rubber balls),
- visual shell pass: transparent outer enclosure around the playfield, glass drop tube linked to ball diameter, and a front red LED "DROP" arcade button that pulses on each drop,
- audio polish pass with dynamic-range compression and event throttling to reduce clipping/stacking,
- improved HUD/summary readability polish and mobile-safe-area spacing,
- mobile viewport-fit polish for dynamic viewport units (`dvh`/`svh`) so layout scales better on phones,
- ball size updated to 0.157 reference diameter (relative to jar diameter scaling),
- added StorybookJS component stories for ball, bonus jar, center platform, outer ring, jar spinner, score panel, and round-complete dialog,
- debug menu now shows live control values and a copyable JSON snapshot of current tuning for easy sharing,
- debug menu lighting controls for moving lights, swapping light type, toggling light enabled/disabled, and adding extra lights.
- debug camera wheel zoom in `?debug=1` now supports a farther zoom-out range, plus visible light-source markers while tuning lighting.
- debug controls for center dome diameter and enabling/disabling outer ring LED chase.
- debug lighting legend now maps each light id/name to visible source/target helper markers and clearly tags the selected light.
- optional shader-effects kill switch via URL (`?effects=0` / `?fx=0`) to reduce GPU load.
- outer ring Storybook story now includes live LED chase controls (enable/speed/heads/trail/reverse chance).
- added Storybook "Light Rig Lab" story for interactive light-source experimentation.

## Representative screenshots

### Fast Drop Fever — juice core (1050×1680)

Scripted settlements through the real scoring/effects path; see [capture notes](docs/history/2026-11-25-210421-fever-juice-core/README.md).

| Jar hit                                                                                             | Combo ×2                                                                                                | FEVER                                                                                      |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| ![Jar hit with confetti and +10 popup](docs/history/2026-11-25-210421-fever-juice-core/jar-hit.png) | ![Five-hit combo stamp and multiplier](docs/history/2026-11-25-210421-fever-juice-core/combo-stamp.png) | ![Fifteen-hit FEVER activation](docs/history/2026-11-25-210421-fever-juice-core/fever.png) |

### Fast Drop Fever — attract mode (1050×1680)

| Autopilot gameplay                                                                                 | Autopilot-earned FEVER                                                                       |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| ![Attract gameplay with PRESS DROP banner](docs/history/20261125-225300-fever-attract/attract.png) | ![Attract mode reaching FEVER](docs/history/20261125-225300-fever-attract/attract-fever.png) |

### Neon gameplay (desktop)

![Neon gameplay desktop](docs/history/2026-03-14-final-polish-audio-ui/gameplay-desktop-polish.png)

### Vertical cabinet monitor (1080×1920)

| Before                                                                           | Portrait layout                                                                     | Round end                                                                              |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| ![Portrait before](docs/history/2026-11-25-vertical-monitor/portrait-before.png) | ![Portrait layout](docs/history/2026-11-25-vertical-monitor/portrait-1080x1920.png) | ![Portrait round end](docs/history/2026-11-25-vertical-monitor/portrait-round-end.png) |

### Round summary overlay

![Round summary desktop](docs/history/2026-03-14-final-polish-audio-ui/round-summary-polish.png)

### In-world game-over/status display depth refresh

![In-world game-over display depth refresh](docs/history/2026-03-20-game-over-3d-depth/game-over-3d-desktop.png)

### Neon gameplay (mobile)

![Neon gameplay mobile](docs/history/2026-03-14-final-polish-audio-ui/gameplay-mobile-polish.png)

### StorybookJS controls (component isolation)

![StorybookJS ball controls](docs/history/2026-03-14-storybookjs-controls/storybookjs-ball-controls.png)

### Debug light legend

![Debug light legend](docs/history/2026-03-15-todo-lighting-effects/debug-light-legend.png)

### Effects disabled (`?effects=0`)

![Shader effects disabled](docs/history/2026-03-15-todo-lighting-effects/effects-disabled.png)
