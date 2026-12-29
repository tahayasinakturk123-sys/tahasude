import React, { useMemo, useRef, useState } from 'react';
import { Check, Dices, Flame, MessageCircle, SkipForward } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { TOD_TIERS, TRUTH_OR_DARE_CARDS, type TruthOrDareCard, type TruthOrDareTier } from '../lib/gameQuestions';
import { triggerFloatingHearts, triggerSparkleBurst } from '../lib/confetti';

export const TruthOrDareTab: React.FC = () => {
  const { user } = useUniverse();

  const [tier, setTier] = useState<'all' | TruthOrDareTier>('all');
  const [turn, setTurn] = useState<'Taha' | 'Asude'>(() =>
    user?.display_name?.toLocaleLowerCase('tr-TR') === 'asude' ? 'Asude' : 'Taha',
  );
  const [scores, setScores] = useState({ Taha: 0, Asude: 0 });
  const [card, setCard] = useState<TruthOrDareCard | null>(null);
  const seenRef = useRef<Set<string>>(new Set());

  const filteredCards = useMemo(
    () =>
      tier === 'all'
        ? TRUTH_OR_DARE_CARDS
        : TRUTH_OR_DARE_CARDS.filter((c) => c.tier === tier),
    [tier],
  );

  const drawCard = (type: 'truth' | 'dare', e?: React.MouseEvent<HTMLButtonElement>) => {
    if (e) triggerSparkleBurst(e.clientX, e.clientY);
    const pool = filteredCards.filter((c) => c.type === type);
    let unseen = pool.filter((c) => !seenRef.current.has(c.id));
    if (unseen.length === 0) {
      pool.forEach((c) => seenRef.current.delete(c.id));
      unseen = pool;
    }
    const chosen = unseen[Math.floor(Math.random() * unseen.length)];
    seenRef.current.add(chosen.id);
    setCard(chosen);
  };

  const rotateTurn = () => setTurn((t) => (t === 'Taha' ? 'Asude' : 'Taha'));

  const handleComplete = (e: React.MouseEvent<HTMLButtonElement>) => {
    triggerFloatingHearts(e.clientX, e.clientY);
    setScores((prev) => ({ ...prev, [turn]: prev[turn] + 1 }));
    setCard(null);
    rotateTurn();
  };

  const handleSkip = () => {
    setCard(null);
    rotateTurn();
  };

  return (
    <div className="space-y-4">
      <div className="glass-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
              Doğruluk mu Cesaret mi? 🎲
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {TRUTH_OR_DARE_CARDS.length} kart — modu seçin, sırayla kart çekin!
            </p>
          </div>
          <span className="pill-badge bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200">
            Sıra: {turn}
          </span>
        </div>

        {/* Tier Selector */}
        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {TOD_TIERS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTier(t.id);
                setCard(null);
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                tier === t.id
                  ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                  : 'bg-white/80 text-stone-600 hover:bg-white dark:bg-white/5 dark:text-stone-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Live Round Scoreboard (tap either side to manually switch turn) */}
        <div className="grid grid-cols-2 gap-2">
          {(['Taha', 'Asude'] as const).map((player) => {
            const active = turn === player;
            return (
              <button
                key={player}
                type="button"
                onClick={() => setTurn(player)}
                className={`rounded-2xl px-3 py-2 text-center transition ${
                  active
                    ? player === 'Asude'
                      ? 'bg-blush-100/95 ring-2 ring-blush-400 dark:bg-blush-500/25'
                      : 'bg-lavender-100/95 ring-2 ring-lavender-400 dark:bg-lavender-500/25'
                    : 'bg-white/70 opacity-75 dark:bg-white/5'
                }`}
              >
                <div className="text-[11px] font-semibold text-stone-600 dark:text-stone-200">
                  {player} {active ? '• Sıra' : ''}
                </div>
                <div className="font-display text-2xl font-bold text-stone-900 dark:text-white">
                  {scores[player]}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Choice or Revealed Card */}
      <div className="glass-card p-5 sm:p-7">
        {!card ? (
          <div className="space-y-4 text-center">
            <p className="font-display text-2xl font-semibold text-stone-800 dark:text-white sm:text-3xl">
              {turn}, hangisini seçiyorsun?
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={(e) => drawCard('truth', e)}
                className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-3xl bg-gradient-to-br from-lavender-100 to-indigo-100/90 p-6 font-display text-2xl font-bold text-stone-900 ring-1 ring-lavender-200 transition-transform hover:-translate-y-0.5 active:scale-95 dark:from-lavender-500/25 dark:to-indigo-500/20 dark:text-white dark:ring-white/10"
              >
                <MessageCircle className="h-7 w-7 text-lavender-500 dark:text-lavender-300" />
                <span>Doğruluk</span>
              </button>
              <button
                type="button"
                onClick={(e) => drawCard('dare', e)}
                className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-3xl bg-gradient-to-br from-blush-100 to-rose-100/90 p-6 font-display text-2xl font-bold text-stone-900 ring-1 ring-blush-200 transition-transform hover:-translate-y-0.5 active:scale-95 dark:from-blush-500/25 dark:to-rose-500/20 dark:text-white dark:ring-white/10"
              >
                <Flame className="h-7 w-7 text-rose-500 dark:text-rose-300" />
                <span>Cesaret</span>
              </button>
            </div>
          </div>
        ) : (
          <div key={card.id} className="animate-card-enter space-y-5 text-center">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span
                className={`pill-badge ${
                  card.type === 'truth'
                    ? 'bg-lavender-100 text-lavender-600 dark:bg-lavender-500/25 dark:text-lavender-200'
                    : 'bg-rose-100 text-rose-600 dark:bg-rose-500/25 dark:text-rose-200'
                }`}
              >
                {card.type === 'truth' ? '💬 Doğruluk' : '🔥 Cesaret'}
              </span>
              <span className="pill-badge bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300">
                {card.tier === 'sweet'
                  ? 'Tatlı 🌸'
                  : card.tier === 'fun'
                    ? 'Eğlenceli 😂'
                    : card.tier === 'deep'
                      ? 'Derin & Gece 🌙'
                      : 'Cesur 🔥'}
              </span>
            </div>

            <h3 className="font-display text-3xl font-semibold leading-snug text-stone-900 dark:text-white sm:text-4xl">
              {card.text}
            </h3>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button type="button" onClick={handleComplete} className="btn-primary px-5 py-2.5 text-xs sm:text-sm">
                <Check className="h-4 w-4" />
                Yaptım (+1)
              </button>
              <button type="button" onClick={(e) => drawCard(card.type, e)} className="btn-secondary text-xs">
                <Dices className="h-3.5 w-3.5" />
                Başka Kart
              </button>
              <button type="button" onClick={handleSkip} className="btn-ghost text-xs">
                <SkipForward className="h-3.5 w-3.5" />
                Pas
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
