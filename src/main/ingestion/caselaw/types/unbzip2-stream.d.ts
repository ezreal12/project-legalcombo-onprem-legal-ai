// unbzip2-stream ships no bundled @types. Minimal ambient declaration so
// typecheck:node resolves the import. The module default-exports a factory
// returning a Node duplex Transform stream.
declare module 'unbzip2-stream' {
  import type { Duplex } from 'node:stream'
  function unbzip2Stream(): Duplex
  export default unbzip2Stream
}
