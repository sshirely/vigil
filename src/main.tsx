import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { WrappingApp } from './ui/WrappingApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WrappingApp />
  </StrictMode>,
)
