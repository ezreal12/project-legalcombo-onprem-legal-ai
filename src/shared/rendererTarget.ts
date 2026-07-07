export type RendererTarget = { kind: 'url'; url: string } | { kind: 'file'; path: string }

export function resolveRendererTarget(opts: {
  devServerUrl?: string
  indexHtmlPath: string
}): RendererTarget {
  return opts.devServerUrl
    ? { kind: 'url', url: opts.devServerUrl }
    : { kind: 'file', path: opts.indexHtmlPath }
}
