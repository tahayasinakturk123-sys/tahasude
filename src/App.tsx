import React, { Suspense, lazy, useEffect } from 'react';
import { Heart } from 'lucide-react';
import { UniverseProvider, useUniverse } from './context/UniverseContext';
import { AuthOnboarding } from './components/AuthOnboarding';
import { Layout } from './components/Layout';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ToastContainer } from './components/ToastContainer';
import { PinLockScreen } from './components/PinLockScreen';
import { HomePage } from './pages/HomePage';

// Lazy-load secondary pages so initial iPhone load stays tiny & fast
const JournalPage = lazy(() => import('./pages/JournalPage').then((m) => ({ default: m.JournalPage })));
const FilmstripPage = lazy(() => import('./pages/FilmstripPage').then((m) => ({ default: m.FilmstripPage })));
const CalendarPage = lazy(() => import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const GoalsPage = lazy(() => import('./pages/GoalsPage').then((m) => ({ default: m.GoalsPage })));
const SpontaneousPage = lazy(() => import('./pages/SpontaneousPage').then((m) => ({ default: m.SpontaneousPage })));
const GalleryPage = lazy(() => import('./pages/GalleryPage').then((m) => ({ default: m.GalleryPage })));
const MoviePage = lazy(() => import('./pages/MoviePage').then((m) => ({ default: m.MoviePage })));
const StatsPage = lazy(() => import('./pages/StatsPage').then((m) => ({ default: m.StatsPage })));
const ArchivePage = lazy(() => import('./pages/ArchivePage').then((m) => ({ default: m.ArchivePage })));
const ExtrasPage = lazy(() => import('./pages/ExtrasPage').then((m) => ({ default: m.ExtrasPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const PageFallback: React.FC = () => (
  <div className="glass-card flex min-h-[180px] flex-col items-center justify-center gap-2.5 p-8">
    <Heart className="h-6 w-6 fill-blush-300 text-blush-300 animate-heartbeat" />
    <span className="text-xs font-medium text-stone-400">Yükleniyor...</span>
  </div>
);

const AppContent: React.FC = () => {
  const { loading, couple, route, pinEnabled, pinLocked } = useUniverse();

  // Silently prefetch primary tab chunks after Home settles so switching feels instant
  useEffect(() => {
    if (!couple) return;
    const timer = window.setTimeout(() => {
      void import('./pages/JournalPage');
      void import('./pages/CalendarPage');
      void import('./pages/ExtrasPage');
      void import('./pages/GalleryPage');
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [couple]);

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 px-6">
        <div className="flex h-20 w-20 items-center justify-center rounded-[24%] bg-gradient-to-br from-blush-300 via-blush-400 to-lavender-500 text-white shadow-xl shadow-blush-300/40 animate-shimmer-ring">
          <Heart className="h-9 w-9 fill-white animate-heartbeat" />
        </div>
        <p className="font-display text-2xl font-semibold text-stone-800 dark:text-stone-100">
          Taha ♥ Asude
        </p>
        <p className="text-xs font-medium text-stone-400 dark:text-stone-500">
          Evrenimiz açılıyor...
        </p>
      </div>
    );
  }

  if (pinEnabled && pinLocked) {
    return <PinLockScreen />;
  }

  if (!couple) {
    return (
      <>
        <AuthOnboarding />
        <ToastContainer />
      </>
    );
  }

  const page = (() => {
    switch (route) {
      case 'home':
        return <HomePage />;
      case 'journal':
        return <JournalPage />;
      case 'filmstrip':
        return <FilmstripPage />;
      case 'calendar':
        return <CalendarPage />;
      case 'goals':
        return <GoalsPage />;
      case 'spontaneous':
        return <SpontaneousPage />;
      case 'gallery':
        return <GalleryPage />;
      case 'movie':
        return <MoviePage />;
      case 'stats':
        return <StatsPage />;
      case 'archive':
        return <ArchivePage />;
      case 'extras':
        return <ExtrasPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <HomePage />;
    }
  })();

  return (
    <>
      <Layout>
        <Suspense fallback={<PageFallback />}>{page}</Suspense>
      </Layout>
      <ConfirmDialog />
      <ToastContainer />
    </>
  );
};

export const App: React.FC = () => (
  <UniverseProvider>
    <AppContent />
  </UniverseProvider>
);

export default App;
