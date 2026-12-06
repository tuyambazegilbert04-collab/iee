import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { resolveLegacyLocation } from './app/content'
import { routes } from './app/routes'
import './index.css'
import App from './App.tsx'

const DevDesignSystemReference = import.meta.env.DEV
  ? lazy(() => import('./dev/DesignSystemReference.tsx'))
  : null

const showDevDesignSystemReference =
  import.meta.env.DEV &&
  new URLSearchParams(window.location.search).get('dev') === 'design-system'

function createAppRouter() {
  const { pathname, hash, search } = window.location
  const legacy = resolveLegacyLocation(pathname, hash, search)
  if (legacy) window.history.replaceState(window.history.state, '', legacy)
  return createBrowserRouter(routes)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {showDevDesignSystemReference && DevDesignSystemReference ? (
      <Suspense
        fallback={
          <div className="ds-root" style={{ padding: '2rem' }}>
            Loading Design System Reference...
          </div>
        }
      >
        <DevDesignSystemReference />
      </Suspense>
    ) : (
      <App router={createAppRouter()} />
    )}
  </StrictMode>,
)
