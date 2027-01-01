import ReactDOM from 'react-dom/client'

import { App } from './app'
import { getRouter } from './router'

const rootElement = document.getElementById('app')!
const router = getRouter()

// The build fills in the home page, so React takes over the existing HTML there
if (window.location.pathname === '/' && rootElement.hasChildNodes()) {
  // Tells the router to expect HTML rendered ahead of time
  router.ssr = { manifest: undefined }
  // Load the page code first, or React would find nothing to match the HTML
  void router.load().then(() => {
    ReactDOM.hydrateRoot(rootElement, <App router={router} />)
  })
} else {
  ReactDOM.createRoot(rootElement).render(<App router={router} />)
}
