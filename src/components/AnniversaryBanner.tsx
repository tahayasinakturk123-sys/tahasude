import React, { useEffect, useMemo } from 'react';
import { PartyPopper, Sparkles } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { getTodayIso, parseIsoDate } from '../lib/dateUtils';
import { triggerConfetti, triggerFloatingHearts } from '../lib/confetti';

export const AnniversaryBanner: React.FC = () => {
  const { couple, members } = useUniverse();
  const todayIso = getTodayIso();

  const milestone = useMemo(() => {
    const startRaw = couple?.relationship_start_date || '2026-01-20T23:22';
    const start = parseIsoDate(startRaw);
    const today = parseIsoDate(todayIso);
    const startDay = start.getDate();

    const monthsDiff =
      (today.getFullYear() - start.getFullYear()) * 12 +
      (today.getMonth() - start.getMonth());

    // Exact anniversary day (same day-of-month, at least 1 month together)
    if (today.getDate() === startDay && monthsDiff >= 1) {
      const isYear = monthsDiff % 12 === 0;
      return {
        type: 'today' as const,
        isYear,
        count: isYear ? monthsDiff / 12 : monthsDiff,
        totalMonths: monthsDiff,
      };
    }

    // Approaching anniversary (1..3 days before the next occurrence of startDay)
    const nextDate = new Date(today.getFullYear(), today.getMonth(), startDay);
    if (nextDate.getTime() < today.getTime()) {
      nextDate.setMonth(nextDate.getMonth() + 1);
    }
    const daysLeft = Math.round((nextDate.getTime() - today.getTime()) / 86_400_000);
    const nextMonths =
      (nextDate.getFullYear() - start.getFullYear()) * 12 +
      (nextDate.getMonth() - start.getMonth());

    if (daysLeft >= 1 && daysLeft <= 3 && nextMonths >= 1) {
      return {
        type: 'upcoming' as const,
        daysLeft,
        nextMonths,
        isYear: nextMonths % 12 === 0,
      };
    }

    return null;
  }, [couple?.relationship_start_date, todayIso]);

  useEffect(() => {
    if (!milestone || milestone.type !== 'today') return;
    const key = `olu_anniv_confetti_${todayIso}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    const timer = window.setTimeout(() => {
      triggerConfetti(2800);
      triggerFloatingHearts();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [milestone, todayIso]);

  if (!milestone) return null;

  const partnerLabel =
    members.length >= 2
      ? `${members[0].display_name} ♥ ${members[1].display_name}`
      : 'Taha ♥ Asude';

  if (milestone.type === 'upcoming') {
    const label = milestone.isYear
      ? `${milestone.nextMonths / 12}. yıl dönümünüze`
      : `${milestone.nextMonths}. ay dönümünüze`;
    return (
      <div className="glass-card animate-fade-up flex items-center justify-center gap-2 bg-gradient-to-r from-blush-50/85 via-white/80 to-lavender-50/85 px-4 py-2.5 text-center text-xs font-semibold text-stone-700 dark:from-blush-500/15 dark:via-night-800/80 dark:to-lavender-500/15 dark:text-stone-200">
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-blush-500 dark:text-blush-300" />
        <span>
          {label} sadece <strong className="text-blush-500 dark:text-blush-300">{milestone.daysLeft} gün</strong> kaldı!
        </span>
      </div>
    );
  }

  return (
    <section className="glass-card animate-card-enter animate-shimmer-ring relative overflow-hidden bg-gradient-to-r from-blush-100/95 via-cream-50/90 to-lavender-100/95 p-5 text-center dark:from-blush-500/25 dark:via-night-800/90 dark:to-lavender-500/25 sm:p-6">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-blush-500 shadow-sm dark:bg-white/10 dark:text-blush-200">
        <PartyPopper className="h-3.5 w-3.5" />
        {partnerLabel}
      </div>
      <h2 className="mt-2.5 font-display text-3xl font-bold text-stone-900 dark:text-white sm:text-4xl">
        {milestone.isYear
          ? `${milestone.count}. Yıl Dönümünüz Kutlu Olsun!`
          : `${milestone.count}. Ay Dönümünüz Kutlu Olsun!`}
      </h2>
      <p className="mt-1 text-xs text-stone-600 dark:text-stone-300 sm:text-sm">
        Birlikte biriktirdiğiniz her gün için iyi ki varsınız 💕
      </p>
      <button
        type="button"
        onClick={(e) => {
          triggerConfetti(2600);
          triggerFloatingHearts(e.clientX, e.clientY);
        }}
        className="btn-primary mt-3.5 px-4 py-2 text-xs"
      >
        <PartyPopper className="h-3.5 w-3.5" />
        Konfeti Patlat!
      </button>
    </section>
  );
};
