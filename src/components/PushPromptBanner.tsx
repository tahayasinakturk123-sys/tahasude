import React, { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import {
  enablePushNotifications,
  getCurrentPushSubscription,
  getNotificationPermission,
  isIosDevice,
  isPushSupported,
  isStandaloneMode,
} from '../lib/pushNotifications';

const DISMISS_KEY = 'olu_push_banner_dismissed_v1';

export const PushPromptBanner: React.FC = () => {
  const { mode, couple, showToast } = useUniverse();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  const needsHomeScreen = isIosDevice() && !isStandaloneMode();

  useEffect(() => {
    if (mode !== 'supabase' || !couple) {
      setVisible(false);
      return;
    }
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === '1') {
        setVisible(false);
        return;
      }
    } catch {
      // ignore
    }

    const perm = getNotificationPermission();
    if (perm === 'denied') {
      setVisible(false);
      return;
    }

    if (!isPushSupported()) {
      setVisible(needsHomeScreen);
      return;
    }

    let cancelled = false;
    getCurrentPushSubscription().then((sub) => {
      if (cancelled) return;
      setVisible(!sub || perm !== 'granted');
    });
    return () => {
      cancelled = true;
    };
  }, [mode, couple, needsHomeScreen]);

  if (!visible || !couple) return null;

  const handleDismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
    setVisible(false);
  };

  const handleEnable = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await enablePushNotifications(couple.id);
      setVisible(false);
      showToast('Bildirimler açıldı! Tiramisu ve özel günler artık cebinde! 💕🐾', 'romantic');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bildirim izni alınamadı.', 'info');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-card animate-tab-enter flex items-center justify-between gap-3 bg-gradient-to-r from-blush-50/95 via-white/95 to-lavender-50/95 px-4 py-3 ring-1 ring-blush-200/70 dark:from-blush-500/15 dark:via-night-800/90 dark:to-lavender-500/15 dark:ring-white/10">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blush-400 to-lavender-400 text-white shadow-sm">
          <Bell className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-stone-900 dark:text-white">
            {needsHomeScreen
              ? 'Ana ekrandaki “Biz” uygulamasından açıp bildirimleri aktifleştir'
              : 'Tiramisu’nun sürprizleri & özel gün bildirimleri'}
          </p>
          <p className="truncate text-[11px] text-stone-500 dark:text-stone-400">
            {needsHomeScreen
              ? 'iPhone’da bildirim için Paylaş → Ana Ekrana Ekle gerekir.'
              : 'Baba/Anne mesajları, özlem ve ay dönümü kutlamaları için 1 tıkla aç.'}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {!needsHomeScreen && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleEnable()}
            className="btn-primary whitespace-nowrap px-3 py-1.5 text-[11px]"
          >
            {busy ? 'Açılıyor...' : 'Aç'}
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          className="rounded-full p-1 text-stone-400 transition hover:bg-stone-200/60 hover:text-stone-700 dark:hover:bg-white/10 dark:hover:text-stone-200"
          aria-label="Kapat"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
