import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Lightbulb,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { GOAL_CATEGORIES, GOAL_IDEAS, PRIORITY_LABELS } from '../lib/constants';
import { formatShortDate, getTodayIso } from '../lib/dateUtils';
import { processImageFile } from '../lib/imageUtils';
import { triggerConfetti } from '../lib/confetti';
import type { GoalCategory, GoalPriority, GoalStatus, YearlyGoal } from '../types';

export const GoalsPage: React.FC = () => {
  const { couple, activeYear, dataVersion, bumpDataVersion, showToast, requestConfirm, getMemberName } = useUniverse();

  const [goals, setGoals] = useState<YearlyGoal[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | GoalStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | GoalCategory>('all');
  const [showIdeas, setShowIdeas] = useState(false);

  // Add/edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<GoalCategory>('travel');
  const [targetDate, setTargetDate] = useState('');
  const [priority, setPriority] = useState<GoalPriority>('medium');
  const [status, setStatus] = useState<GoalStatus>('pending');
  const [coverBlob, setCoverBlob] = useState<Blob | null>(null);

  // Completion story modal
  const [completingGoal, setCompletingGoal] = useState<YearlyGoal | null>(null);
  const [completionStory, setCompletionStory] = useState('');
  const [completionDate, setCompletionDate] = useState(getTodayIso());
  const [completionBlob, setCompletionBlob] = useState<Blob | null>(null);

  useEffect(() => {
    if (!couple || !activeYear) return;
    let cancelled = false;
    (async () => {
      const list = await dataService.listGoals(couple.id, activeYear.id);
      if (!cancelled) setGoals(list);
    })();
    return () => {
      cancelled = true;
    };
  }, [couple, activeYear, dataVersion]);

  const completedCount = goals.filter((g) => g.status === 'completed').length;
  const progress = goals.length ? Math.round((completedCount / goals.length) * 100) : 0;

  const filtered = useMemo(() => {
    return goals.filter((g) => {
      if (statusFilter !== 'all' && g.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
      return true;
    });
  }, [goals, statusFilter, categoryFilter]);

  const openNewGoal = (preset?: { title: string; category: GoalCategory; description: string }) => {
    setEditId(null);
    setTitle(preset?.title || '');
    setDescription(preset?.description || '');
    setCategory(preset?.category || 'travel');
    setTargetDate('');
    setPriority('medium');
    setStatus('pending');
    setCoverBlob(null);
    setModalOpen(true);
  };

  const openEditGoal = (g: YearlyGoal) => {
    setEditId(g.id);
    setTitle(g.title);
    setDescription(g.description);
    setCategory(g.category);
    setTargetDate(g.target_date || '');
    setPriority(g.priority);
    setStatus(g.status);
    setCoverBlob(null);
    setModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !activeYear || !title.trim()) return;
    try {
      const saved = await dataService.saveGoal({
        id: editId || undefined,
        couple_id: couple.id,
        year_id: activeYear.id,
        title: title.trim(),
        description: description.trim(),
        category,
        target_date: targetDate || null,
        priority,
        status,
        cover_photo_blob: coverBlob,
      });
      setGoals((prev) =>
        editId ? prev.map((g) => (g.id === saved.id ? saved : g)) : [saved, ...prev],
      );
      setModalOpen(false);
      bumpDataVersion();
      showToast(editId ? 'Hedef güncellendi.' : 'Yeni hedef eklendi!', 'romantic');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Hedef kaydedilemedi.', 'error');
    }
  };

  const handleStartComplete = (goal: YearlyGoal) => {
    if (goal.status === 'completed') return;
    triggerConfetti();
    setCompletingGoal(goal);
    setCompletionDate(getTodayIso());
    setCompletionStory(goal.completion_story || '');
    setCompletionBlob(null);
  };

  const handleConfirmComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !completingGoal) return;
    try {
      const updated = await dataService.completeGoal({
        goalId: completingGoal.id,
        couple_id: couple.id,
        completed_at: completionDate,
        completion_story: completionStory.trim(),
        completion_photo_blob: completionBlob,
      });
      setGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      setCompletingGoal(null);
      bumpDataVersion();
      showToast('Bir hayal daha gerçeğe dönüştü! 🎉', 'romantic');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Tamamlanamadı.', 'error');
    }
  };

  const handleDeleteGoal = (goal: YearlyGoal) => {
    requestConfirm({
      title: 'Hedefi Sil',
      message: `"${goal.title}" hedefi listeden kaldırılacak.`,
      confirmLabel: 'Sil',
      danger: true,
      onConfirm: async () => {
        await dataService.deleteGoal(goal.id);
        setGoals((prev) => prev.filter((g) => g.id !== goal.id));
        bumpDataVersion();
        showToast('Hedef silindi.', 'info');
      },
    });
  };

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header & Progress */}
      <div className="glass-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-blush-500 dark:text-blush-300">
              {activeYear?.year_number || 2027} · Ortak Hayaller
            </p>
            <h1 className="font-display text-4xl font-semibold text-stone-900 dark:text-white">
              {activeYear?.year_number || 2027} Hedeflerimiz
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setShowIdeas((s) => !s)} className="btn-secondary text-xs">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              İlham Al
            </button>
            <button type="button" onClick={() => openNewGoal()} className="btn-primary text-xs">
              <Plus className="h-4 w-4" />
              Yeni Hedef Ekle
            </button>
          </div>
        </div>

        {/* Visual Progress Bar */}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold">
            <span className="text-stone-600 dark:text-stone-300">
              İlerleme: {completedCount} / {goals.length} hedef tamamlandı
            </span>
            <span className="text-blush-500 dark:text-blush-300">%{progress}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-stone-200/70 dark:bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blush-400 via-pink-400 to-lavender-500 transition-all duration-700"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {showIdeas && (
          <div className="mt-5 rounded-2xl bg-amber-50/70 p-4 dark:bg-white/5">
            <p className="mb-2.5 text-xs font-semibold text-stone-600 dark:text-stone-300">
              Tıklayarak kendi listenize ekleyebileceğiniz örnek fikirler:
            </p>
            <div className="flex flex-wrap gap-2">
              {GOAL_IDEAS.map((idea) => (
                <button
                  key={idea.title}
                  type="button"
                  onClick={() => openNewGoal(idea)}
                  className="rounded-xl bg-white/85 px-3 py-1.5 text-xs font-medium text-stone-700 shadow-sm transition hover:bg-blush-100 dark:bg-night-800 dark:text-stone-200"
                >
                  + {idea.title}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {[
            { id: 'all' as const, label: `Tümü (${goals.length})` },
            { id: 'pending' as const, label: `Bekleyenler (${goals.filter((g) => g.status === 'pending').length})` },
            { id: 'in_progress' as const, label: `Devam Edenler (${goals.filter((g) => g.status === 'in_progress').length})` },
            { id: 'completed' as const, label: `Tamamlananlar (${completedCount})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`shrink-0 whitespace-nowrap rounded-2xl px-3.5 py-2 text-xs font-semibold transition ${
                statusFilter === f.id
                  ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                  : 'bg-white/65 text-stone-600 hover:bg-white dark:bg-night-800/70 dark:text-stone-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | GoalCategory)}
          className="rounded-2xl border border-stone-200/80 bg-white/80 px-3.5 py-2 text-xs font-medium text-stone-700 outline-none dark:border-white/10 dark:bg-night-800 dark:text-stone-200"
        >
          <option value="all">Tüm Kategoriler</option>
          {GOAL_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.emoji} {c.label}
            </option>
          ))}
        </select>
      </div>

      {/* Goals Grid */}
      {filtered.length ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((goal) => {
            const cat = GOAL_CATEGORIES.find((c) => c.id === goal.category);
            const prio = PRIORITY_LABELS[goal.priority];
            const isDone = goal.status === 'completed';
            return (
              <div key={goal.id} className="glass-card-hover flex flex-col overflow-hidden">
                {(goal.completion_photo_url || goal.cover_photo_url) && (
                  <img
                    src={goal.completion_photo_url || goal.cover_photo_url}
                    alt={goal.title}
                    className="h-44 w-full object-cover"
                  />
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="pill-badge bg-lavender-100/90 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200">
                        {cat?.emoji} {cat?.label}
                      </span>
                      <span className={`pill-badge ${prio.badge}`}>{prio.label}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(goal)}
                      className="rounded-lg p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/15"
                      aria-label="Hedefi sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <h3
                    className={`mt-3 font-display text-2xl font-semibold ${
                      isDone ? 'text-stone-500 line-through dark:text-stone-400' : 'text-stone-900 dark:text-white'
                    }`}
                  >
                    {goal.title}
                  </h3>
                  {goal.description && (
                    <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                      {goal.description}
                    </p>
                  )}

                  {goal.target_date && !isDone && (
                    <p className="mt-2 inline-flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
                      <Clock className="h-3 w-3" /> Hedef: {formatShortDate(goal.target_date)}
                    </p>
                  )}
                  {getMemberName(goal.created_by) && (
                    <p className="mt-1.5 text-[11px] font-medium text-lavender-500 dark:text-lavender-300">
                      Ekleyen: {getMemberName(goal.created_by)}
                    </p>
                  )}

                  {isDone && (
                    <div className="mt-3 rounded-2xl bg-emerald-50/80 p-3 text-xs text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200">
                      <div className="font-semibold">
                        ✨ Tamamlandı {goal.completed_at ? `• ${formatShortDate(goal.completed_at)}` : ''}
                      </div>
                      {goal.completion_story && <p className="mt-1 leading-relaxed">{goal.completion_story}</p>}
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-stone-200/50 pt-4 dark:border-white/10">
                    <button type="button" onClick={() => openEditGoal(goal)} className="btn-ghost -ml-2 text-xs">
                      Düzenle
                    </button>
                    {isDone ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" /> Gerçekleşti
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleStartComplete(goal)}
                        className="btn-primary text-xs"
                      >
                        <Circle className="h-3.5 w-3.5" />
                        Tamamlandı
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-card p-10 text-center">
          <Sparkles className="mx-auto mb-3 h-8 w-8 text-blush-300" />
          <h3 className="font-display text-2xl font-semibold text-stone-800 dark:text-white">
            Bu filtrede henüz hedef yok
          </h3>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            İlk hayalinizi ekleyip {activeYear?.year_number || 2027} listesini başlatın.
          </p>
        </div>
      )}

      {/* Add/Edit Goal Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-sm"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSaveGoal}
            onClick={(e) => e.stopPropagation()}
            className="glass-card animate-fade-up max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl font-semibold text-stone-900 dark:text-white">
                {editId ? 'Hedefi Düzenle' : 'Yeni Hedef Ekle'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl p-1.5 hover:bg-stone-100 dark:hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">Hedef Başlığı *</label>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Örn. Birlikte Kapadokya'ya gitmek" className="glass-input" />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">Açıklama</label>
              <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Bu hayal neden bizim için özel?" className="glass-input" />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">Kategori</label>
                <select value={category} onChange={(e) => setCategory(e.target.value as GoalCategory)} className="glass-input">
                  {GOAL_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">Öncelik</label>
                <select value={priority} onChange={(e) => setPriority(e.target.value as GoalPriority)} className="glass-input">
                  <option value="low">Düşük</option>
                  <option value="medium">Orta</option>
                  <option value="high">Yüksek</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">Hedef Tarihi (İsteğe bağlı)</label>
                <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="glass-input" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">Durum</label>
                <select value={status} onChange={(e) => setStatus(e.target.value as GoalStatus)} className="glass-input">
                  <option value="pending">Bekliyor</option>
                  <option value="in_progress">Devam Ediyor</option>
                  <option value="completed">Tamamlandı</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">Kapak Fotoğrafı (İsteğe bağlı)</label>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const processed = await processImageFile(file, true, 1400, 0.85);
                    setCoverBlob(processed.blob);
                  }
                }}
                className="text-xs text-stone-600 dark:text-stone-300"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Vazgeç</button>
              <button type="submit" className="btn-primary">{editId ? 'Güncelle' : 'Hedefi Ekle'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Goal Completion Celebration Modal */}
      {completingGoal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-sm"
          onClick={() => setCompletingGoal(null)}
        >
          <form
            onSubmit={handleConfirmComplete}
            onClick={(e) => e.stopPropagation()}
            className="glass-card animate-fade-up w-full max-w-md space-y-4 p-6"
          >
            <div className="text-center">
              <div className="text-4xl">🎉</div>
              <h2 className="mt-2 font-display text-3xl font-semibold text-stone-900 dark:text-white">
                Tebrikler!
              </h2>
              <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
                &ldquo;{completingGoal.title}&rdquo; hedefini tamamladınız.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">Tamamlanma Tarihi</label>
              <input type="date" required value={completionDate} onChange={(e) => setCompletionDate(e.target.value)} className="glass-input" />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">Gerçekleşme Hikâyesi</label>
              <textarea
                rows={3}
                value={completionStory}
                onChange={(e) => setCompletionStory(e.target.value)}
                placeholder="Nasıl geçti, en çok neyi sevdiniz?"
                className="glass-input"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">Anı Fotoğrafı (İsteğe bağlı)</label>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const processed = await processImageFile(file, true, 1600, 0.85);
                    setCompletionBlob(processed.blob);
                  }
                }}
                className="text-xs text-stone-600 dark:text-stone-300"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCompletingGoal(null)} className="btn-secondary">Sonra</button>
              <button type="submit" className="btn-primary">Hikâyeyi Kaydet</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
