import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { dataService } from '../lib/storage';
import { getTodayIso, getYearFromIso } from '../lib/dateUtils';
import {
  isPinEnabled as checkPinEnabled,
  isSessionUnlocked,
  lockSession,
  markSessionUnlocked,
} from '../lib/pinLock';
import { syncExistingPushSubscription, touchMemberLastSeen } from '../lib/pushNotifications';
import type {
  Couple,
  CoupleMember,
  RouteKey,
  SessionState,
  ToastMessage,
  UserProfile,
  YearRecord,
} from '../types';

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface UniverseContextValue {
  loading: boolean;
  mode: 'local' | 'supabase';
  user: UserProfile | null;
  couple: Couple | null;
  members: CoupleMember[];
  years: YearRecord[];
  activeYear: YearRecord | null;
  route: RouteKey;
  selectedDate: string;
  theme: 'light' | 'dark';
  hasUnsavedChanges: boolean;
  yearTransitionLabel: string | null;
  toasts: ToastMessage[];
  confirmState: ConfirmOptions | null;
  dataVersion: number;
  pinEnabled: boolean;
  pinLocked: boolean;
  canInstallPwa: boolean;

  setHasUnsavedChanges: (dirty: boolean) => void;
  navigate: (nextRoute: RouteKey, options?: { date?: string; bypassGuard?: boolean }) => void;
  selectYear: (yearId: string, withCinematic?: boolean) => void;
  toggleTheme: () => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  requestConfirm: (options: ConfirmOptions) => void;
  closeConfirm: () => void;
  refreshSession: () => Promise<void>;
  refreshYears: () => Promise<void>;
  bumpDataVersion: () => void;
  applySession: (session: SessionState) => Promise<void>;
  switchLocalPartner: (userId: string) => Promise<void>;
  lockNow: () => void;
  unlockPin: () => void;
  refreshPinStatus: () => void;
  triggerPwaInstall: () => Promise<boolean>;
  getMemberName: (userId?: string | null, fallback?: string) => string;
}

const UniverseContext = createContext<UniverseContextValue | null>(null);

const THEME_KEY = 'olu_theme_v1';

