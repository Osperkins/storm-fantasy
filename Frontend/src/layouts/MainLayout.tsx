import { useEffect } from 'react'
import Sidebar from '../components/layout/Sidebar'
import Topbar from '../components/layout/Topbar'
import MobileNavbar from '../components/layout/MobileNavbar'
import { Outlet } from 'react-router-dom'
import { useTournamentStore } from '../store/tournamentStore'
import { useConfigStore } from '../store/configStore'

export default function MainLayout() {
  const fetchLockState = useTournamentStore((s) => s.fetchLockState)
  const fetchConfig    = useConfigStore((s) => s.fetchConfig)

  // Sync the admin manual-lock flag from the backend on every mount and
  // whenever the user returns to the tab (handles "admin locked while away").
  useEffect(() => {
    fetchLockState()
    fetchConfig()
    const onVisible = () => { if (document.visibilityState === 'visible') fetchLockState() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [fetchLockState, fetchConfig])

  return (
    <div className="h-screen overflow-hidden bg-background text-white flex">
      
      {/* SIDEBAR */}
      <Sidebar />

      {/* CONTENT */}
      <div className="flex-1 flex flex-col">
        
        {/* TOPBAR */}
        <Topbar />

        {/* PAGE */}
        <main className="flex-1 overflow-y-auto pb-24 lg:pb-0">
          <Outlet />
        </main>
      </div>

      {/*Mobile Navbar */}
      <MobileNavbar />
    </div>
  )
}