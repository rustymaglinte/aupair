import React from 'react'
import ReactDOM from 'react-dom/client'
// Global styles first: they declare the cascade-layer order for everything else.
import './styles/index.css'
// Self-hosted fonts (Latin subset only): no third-party request before first paint.
import '@fontsource/raleway/latin-400.css'
import '@fontsource/raleway/latin-700.css'
import '@fontsource/playfair-display/latin-400.css'
import '@fontsource/playfair-display/latin-400-italic.css'
import { i18nReady } from './i18n'
import { migrateDemoStorage } from './api/migrateDemoStorage'
import App from './App.jsx'

migrateDemoStorage()

// Render once the startup translations are in, so the first paint has text.
i18nReady.finally(() => {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
})
