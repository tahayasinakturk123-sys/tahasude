import React, { useEffect, useMemo, useState } from 'react';
import { Bell, ChevronDown, ChevronUp, Heart, MessageSquarePlus, Send, Trash2 } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { supabase } from '../lib/supabase';
import { NUDGE_OPTIONS } from '../lib/constants';
import { formatRelativeTurkish, trDative } from '../lib/dateUtils';
import { triggerFloatingHearts } from '../lib/confetti';
import { getNotificationPermission, isPushSupported, sendPartnerPush } from '../lib/pushNotifications';
import type { LoveNudge, LoveNudgeKind } from '../types';

const PAST_TEXT_BY_KIND = new Map<string, string>(
  NUDGE_OPTIONS.map((o) => [o.kind, o.pastText]),
);

export const LoveNudgeCard: React.FC = () => {
  const { user, couple, members, mode, dataVersion, getMemberName, showToast, navigate } = useUniverse();

  const nudgeCacheKey = couple ? `olu_nudges_cache_${couple.id}` : null;
  const [nudges, setNudges] = useState<LoveNudge[]>(() => {
    if (!couple) return [];
    try {
      const raw = localStorage.getItem(`olu_nudges_cache_${couple.id}`);
      if (raw) return JSON.parse(raw) as LoveNudge[];
    } catch {
      // ignore
    }
    return [];
  });
  const [noteOpen, setNoteOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [sendingKind, setSendingKind] = useState<LoveNudgeKind | null>(null);
  const [, setRelTick] = useState(0);

  // Refresh relative timestamps every 30s
  useEffect(() => {
    const id = window.setInterval(() => setRelTick((t) => t + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Load recent nudges
  useEffect(() => {
    if (!couple) return;
    let cancelled = false;
    dataService
      .listNudges(couple.id, 15)
      .then((rows) => {
        if (!cancelled) {
          setNudges(rows);
          if (nudgeCacheKey) {
            try {
              localStorage.setItem(nudgeCacheKey, JSON.stringify(rows.slice(0, 5)));
            } catch {
              // ignore
            }
          }
        }
      })
      .catch(() => {
        // Silent fallback to avoid noisy home banner if table unavailable
      });
    return () => {
      cancelled = true;
    };
  }, [couple, dataVersion]);

  // Realtime listener for live two-phone touches
  useEffect(() => {
    if (mode !== 'supabase' || !supabase || !couple) return;
    const client = supabase;
    const channel = client
      .channel(`love_nudges_${couple.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'love_nudges',
          filter: `couple_id=eq.${couple.id}`,
        },
        (payload) => {
          const incoming = payload.new as LoveNudge;
          if (!incoming?.id) return;
          setNudges((prev) => {
            if (prev.some((n) => n.id === incoming.id)) return prev;
            return [incoming, ...prev].slice(0, 15);
          });
          if (incoming.sender_id && incoming.sender_id !== user?.id) {
            const name = getMemberName(incoming.sender_id, incoming.sender_name);
            const past = PAST_TEXT_BY_KIND.get(incoming.kind) || 'seni düşündü';
            triggerFloatingHearts();
            showToast(`${name} az önce ${past} ${incoming.emoji}`, 'romantic');
          }
        },
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [mode, couple, user?.id, getMemberName, showToast]);

  const partnerName = useMemo(() => {
    const other = members.find((m) => m.user_id !== user?.id);
    if (other?.display_name) return other.display_name;
    return user?.display_name?.toLocaleLowerCase('tr-TR') === 'asude' ? 'Taha' : 'Asude';
  }, [members, user?.id, user?.display_name]);

  const latestPartnerNudge = useMemo(
    () => nudges.find((n) => n.sender_id !== user?.id) || null,
    [nudges, user?.id],
  );

  const isRecentPartnerNudge = useMemo(() => {
    if (!latestPartnerNudge) return false;
    return Date.now() - new Date(latestPartnerNudge.created_at).getTime() < 86_400_000;
  }, [latestPartnerNudge]);

  const handleSend = async (
    opt: (typeof NUDGE_OPTIONS)[number],
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (!couple || !user || sendingKind) return;
    setSendingKind(opt.kind);
    try {
      const saved = await dataService.sendNudge({
        couple_id: couple.id,
        kind: opt.kind,
        emoji: opt.emoji,
        label: opt.label,
        note: noteText.trim(),
      });
      setNudges((prev) => [saved, ...prev.filter((n) => n.id !== saved.id)].slice(0, 15));
      setNoteText('');
      setNoteOpen(false);
      triggerFloatingHearts(event.clientX, event.clientY);
      showToast(`${trDative(partnerName)} "${opt.label}" izi bırakıldı ${opt.emoji}`, 'romantic');
      if (mode === 'supabase') {
        const sender = user.display_name || 'Sevgilin';
        const noteSuffix = saved.note ? ` — "${saved.note}"` : '';
        void sendPartnerPush(couple.id, {
          title: `${sender} ${opt.emoji}`,
          body: `${sender} az önce ${opt.pastText}${noteSuffix}`,
          tag: 'tahasude-nudge',
        });
      }
    } catch {
      showToast('Dokunuş gönderilemedi, lütfen tekrar dene.', 'error');
    } finally {
      setSendingKind(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await dataService.deleteNudge(id);
      setNudges((prev) => prev.filter((n) => n.id !== id));
    } catch {
      showToast('Kayıt silinemedi.', 'error');
    }
  };

  return (
    <section className="glass-card p-4 sm:p-5">
      {/* Partner's Latest Touch Banner */}
      {latestPartnerNudge ? (
        <div
          className={`mb-3 flex items-start gap-3 rounded-2xl px-3.5 py-2.5 transition-colors sm:px-4 ${
            isRecentPartnerNudge
              ? 'animate-shimmer-ring bg-gradient-to-r from-blush-100/90 via-rose-50/80 to-lavender-100/80 ring-1 ring-blush-200/70 dark:from-blush-500/20 dark:via-rose-500/15 dark:to-lavender-500/20 dark:ring-blush-400/25'
              : 'bg-white/60 dark:bg-white/5'
          }`}
        >
          <span className="mt-0.5 text-2xl leading-none">{latestPartnerNudge.emoji}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-sm text-stone-800 dark:text-stone-100">
              {isRecentPartnerNudge && (
                <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-blush-400 animate-pulse" />
              )}
              <span className="font-semibold">
                {getMemberName(latestPartnerNudge.sender_id, latestPartnerNudge.sender_name)}
              </span>
              <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                {formatRelativeTurkish(latestPartnerNudge.created_at)}
              </span>
              <span className="text-stone-700 dark:text-stone-200">
                {PAST_TEXT_BY_KIND.get(latestPartnerNudge.kind) || 'seni düşündü'}
              </span>
            </div>
            {latestPartnerNudge.note && (
              <p className="mt-1 text-xs italic leading-relaxed text-stone-600 dark:text-stone-300">
                &ldquo;{latestPartnerNudge.note}&rdquo;
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="mb-3 flex items-center gap-2.5 rounded-2xl bg-blush-50/60 px-3.5 py-2.5 text-xs text-stone-600 dark:bg-white/5 dark:text-stone-300">
          <Heart className="h-4 w-4 shrink-0 text-blush-400" />
          <span>Tek dokunuşla {trDative(partnerName)} küçük bir iz bırak 💕</span>
        </div>
      )}

      {/* 4 Calm Quick-Send Buttons */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {NUDGE_OPTIONS.map((opt) => {
          const isSending = sendingKind === opt.kind;
          return (
            <button
              key={opt.kind}
              type="button"
              disabled={sendingKind !== null}
              onClick={(e) => handleSend(opt, e)}
              className="group flex items-center justify-center gap-2 rounded-2xl border border-blush-100/80 bg-white/75 px-3 py-2.5 text-xs font-semibold text-stone-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blush-200 hover:bg-blush-50/90 hover:shadow-md active:scale-95 disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:text-stone-200 dark:hover:bg-white/10 sm:text-[13px]"
            >
              <span className="text-base leading-none transition-transform duration-200 group-hover:scale-125 group-hover:-rotate-6">
                {isSending ? '✨' : opt.emoji}
              </span>
              <span className="truncate">{opt.label}</span>
            </button>
          );
        })}
      </div>

      {/* Expandable Mini Note & Recent History Controls */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setNoteOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 transition hover:bg-blush-50 hover:text-blush-500 dark:hover:bg-white/5 dark:hover:text-blush-300"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>{noteOpen ? 'Notu gizle' : '+ Küçük not ekle'}</span>
          </button>

          {mode === 'supabase' && isPushSupported() && getNotificationPermission() === 'default' && (
            <button
              type="button"
              onClick={() => navigate('settings')}
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-lavender-500 transition hover:bg-lavender-50 dark:text-lavender-300 dark:hover:bg-white/5"
              title="Telefon bildirimlerini aç"
            >
              <Bell className="h-3 w-3" />
              <span>Bildirim aç</span>
            </button>
          )}
        </div>

        {nudges.length > 0 && (
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 transition hover:bg-lavender-50 hover:text-lavender-500 dark:hover:bg-white/5 dark:hover:text-lavender-300"
          >
            <span>Son izler ({nudges.length})</span>
            {historyOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {/* Optional One-Line Mini Note Input */}
      {noteOpen && (
        <div className="animate-tab-enter mt-2 flex items-center gap-2">
          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            maxLength={120}
            placeholder="İstersen tek satırlık küçük bir not yaz, sonra yukarıdan seç..."
            className="glass-input flex-1 py-2 text-base sm:text-sm"
          />
          {noteText.trim() && (
            <button
              type="button"
              disabled={sendingKind !== null}
              onClick={(e) => handleSend(NUDGE_OPTIONS[0], e)}
              className="btn-primary shrink-0 px-3 py-2 text-xs"
              title="Notu 'Seni düşündüm' ile gönder"
              aria-label="Gönder"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Compact Recent History (latest 5) */}
      {historyOpen && nudges.length > 0 && (
        <ul className="animate-tab-enter mt-2.5 space-y-1.5 border-t border-stone-200/60 pt-2.5 dark:border-white/10">
          {nudges.slice(0, 5).map((n) => (
            <li
              key={n.id}
              className="flex items-start justify-between gap-2 rounded-xl bg-white/50 px-3 py-2 text-xs dark:bg-white/5"
            >
              <div className="flex min-w-0 items-start gap-2">
                <span className="mt-0.5 text-sm leading-none">{n.emoji}</span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="font-semibold text-stone-800 dark:text-stone-100">
                      {getMemberName(n.sender_id, n.sender_name)}
                    </span>
                    <span className="text-stone-500 dark:text-stone-400">· {n.label}</span>
                  </div>
                  {n.note && (
                    <p className="mt-0.5 truncate text-stone-600 dark:text-stone-300">
                      &ldquo;{n.note}&rdquo;
                    </p>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="text-[11px] text-stone-400 dark:text-stone-500">
                  {formatRelativeTurkish(n.created_at)}
                </span>
                {n.sender_id === user?.id && (
                  <button
                    type="button"
                    onClick={() => handleDelete(n.id)}
                    className="rounded-lg p-1 text-stone-400 transition hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/15"
                    title="Sil"
                    aria-label="Dokunuşu sil"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
