import React from 'react'
import ReactDOM from 'react-dom/client'
// Global styles first: they declare the cascade-layer order for everything else.
import './styles/index.css'
import { i18nReady } from './i18n'
import App from './App.jsx'

// Render once the startup translations are in, so the first paint has text.
i18nReady.finally(() => {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
})
