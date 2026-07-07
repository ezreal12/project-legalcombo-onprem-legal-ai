import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { installRendererErrorHandlers } from '../../shared/errorLog/installRendererErrorHandlers'

// TASK-005: capture uncaught renderer errors/rejections and forward them (message +
// stack only) to main, where they are re-whitelisted before touching the local log.
installRendererErrorHandlers(window, {
  report: (event) => window.appShell.errorLog.reportError(event),
})

const container = document.getElementById('root')
if (!container) throw new Error('Root container #root not found')

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
