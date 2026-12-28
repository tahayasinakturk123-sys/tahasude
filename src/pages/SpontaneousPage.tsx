import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Dices, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { SPONTANEOUS_IDEAS } from '../lib/constants';
import { DecisionWheel, type WheelSliceItem } from '../components/DecisionWheel';
import type { SpontaneousActivity } from '../types';

export const SpontaneousPage: React.FC = () => {
  const { couple, dataVersion, bumpDataVersion, showToast, requestConfirm, getMemberName } = useUniverse();

  const [items, setItems] = useState<SpontaneousActivity[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Genel');
  const [notes, setNotes] = useState('');
  const [rolling, setRolling] = useState(false);
  const [wheelOpen, setWheelOpen] = useState(true);
  const [suggested, setSuggested] = useState<SpontaneousActivity | null>(null);
  const [wheelSampleWinner, setWheelSampleWinner] = useState<WheelSliceItem | null>(null);

  useEffect(() => {
    if (!couple) return;
    let cancelled = false;
    (async () => {
      const list = await dataService.listSpontaneous(couple.id);
      if (!cancelled) setItems(list);
    })();
    return () => {
      cancelled = true;
    };
  }, [couple, dataVersion]);

  const pendingItems = items.filter((i) => !i.is_done);
  const doneItems = items.filter((i) => i.is_done);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !title.trim()) return;
    try {
      const saved = await dataService.saveSpontaneous({
        couple_id: couple.id,
        title: title.trim(),
        category: category.trim() || 'Genel',
        notes: notes.trim(),
      });
      setItems((prev) => [saved, ...prev]);
      setTitle('');
      setNotes('');
      bumpDataVersion();
      showToast('Spontane aktivite eklendi!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Eklenemedi.', 'error');
    }
  };

  const handleQuickIdea = async (idea: { title: string; category: string }) => {
    if (!couple) return;
    const saved = await dataService.saveSpontaneous({
      couple_id: couple.id,
      title: idea.title,
      category: idea.category,
      notes: '',
    });
    setItems((prev) => [saved, ...prev]);
    bumpDataVersion();
    showToast(`"${idea.title}" listeye eklendi.`, 'romantic');
  };

  const handleRollRandom = () => {
    const pool = pendingItems.length ? pendingItems : items;
    if (!pool.length) {
      showToast('Öneri için önce birkaç aktivite ekleyin.', 'info');
      return;
    }
    setRolling(true);
    let ticks = 0;
    const timer = window.setInterval(() => {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      setSuggested(pick);
      ticks += 1;
      if (ticks >= 10) {
        window.clearInterval(timer);
        setRolling(false);
      }
    }, 90);
  };

  const handleToggle = async (item: SpontaneousActivity) => {
    const updated = await dataService.toggleSpontaneous(item);
    setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
    if (suggested?.id === updated.id && updated.is_done) {
      setSuggested(null);
    }
    bumpDataVersion();
    showToast(updated.is_done ? 'Harika! Bir anı daha tamamlandı.' : 'Tekrar yapılacaklara alındı.', 'romantic');
  };

  const handleDelete = (item: SpontaneousActivity) => {
    requestConfirm({
      title: 'Aktiviteyi Sil',
      message: `"${item.title}" listeden silinsin mi?`,
      confirmLabel: 'Sil',
      danger: true,
      onConfirm: async () => {
        await dataService.deleteSpontaneous(item.id);
        setItems((prev) => prev.filter((i) => i.id !== item.id));
        if (suggested?.id === item.id) setSuggested(null);
        bumpDataVersion();
      },
    });
  };

  const wheelSourceItems: WheelSliceItem[] = pendingItems.length >= 2
    ? pendingItems.map((i) => ({ id: i.id, label: i.title, category: i.category }))
    : items.length >= 2
      ? items.map((i) => ({ id: i.id, label: i.title, category: i.category }))
      : SPONTANEOUS_IDEAS.slice(0, 6).map((idea, idx) => ({
          id: `sample-${idx}`,
          label: idea.title,
          category: idea.category,
        }));

  const isSampleWheel = pendingItems.length < 2 && items.length < 2;

  const handleWheelWinner = (winner: WheelSliceItem) => {
    const matched = items.find((i) => i.id === winner.id);
    if (matched) {
      setWheelSampleWinner(null);
      setSuggested(matched);
      showToast(`Çark seçti: ${matched.title} 🎉`, 'romantic');
    } else {
      setSuggested(null);
      setWheelSampleWinner(winner);
      showToast(`Öneri çıktı: ${winner.label} 🎉`, 'romantic');
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header & Interactive Decision Wheel Stage */}
      <div className="glass-card relative overflow-hidden p-5 sm:p-8">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56"
          style={{
            background: 'radial-gradient(circle, rgba(207, 192, 245, 0.3) 0%, transparent 70%)',
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-blush-500 dark:text-blush-300">
              Spontane Aktiviteler
            </p>
            <h1 className="font-display text-3xl font-semibold text-stone-900 dark:text-white sm:text-4xl">
              Birlikte Yapılacaklar
            </h1>
            <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-300">
              &ldquo;Bugün ne yapsak?&rdquo; dediğinizde karar çarkını çevirin.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setWheelOpen((v) => !v)}
              className="btn-secondary shrink-0 px-4 py-2.5 text-xs"
            >
              {wheelOpen ? 'Çarkı Gizle' : 'Karar Çarkını Aç 🎡'}
            </button>
            <button
              type="button"
              onClick={handleRollRandom}
              disabled={rolling}
              className="btn-primary shrink-0 px-5 py-2.5 text-xs sm:text-sm"
            >
              <Dices className={`h-4 w-4 ${rolling ? 'animate-spin' : ''}`} />
              {rolling ? 'Seçiliyor...' : 'Hızlı Öneri'}
            </button>
          </div>
        </div>

        {wheelOpen && (
          <div className="animate-tab-enter relative z-10 mt-6 flex flex-col items-center">
            {isSampleWheel && (
              <p className="mb-3 rounded-full bg-white/75 px-3.5 py-1 text-[11px] font-medium text-stone-500 dark:bg-white/10 dark:text-stone-300">
                Şimdilik hazır fikirlerle döner — kendi fikirlerinizi ekledikçe çark güncellenir ✨
              </p>
            )}
            <DecisionWheel items={wheelSourceItems} onWinner={handleWheelWinner} />
          </div>
        )}

        {(suggested || wheelSampleWinner) && (
          <div className="relative z-10 mt-6 animate-card-enter rounded-3xl border border-blush-200 bg-gradient-to-r from-blush-50/90 via-white/85 to-lavender-50/90 p-5 text-center shadow-sm dark:border-white/10 dark:from-night-900/90 dark:to-night-800/90">
            <span className="pill-badge bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200">
              ✨ Çarkın Seçimi • {suggested ? suggested.category : wheelSampleWinner?.category || 'Fikir'}
            </span>
            <h2 className="mt-2 font-display text-3xl font-bold text-stone-900 dark:text-white sm:text-4xl">
              {suggested ? suggested.title : wheelSampleWinner?.label}
            </h2>
            {suggested?.notes && (
              <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">{suggested.notes}</p>
            )}
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setWheelSampleWinner(null);
                  handleRollRandom();
                }}
                className="btn-secondary text-xs"
              >
                Başka Öner
              </button>
              {suggested ? (
                <button type="button" onClick={() => handleToggle(suggested)} className="btn-primary text-xs">
                  <CheckCircle2 className="h-4 w-4" />
                  {suggested.is_done ? 'Yeniden Planla' : 'Yaptık!'}
                </button>
              ) : (
                wheelSampleWinner && (
                  <button
                    type="button"
                    onClick={async () => {
                      await handleQuickIdea({
                        title: wheelSampleWinner.label,
                        category: wheelSampleWinner.category || 'Genel',
                      });
                      setWheelSampleWinner(null);
                    }}
                    className="btn-primary text-xs"
                  >
                    <Plus className="h-4 w-4" />
                    Listemize Ekle
                  </button>
                )
              )}
            </div>
          </div>
        )}
      </div>

      {/* Add Form + Quick Idea Chips */}
      <div className="glass-card p-6">
        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 sm:grid-cols-[1.5fr_1fr_1fr_auto]">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Yeni aktivite ekle (örn. Birlikte kahve içmek)"
            className="glass-input"
          />
          <input
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Kategori"
            className="glass-input"
          />
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Küçük not (isteğe bağlı)"
            className="glass-input"
          />
          <button type="submit" className="btn-primary px-5">
            <Plus className="h-4 w-4" />
            Ekle
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-stone-500 dark:text-stone-400">Hızlı fikirler:</span>
          {SPONTANEOUS_IDEAS.filter((idea) => !items.some((i) => i.title.toLowerCase() === idea.title.toLowerCase())).map(
            (idea) => (
              <button
                key={idea.title}
                type="button"
                onClick={() => handleQuickIdea(idea)}
                className="rounded-xl bg-white/70 px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-blush-100 dark:bg-night-900/60 dark:text-stone-200 dark:hover:bg-night-700"
              >
                + {idea.title}
              </button>
            ),
          )}
        </div>
      </div>

      {/* Pending & Done Lists */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="glass-card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
            <Sparkles className="h-5 w-5 text-blush-400" />
            Yapılacaklar ({pendingItems.length})
          </h2>
          {pendingItems.length ? (
            <div className="space-y-2">
              {pendingItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-2xl bg-white/65 px-3.5 py-3 transition hover:bg-white dark:bg-night-900/50"
                >
                  <button type="button" onClick={() => handleToggle(item)} className="text-stone-400 hover:text-blush-500">
                    <Circle className="h-5 w-5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-stone-800 dark:text-stone-100">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-stone-400">
                      {item.category}
                      {item.notes ? ` • ${item.notes}` : ''}
                      {getMemberName(item.created_by) ? ` • ${getMemberName(item.created_by)}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-stone-500">Henüz bekleyen spontane aktivite yok.</p>
          )}
        </div>

        <div className="glass-card p-5">
          <h2 className="mb-3 flex items-center gap-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            Birlikte Yaptıklarımız ({doneItems.length})
          </h2>
          {doneItems.length ? (
            <div className="space-y-2">
              {doneItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-2xl bg-emerald-50/50 px-3.5 py-3 dark:bg-emerald-500/10"
                >
                  <button type="button" onClick={() => handleToggle(item)} className="text-emerald-500">
                    <CheckCircle2 className="h-5 w-5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-stone-600 line-through dark:text-stone-300">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-stone-400">
                      {item.category} • {item.done_count} kez yapıldı
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="rounded-lg p-1.5 text-stone-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-stone-500">Henüz tamamlanan spontane aktivite yok.</p>
          )}
        </div>
      </div>
    </div>
  );
};
