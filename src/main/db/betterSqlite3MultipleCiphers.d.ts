/**
 * `better-sqlite3-multiple-ciphers` ships no types of its own. Its JS API is a
 * drop-in superset of `better-sqlite3`, so we re-export those types (provided by
 * the `@types/better-sqlite3` devDependency) under this module name.
 */
declare module 'better-sqlite3-multiple-ciphers' {
  import Database = require('better-sqlite3')
  export = Database
}
