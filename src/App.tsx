import { type createBrowserRouter, RouterProvider } from 'react-router'
import './styles/design-system.css'
import './app/shell.css'
import './app/homepage.css'
import './app/pages/interior.css'

export default function App({ router }: { router: ReturnType<typeof createBrowserRouter> }) {
  return <RouterProvider router={router} />
}
