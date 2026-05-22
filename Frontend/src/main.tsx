import React from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { useUserStore } from './store/userStore'

import { router } from './router'

import './styles/globals.css'

useUserStore.getState().init()

ReactDOM.createRoot(
  document.getElementById('root')!
).render(
  <React.StrictMode>
    <RouterProvider router={router} />

    <Toaster
      position="top-right"
      toastOptions={{
        style: {
          background: '#111827',
          color: '#fff',
          border: '1px solid rgba(0,229,255,0.2)',
          borderRadius: '16px',
        },
      }}
    />
  </React.StrictMode>
)