import React from 'react'
import ReactDOM from 'react-dom/client'
// Global styles first: they declare the cascade-layer order for everything else.
import './styles/index.css'
import './i18n'
import App from './App.jsx'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
