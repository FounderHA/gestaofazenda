import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { manterAtualizado } from '@/app/atualizacao'
import { PreferenciasProvider } from '@/app/PreferenciasProvider'
import { router } from '@/app/router'
import { SessaoProvider } from '@/app/SessaoProvider'
import './index.css'

manterAtualizado()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PreferenciasProvider>
      <SessaoProvider>
        <RouterProvider router={router} />
      </SessaoProvider>
    </PreferenciasProvider>
  </StrictMode>,
)
