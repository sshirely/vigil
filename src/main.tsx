import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './ui/App'
import { isWrappingRoute, WrappingApp } from './ui/WrappingApp'

// The Wrapping lives at ?game=wrapping (or #wrapping); the default route stays Vigil.
const Root = isWrappingRoute(window.location) ? WrappingApp : App

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
