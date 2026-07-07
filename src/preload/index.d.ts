export interface AppShellApi {
  readonly ready: boolean
}

declare global {
  interface Window {
    appShell: AppShellApi
  }
}
