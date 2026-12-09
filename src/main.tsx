import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// El puente oficial sdk-sim.js se carga en index.html antes de este módulo.
// Dentro de la app de QvaPay no hace nada; en el simulador inyecta window.QvaPay.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
