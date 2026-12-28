import React from 'react';
import { Heart } from 'lucide-react';
import { UniverseProvider, useUniverse } from './context/UniverseContext';
import { AuthOnboarding } from './components/AuthOnboarding';
import { Layout } from './components/Layout';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ToastContainer } from './components/ToastContainer';
import { PinLockScreen } from './components/PinLockScreen';
import { HomePage } from './pages/HomePage';
import { JournalPage } from './pages/JournalPage';
import { FilmstripPage } from './pages/FilmstripPage';
import { CalendarPage } from './pages/CalendarPage';
import { GoalsPage } from './pages/GoalsPage';
import { SpontaneousPage } from './pages/SpontaneousPage';
import { GalleryPage } from './pages/GalleryPage';
import { MoviePage } from './pages/MoviePage';
import { StatsPage } from './pages/StatsPage';
import { ArchivePage } from './pages/ArchivePage';
import { ExtrasPage } from './pages/ExtrasPage';
import { SettingsPage } from './pages/SettingsPage';

const AppContent: React.FC = () => {
  const { loading, couple, route, pinEnabled, pinLocked } = useUniverse();

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-blush-300 to-lavender-400 text-white shadow-lg">
          <Heart className="h-7 w-7 fill-white animate-heartbeat" />
        </div>
        <p className="font-display text-2xl text-stone-700 dark:text-stone-200">
          Bizim Küçük Evrenimiz açılıyor...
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
      <Layout>{page}</Layout>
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
