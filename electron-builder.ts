// electron-builder configuration (TASK-025).
//
// Authored as TypeScript (the node-llama-cpp official Electron scaffold does the
// same) so the config is a first-class, unit-testable module: the real logic
// lives in `src/shared/build/electronBuilderConfig.ts` and is asserted on in
// `tests/unit/build/`. electron-builder 25.x auto-loads `electron-builder.ts`
// via its bundled `config-file-ts` dep.
//
// IMPORTANT: the loader searches `.yml` BEFORE `.ts`. The former
// `electron-builder.yml` was DELETED in this task — if it is ever re-added it
// will silently shadow this file. The npm scripts also pass `--config
// electron-builder.ts` explicitly as a belt-and-braces guard.
import { buildElectronBuilderConfig } from './src/shared/build/electronBuilderConfig'

export default buildElectronBuilderConfig(process.env)