export const UniverseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [members, setMembers] = useState<CoupleMember[]>([]);
  const [years, setYears] = useState<YearRecord[]>([]);
  const [activeYearId, setActiveYearId] = useState<string | null>(null);
  const [route, setRoute] = useState<RouteKey>('home');
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = getTodayIso();
    return getYearFromIso(today) >= 2027 ? today : '2027-01-01';
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  });
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [yearTransitionLabel, setYearTransitionLabel] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const [dataVersion, setDataVersion] = useState(0);
  const [pinEnabled, setPinEnabled] = useState<boolean>(() => checkPinEnabled());
  const [pinLocked, setPinLocked] = useState<boolean>(() => checkPinEnabled() && !isSessionUnlocked());
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem(THEME_KEY, theme);
    const meta = document.getElementById('theme-color-meta');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0E0B16' : '#FDFBF7');
  }, [theme]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const requestConfirm = useCallback((options: ConfirmOptions) => {
    setConfirmState(options);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmState(null);
  }, []);

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const loadYearsForCouple = useCallback(async (coupleId: string, preferredYearId?: string | null) => {
    const list = await dataService.listYears(coupleId);
    setYears(list);
    if (!list.length) {
      setActiveYearId(null);
      return;
    }
    if (preferredYearId && list.some((y) => y.id === preferredYearId)) {
      setActiveYearId(preferredYearId);
      return;
    }
    const year2027 = list.find((y) => y.year_number === 2027);
    const firstActive = list.find((y) => !y.is_archived);
    setActiveYearId((year2027 || firstActive || list[list.length - 1]).id);
  }, []);

  const applySession = useCallback(
    async (session: SessionState) => {
      setUser(session.user);
      setCouple(session.couple);
      setMembers(session.members);
      if (session.couple) {
        await loadYearsForCouple(session.couple.id);
      } else {
        setYears([]);
        setActiveYearId(null);
      }
      bumpDataVersion();
    },
    [loadYearsForCouple, bumpDataVersion],
  );

  const refreshSession = useCallback(async () => {
    try {
      const session = await dataService.getSession();
      await applySession(session);
    } catch (err) {
      console.error('Session load error:', err);
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  const refreshYears = useCallback(async () => {
    if (!couple) return;
    await loadYearsForCouple(couple.id, activeYearId);
    bumpDataVersion();
  }, [couple, activeYearId, loadYearsForCouple, bumpDataVersion]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  // Keep presence timestamp fresh and re-sync granted iOS Web Push subscriptions after Home settles
  useEffect(() => {
    if (dataService.mode !== 'supabase' || !user?.id || !couple?.id) return;
    const coupleId = couple.id;
    const userId = user.id;
    const timer = window.setTimeout(() => {
      void touchMemberLastSeen(coupleId, userId);
      void syncExistingPushSubscription(coupleId);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [user?.id, couple?.id]);

  // Warn browser refresh/close if journal has unsaved changes
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasUnsavedChanges]);

  const activeYear = years.find((y) => y.id === activeYearId) || years[0] || null;

  const navigate = useCallback(
    (nextRoute: RouteKey, options?: { date?: string; bypassGuard?: boolean }) => {
      const doNav = () => {
        if (options?.date) {
          setSelectedDate(options.date);
          const dateYear = getYearFromIso(options.date);
          const matchingYear = years.find((y) => y.year_number === dateYear);
          if (matchingYear && matchingYear.id !== activeYearId) {
            setActiveYearId(matchingYear.id);
          }
        }
        setHasUnsavedChanges(false);
        setRoute(nextRoute);
        window.scrollTo(0, 0);
      };

      if (hasUnsavedChanges && !options?.bypassGuard && nextRoute !== route) {
        requestConfirm({
          title: 'Kaydedilmemiş Değişiklikler',
          message: 'Bu sayfada henüz kaydedilmemiş değişiklikleriniz var. Çıkmak istediğinize emin misiniz?',
          confirmLabel: 'Yine de Çık',
          cancelLabel: 'Geri Dön',
          danger: true,
          onConfirm: doNav,
        });
        return;
      }
      doNav();
    },
    [hasUnsavedChanges, route, requestConfirm, years, activeYearId],
  );

  const selectYear = useCallback(
    (yearId: string, withCinematic = true) => {
      const target = years.find((y) => y.id === yearId);
      if (!target || target.id === activeYearId) return;

      const applyYear = () => {
        setActiveYearId(target.id);
        setSelectedDate(`${target.year_number}-01-01`);
        bumpDataVersion();
      };

      if (!withCinematic) {
        applyYear();
        return;
      }

      setYearTransitionLabel(`${target.year_number} — ${target.title}`);
      window.setTimeout(() => {
        applyYear();
      }, 420);
      window.setTimeout(() => {
        setYearTransitionLabel(null);
      }, 1250);
    },
    [years, activeYearId, bumpDataVersion],
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const switchLocalPartner = useCallback(
    async (userId: string) => {
      if (!dataService.switchLocalPartner) return;
      const session = await dataService.switchLocalPartner(userId);
      setUser(session.user);
      setMembers(session.members);
      bumpDataVersion();
      showToast(`Aktif yazar: ${session.user?.display_name}`, 'romantic');
    },
    [bumpDataVersion, showToast],
  );

  const lockNow = useCallback(() => {
    if (!checkPinEnabled()) return;
    lockSession();
    setPinEnabled(true);
    setPinLocked(true);
  }, []);

  const unlockPin = useCallback(() => {
    markSessionUnlocked();
    setPinLocked(false);
  }, []);

  const refreshPinStatus = useCallback(() => {
    const enabled = checkPinEnabled();
    setPinEnabled(enabled);
    setPinLocked(enabled && !isSessionUnlocked());
  }, []);

  const triggerPwaInstall = useCallback(async () => {
    if (!installPrompt) return false;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') setInstallPrompt(null);
    return res.outcome === 'accepted';
  }, [installPrompt]);

  const getMemberName = useCallback(
    (userId?: string | null, fallback = ''): string => {
      if (!userId) return fallback;
      const found = members.find((m) => m.user_id === userId);
      if (found) return found.display_name;
      if (user?.id === userId) return user.display_name;
      return fallback;
    },
    [members, user],
  );

  const contextValue = useMemo<UniverseContextValue>(
    () => ({
      loading,
      mode: dataService.mode,
      user,
      couple,
      members,
      years,
      activeYear,
      route,
      selectedDate,
      theme,
      hasUnsavedChanges,
      yearTransitionLabel,
      toasts,
      confirmState,
      dataVersion,
      pinEnabled,
      pinLocked,
      canInstallPwa: Boolean(installPrompt),
      setHasUnsavedChanges,
      navigate,
      selectYear,
      toggleTheme,
      showToast,
      dismissToast,
      requestConfirm,
      closeConfirm,
      refreshSession,
      refreshYears,
      bumpDataVersion,
      applySession,
      switchLocalPartner,
      lockNow,
      unlockPin,
      refreshPinStatus,
      triggerPwaInstall,
      getMemberName,
    }),
    [
      loading,
      user,
      couple,
      members,
      years,
      activeYear,
      route,
      selectedDate,
      theme,
      hasUnsavedChanges,
      yearTransitionLabel,
      toasts,
      confirmState,
      dataVersion,
      pinEnabled,
      pinLocked,
      installPrompt,
      navigate,
      selectYear,
      toggleTheme,
      showToast,
      dismissToast,
      requestConfirm,
      closeConfirm,
      refreshSession,
      refreshYears,
      bumpDataVersion,
      applySession,
      switchLocalPartner,
      lockNow,
      unlockPin,
      refreshPinStatus,
      triggerPwaInstall,
      getMemberName,
    ],
  );

  return <UniverseContext.Provider value={contextValue}>{children}</UniverseContext.Provider>;
};

export function useUniverse(): UniverseContextValue {
  const ctx = useContext(UniverseContext);
  if (!ctx) throw new Error('useUniverse must be used within UniverseProvider');
  return ctx;
}
