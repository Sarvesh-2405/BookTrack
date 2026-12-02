import { Outlet, useLocation } from 'react-router-dom';
import DesktopSidebar from '../components/DesktopSidebar';
import MobileBottomNav from '../components/MobileBottomNav';
import Navbar from '../components/Navbar';

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard Overview',
  '/books': 'Books & Inventory',
  '/quick-sale': 'Quick Sale Counter',
  '/sales': 'Sales History',
  '/reports': 'Reports & Excel Export',
  '/settings': 'Shop & Account Settings',
};

export default function MainLayout() {
  const location = useLocation();
  const title = ROUTE_TITLES[location.pathname] || 'BookTrack';

  return (
    <div className="min-h-screen bg-surface flex">
      <DesktopSidebar />
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <Navbar title={title} />
        <main className="flex-1 px-4 sm:px-6 py-4 sm:py-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
      <MobileBottomNav />
    </div>
  );
}
