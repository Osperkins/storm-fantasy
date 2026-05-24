import React from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useUserStore } from './store/userStore'
import { initTheme } from './store/themeStore'
import AppErrorBoundary from './components/ui/AppErrorBoundary'

import { router } from './router'

import './styles/globals.css'

// Apply stored theme class to <html> BEFORE first render to avoid FOIT
initTheme()

useUserStore.getState().init()

ReactDOM.createRoot(
  document.getElementById('root')!
).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <RouterProvider router={router} />
    </AppErrorBoundary>

    <Toaster
      position="top-right"
      toastOptions={{
        style: {
          background: 'var(--color-panel)',
          color: 'var(--color-text)',
          border: '1px solid rgba(0,229,255,0.2)',
          borderRadius: '16px',
        },
      }}
    />
  </React.StrictMode>

)