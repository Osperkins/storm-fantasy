import Sidebar from '../components/layout/Sidebar'
import Topbar from '../components/layout/Topbar'
import MobileNavbar from '../components/layout/MobileNavbar'
import { Outlet } from 'react-router-dom'

export default function MainLayout() {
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