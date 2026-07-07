# LegalCombo

On-prem, CPU-only, offline Texas legal-research desktop app (Electron + TypeScript + React).

This is the M1 project scaffold: a security-hardened `main` / `preload` / `renderer` build
pipeline with unit (Vitest) and E2E (Playwright `_electron`) test harnesses. No LLM, database,
or model-loading code is wired up yet — those arrive in later M1 tasks.

## Toolchain (pinned)

| Tool | Version |
|---|---|
| Node | 20+ (developed on 24.x) |
| Electron | 33.3.1 (bundles Node 20) |
| electron-vite | 2.3.0 |
| electron-builder | 25.1.8 |
| Vite | 5.4.11 |
| React | 18.3.1 |
| TypeScript | 5.6.3 |
| Vitest | 2.1.8 |
| Playwright | 1.49.1 |

## Setup

```bash
npm install
```

`npm install` is the **only** step that needs network access — Electron's postinstall
downloads its (~100 MB) binary. Everything after this runs fully offline.

## Local development

```bash
npm run dev            # launches the Electron app with HMR
```

On a headless Linux/WSL host (no `DISPLAY`), wrap it with xvfb:

```bash
xvfb-run -a npm run dev
```

## Build

```bash
npm run build          # typecheck + electron-vite build → out/{main,preload,renderer}
```

## Tests

```bash
npm run test:unit                 # Vitest unit tests
xvfb-run -a npm run test:e2e      # builds, then runs Playwright _electron E2E
npm run typecheck                 # tsc --noEmit for node + web projects
```

On a machine with a display, drop the `xvfb-run -a` prefix.

## Packaging (Windows installer)

```bash
npm run build:unpack   # unpacked app under release/ (works on any OS, no Wine)
npm run dist:win       # NSIS .exe installer — Windows host, or Linux + Wine only
```

The Windows NSIS installer target is configured in `electron-builder.yml`. Producing the
`.exe` requires a Windows runner (or Linux with Wine); `build:unpack` validates packaging
locally without either.

## Layout

```
src/
  main/       Electron main process (app entry, BrowserWindow lifecycle)
  preload/    contextBridge — keeps contextIsolation meaningful
  renderer/   React UI (Vite root)
  shared/     pure, Electron-free helpers (unit-testable)
tests/
  unit/       Vitest
  e2e/        Playwright _electron
```
