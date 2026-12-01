import React from 'react';
import { AuctionProvider, useAuction } from './context/AuctionContext';
import { Navbar } from './components/Navbar';
import { HomeAndCatalogView } from './components/HomeAndCatalogView';
import { LiveTheaterView } from './components/LiveTheaterView';
import { VehicleDetailModal } from './components/VehicleDetailModal';
import { CompareStudioModal } from './components/CompareStudioModal';
import { AuthModal } from './components/AuthModal';
import { DialogModal } from './components/DialogModal';
import { WorkspaceView } from './components/WorkspaceView';
import { ProviderPortalView } from './components/ProviderPortalView';
import { AdminPortalView } from './components/AdminPortalView';
import { ExecutiveDashboardView } from './components/ExecutiveDashboardView';
import { FinanceCenterView } from './components/FinanceCenterView';
import { ReportsCenterView } from './components/ReportsCenterView';
import { HelpAndGuideView } from './components/HelpAndGuideView';
import { AuctionCalendarView } from './components/AuctionCalendarView';
import { Footer } from './components/Footer';
import { BrandLogo } from './components/BrandLogo';

const AppShell: React.FC = () => {
  const { view, loading, lang } = useAuction();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex flex-col items-center justify-center p-6">
        <BrandLogo size="lg" className="mb-4" />
        <div className="w-48 h-1 bg-[#DDE5EE] rounded-full overflow-hidden">
          <div className="h-full w-2/3 saaed-ribbon-gradient animate-pulse" />
        </div>
        <p className="text-xs text-[#5C6F88] mt-3 font-medium">
          {lang === 'ar' ? 'جاري الاتصال بخادم مزادات ساهر...' : 'Connecting to SAHER Auction Server...'}
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] text-[#142642]">
      <Navbar />

      <main className="flex-1">
        {(view === 'home' || view === 'live' || view === 'upcoming' || view === 'catalog' || view === 'results') && (
          <HomeAndCatalogView />
        )}
        {view === 'calendar' && <AuctionCalendarView />}
        {view === 'theater' && <LiveTheaterView />}
        {view === 'workspace' && <WorkspaceView />}
        {view === 'provider' && <ProviderPortalView />}
        {view === 'admin' && <AdminPortalView />}
        {view === 'executive' && <ExecutiveDashboardView />}
        {view === 'finance' && <FinanceCenterView />}
        {view === 'reports' && <ReportsCenterView />}
        {(view === 'howto' || view === 'help') && <HelpAndGuideView section={view} />}
      </main>

      <Footer />

      {/* Global Interactive Modals */}
      <VehicleDetailModal />
      <CompareStudioModal />
      <AuthModal />
      <DialogModal />
    </div>
  );
};

export default function App() {
  return (
    <AuctionProvider>
      <AppShell />
    </AuctionProvider>
  );
}
