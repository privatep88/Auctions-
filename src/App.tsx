import React, { Suspense, lazy } from 'react';
import { AuctionProvider, useAuction } from './context/AuctionContext';
import { Navbar } from './components/Navbar';
import { HomeAndCatalogView } from './components/HomeAndCatalogView';
import { VehicleDetailModal } from './components/VehicleDetailModal';
import { AuthModal } from './components/AuthModal';
import { DialogModal } from './components/DialogModal';
import { Footer } from './components/Footer';
import { BrandLogo } from './components/BrandLogo';

const LiveTheaterView = lazy(() =>
  import('./components/LiveTheaterView').then((m) => ({ default: m.LiveTheaterView }))
);
const CompareStudioModal = lazy(() =>
  import('./components/CompareStudioModal').then((m) => ({ default: m.CompareStudioModal }))
);
const WorkspaceView = lazy(() =>
  import('./components/WorkspaceView').then((m) => ({ default: m.WorkspaceView }))
);
const ProviderPortalView = lazy(() =>
  import('./components/ProviderPortalView').then((m) => ({ default: m.ProviderPortalView }))
);
const AdminPortalView = lazy(() =>
  import('./components/AdminPortalView').then((m) => ({ default: m.AdminPortalView }))
);
const ExecutiveDashboardView = lazy(() =>
  import('./components/ExecutiveDashboardView').then((m) => ({ default: m.ExecutiveDashboardView }))
);
const FinanceCenterView = lazy(() =>
  import('./components/FinanceCenterView').then((m) => ({ default: m.FinanceCenterView }))
);
const ReportsCenterView = lazy(() =>
  import('./components/ReportsCenterView').then((m) => ({ default: m.ReportsCenterView }))
);
const HelpAndGuideView = lazy(() =>
  import('./components/HelpAndGuideView').then((m) => ({ default: m.HelpAndGuideView }))
);
const AuctionCalendarView = lazy(() =>
  import('./components/AuctionCalendarView').then((m) => ({ default: m.AuctionCalendarView }))
);

const ViewFallback: React.FC<{ lang: 'ar' | 'en' }> = ({ lang }) => (
  <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-16 flex flex-col items-center justify-center text-xs text-[#5C6F88]">
    <div className="w-36 h-1 bg-[#DDE5EE] rounded-full overflow-hidden mb-3">
      <div className="h-full w-2/3 saaed-ribbon-gradient animate-pulse" />
    </div>
    <span>{lang === 'ar' ? 'جاري تحميل القسم...' : 'Loading section...'}</span>
  </div>
);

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
        <Suspense fallback={<ViewFallback lang={lang} />}>
          {view === 'calendar' && <AuctionCalendarView />}
          {view === 'theater' && <LiveTheaterView />}
          {view === 'workspace' && <WorkspaceView />}
          {view === 'provider' && <ProviderPortalView />}
          {view === 'admin' && <AdminPortalView />}
          {view === 'executive' && <ExecutiveDashboardView />}
          {view === 'finance' && <FinanceCenterView />}
          {view === 'reports' && <ReportsCenterView />}
          {(view === 'howto' || view === 'help') && <HelpAndGuideView section={view} />}
        </Suspense>
      </main>

      <Footer />

      {/* Global Interactive Modals */}
      <VehicleDetailModal />
      <Suspense fallback={null}>
        <CompareStudioModal />
      </Suspense>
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
