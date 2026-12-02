import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import DesktopSidebar from '../components/DesktopSidebar';
import MobileBottomNav from '../components/MobileBottomNav';
import Navbar from '../components/Navbar';
import VoiceSaleModal from '../components/VoiceSaleModal';
import NavReorderModal from '../components/NavReorderModal';

const ROUTE_TITLES = {
  '/dashboard': 'Home',
  '/books': 'Books',
  '/quick-sale': 'Sale',
  '/sales': 'History',
  '/reports': 'Reports',
  '/settings': 'Settings',
};

export default function MainLayout() {
  const location = useLocation();
  const title = ROUTE_TITLES[location.pathname] || 'BookTrack';

  const [voiceOpen, setVoiceOpen] = useState(false);
  const [reorderOpen, setReorderOpen] = useState(false);

  return (
    <div className="min-h-screen bg-surface flex">
      <DesktopSidebar onOpenReorder={() => setReorderOpen(true)} />
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <Navbar
          title={title}
          onOpenReorder={() => setReorderOpen(true)}
        />
        <main className="flex-1 px-3 sm:px-6 py-4 sm:py-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          <Outlet context={{ openVoiceModal: () => setVoiceOpen(true) }} />
        </main>
      </div>
      <MobileBottomNav />

      <VoiceSaleModal open={voiceOpen} onClose={() => setVoiceOpen(false)} />
      <NavReorderModal open={reorderOpen} onClose={() => setReorderOpen(false)} />
    </div>
  );
}
