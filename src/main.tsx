import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/design-system.css'
import './index.css'
import App from './App.tsx'

const DevDesignSystemReference = import.meta.env.DEV
  ? lazy(() => import('./dev/DesignSystemReference.tsx'))
  : null

const showDevDesignSystemReference =
  import.meta.env.DEV &&
  new URLSearchParams(window.location.search).get('dev') === 'design-system'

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
      <App />
    )}
  </StrictMode>,
)
