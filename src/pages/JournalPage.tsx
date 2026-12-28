import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Heart,
  History,
  Lock,
  Mic,
  Plus,
  Save,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import {
  addDaysIso,
  formatTurkishDate,
  getMonthIndexFromIso,
  getTodayIso,
  getYearFromIso,
  trDative,
  trPossessive,
} from '../lib/dateUtils';
import { processImageFile } from '../lib/imageUtils';
import { triggerFloatingHearts } from '../lib/confetti';
import { ACTIVITY_RATINGS, getActivityRatingMeta, MOODS, QUICK_EMOJIS, ROMANTIC_SAVE_MESSAGES } from '../lib/constants';
import { Lightbox } from '../components/Lightbox';
import type {
  Activity,
  CoupleMember,
  DailyMemory,
  MemoryPhoto,
  MemoryRevision,
  MemoryVisibility,
  VoiceNote,
} from '../types';

type SectionTab = 'note' | 'activity' | 'photos' | 'voice' | 'details' | 'history';

interface DraftFields {
  what_we_did: string;
  how_it_went: string;
  best_moment: string;
  message_to_partner: string;
  special_note: string;
  mood: string;
  song_of_day: string;
  word_of_day: string;
  emoji_of_day: string;
  unforgettable_detail: string;
  has_activity: boolean;
}

const EMPTY_DRAFT: DraftFields = {
  what_we_did: '',
  how_it_went: '',
  best_moment: '',
  message_to_partner: '',
  special_note: '',
  mood: '',
  song_of_day: '',
  word_of_day: '',
  emoji_of_day: '',
  unforgettable_detail: '',
  has_activity: false,
};

function memoryToDraft(found?: DailyMemory | null): DraftFields {
  if (!found) return { ...EMPTY_DRAFT };
  return {
    what_we_did: found.what_we_did,
    how_it_went: found.how_it_went,
    best_moment: found.best_moment,
    message_to_partner: found.message_to_partner,
    special_note: found.special_note,
    mood: found.mood,
    song_of_day: found.song_of_day,
    word_of_day: found.word_of_day,
    emoji_of_day: found.emoji_of_day,
    unforgettable_detail: found.unforgettable_detail,
    has_activity: found.has_activity,
  };
}

function hasAnyContent(d: DraftFields): boolean {
  return Boolean(
    d.what_we_did.trim() ||
      d.how_it_went.trim() ||
      d.best_moment.trim() ||
      d.message_to_partner.trim() ||
      d.special_note.trim() ||
      d.mood ||
      d.song_of_day.trim() ||
      d.word_of_day.trim() ||
      d.emoji_of_day ||
      d.unforgettable_detail.trim(),
  );
}

export const JournalPage: React.FC = () => {
  const {
    mode,
    couple,
    user,
    members,
    years,
    activeYear,
    selectedDate,
    navigate,
    setHasUnsavedChanges,
    showToast,
    requestConfirm,
    bumpDataVersion,
    dataVersion,
  } = useUniverse();

  const [visibility, setVisibility] = useState<MemoryVisibility>('shared');
  const [section, setSection] = useState<SectionTab>('note');
  const [turnDir, setTurnDir] = useState<'next' | 'prev'>('next');
  const [loading, setLoading] = useState(true);

  // Dual partner records & drafts (keyed by member.user_id)
  const partnerList = useMemo<CoupleMember[]>(() => {
    if (members.length >= 2) return members.slice(0, 2);
    if (members.length === 1) {
      return [
        members[0],
        {
          couple_id: couple?.id || 'pending',
          user_id: '__partner_pending__',
          role: 'partner',
          display_name: members[0].display_name === 'Asude' ? 'Taha' : 'Asude',
          avatar_color: '#E593B0',
          joined_at: new Date().toISOString(),
        },
      ];
    }
    return [];
  }, [members, couple?.id]);

  const [sharedRecords, setSharedRecords] = useState<Record<string, DailyMemory | null>>({});
  const [sharedDrafts, setSharedDrafts] = useState<Record<string, DraftFields>>({});
  const [dirtyMap, setDirtyMap] = useState<Record<string, boolean>>({});
  const [savingMap, setSavingMap] = useState<Record<string, boolean>>({});
  const [savedAtMap, setSavedAtMap] = useState<Record<string, string>>({});
  const [pulseMap, setPulseMap] = useState<Record<string, boolean>>({});
  const [activeDetailsMemberId, setActiveDetailsMemberId] = useState<string>('');
  const [mobilePartnerId, setMobilePartnerId] = useState<string>('');
  const [expandedSecondary, setExpandedSecondary] = useState<Record<string, boolean>>({});
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window === 'undefined' ? true : window.innerWidth >= 1024,
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Personal private note state
  const [personalRecord, setPersonalRecord] = useState<DailyMemory | null>(null);
  const [personalDraft, setPersonalDraft] = useState<DraftFields>(EMPTY_DRAFT);
  const [personalDirty, setPersonalDirty] = useState(false);
  const [personalSaving, setPersonalSaving] = useState(false);
  const [personalSavedAt, setPersonalSavedAt] = useState<string | null>(null);

  const [revisions, setRevisions] = useState<Array<MemoryRevision & { ownerLabel: string }>>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [photos, setPhotos] = useState<MemoryPhoto[]>([]);
  const [voiceNotes, setVoiceNotes] = useState<VoiceNote[]>([]);

  // Voice note recorder state
  const [voiceAuthorId, setVoiceAuthorId] = useState<string>('');
  const [voiceTitle, setVoiceTitle] = useState<string>('');
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordSecRef = useRef(0);
  const voiceFileRef = useRef<HTMLInputElement>(null);

  // Photo uploader state
  const [optimizePhotos, setOptimizePhotos] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Activity form state
  const [actFormOpen, setActFormOpen] = useState(false);
  const [actDraft, setActDraft] = useState<{
    id?: string;
    title: string;
    location: string;
    activity_date: string;
    review: string;
    rating: number;
    description: string;
  }>({
    title: '',
    location: '',
    activity_date: selectedDate,
    review: '',
    rating: 9,
    description: '',
  });

  const dateYearNumber = getYearFromIso(selectedDate);
  const matchedYear = years.find((y) => y.year_number === dateYearNumber) || activeYear;

  useEffect(() => {
    if (!activeDetailsMemberId && partnerList.length) {
      setActiveDetailsMemberId(user?.id || partnerList[0].user_id);
    }
    if (!voiceAuthorId && partnerList.length) {
      setVoiceAuthorId(user?.id || partnerList[0].user_id);
    }
    if (!mobilePartnerId && partnerList.length) {
      setMobilePartnerId(user?.id || partnerList[0].user_id);
    }
  }, [partnerList, user?.id, activeDetailsMemberId, voiceAuthorId, mobilePartnerId]);

  const loadDay = useCallback(async () => {
    if (!couple || !matchedYear) return;
    setLoading(true);
    try {
      const [yearMemories, yearActivities, yearPhotos, yearVoiceNotes] = await Promise.all([
        dataService.listMemoriesForYear(couple.id, matchedYear.id),
        dataService.listActivities(couple.id, matchedYear.id),
        dataService.listPhotos(couple.id, matchedYear.id),
        dataService.listVoiceNotes(couple.id, matchedYear.id),
      ]);

      const dayShared = yearMemories.filter(
        (m) => m.memory_date === selectedDate && m.visibility === 'shared',
      );
      const nextRecords: Record<string, DailyMemory | null> = {};
      const nextDrafts: Record<string, DraftFields> = {};
      const revList: Array<MemoryRevision & { ownerLabel: string }> = [];

      for (const p of partnerList) {
        const match = dayShared.find((m) => m.author_id === p.user_id) || null;
        nextRecords[p.user_id] = match;
        nextDrafts[p.user_id] = memoryToDraft(match);
        if (match) {
          const revs = await dataService.getRevisions(match.id);
          revList.push(...revs.map((r) => ({ ...r, ownerLabel: p.display_name })));
        }
      }

      // Personal private note (active user)
      const pMatch =
        yearMemories.find(
          (m) => m.memory_date === selectedDate && m.visibility === 'personal' && m.author_id === user?.id,
        ) || null;
      setPersonalRecord(pMatch);
      setPersonalDraft(memoryToDraft(pMatch));
      setPersonalDirty(false);
      if (pMatch) {
        const pRevs = await dataService.getRevisions(pMatch.id);
        revList.push(...pRevs.map((r) => ({ ...r, ownerLabel: `${user?.display_name || 'Ben'} (Kişisel)` })));
      }

      revList.sort((a, b) => b.edited_at.localeCompare(a.edited_at));
      setRevisions(revList);
      setSharedRecords(nextRecords);
      setSharedDrafts(nextDrafts);
      setDirtyMap({});
      setSavedAtMap({});
      setPersonalSavedAt(null);
      setActivities(yearActivities.filter((a) => a.memory_date === selectedDate));
      setPhotos(yearPhotos.filter((p) => p.memory_date === selectedDate));
      setVoiceNotes(yearVoiceNotes.filter((v) => v.memory_date === selectedDate));
      setHasUnsavedChanges(false);
    } finally {
      setLoading(false);
    }
  }, [couple, matchedYear, selectedDate, partnerList, user?.id, user?.display_name, setHasUnsavedChanges]);

  useEffect(() => {
    loadDay();
  }, [loadDay, dataVersion]);

  const anyDirty = personalDirty || Object.values(dirtyMap).some(Boolean);
  useEffect(() => {
    setHasUnsavedChanges(anyDirty);
  }, [anyDirty, setHasUnsavedChanges]);

  const updatePartnerField = <K extends keyof DraftFields>(
    memberId: string,
    key: K,
    value: DraftFields[K],
  ) => {
    setSharedDrafts((prev) => ({
      ...prev,
      [memberId]: { ...(prev[memberId] || EMPTY_DRAFT), [key]: value },
    }));
    setDirtyMap((prev) => ({ ...prev, [memberId]: true }));
  };

  const persistPartnerMemory = useCallback(
    async (member: CoupleMember, manual = false) => {
      if (!couple || !matchedYear || member.user_id === '__partner_pending__') return;
      const draft = sharedDrafts[member.user_id] || EMPTY_DRAFT;
      const existing = sharedRecords[member.user_id] || null;
      setSavingMap((prev) => ({ ...prev, [member.user_id]: true }));
      try {
        const saved = await dataService.saveMemory({
          id: existing?.id,
          couple_id: couple.id,
          year_id: matchedYear.id,
          memory_date: selectedDate,
          visibility: 'shared',
          author_id: member.user_id,
          author_name: member.display_name,
          ...draft,
        });
        setSharedRecords((prev) => ({ ...prev, [member.user_id]: saved }));
        setDirtyMap((prev) => ({ ...prev, [member.user_id]: false }));
        setSavedAtMap((prev) => ({
          ...prev,
          [member.user_id]: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
        }));
        bumpDataVersion();

        if (manual) {
          setPulseMap((prev) => ({ ...prev, [member.user_id]: true }));
          window.setTimeout(() => setPulseMap((prev) => ({ ...prev, [member.user_id]: false })), 600);
          triggerFloatingHearts();
          const msg = ROMANTIC_SAVE_MESSAGES[Math.floor(Math.random() * ROMANTIC_SAVE_MESSAGES.length)];
          showToast(`${trPossessive(member.display_name)} notu kaydedildi! ${msg}`, 'romantic');
        }
      } catch (err) {
        if (manual) showToast(err instanceof Error ? err.message : 'Kaydedilemedi.', 'error');
      } finally {
        setSavingMap((prev) => ({ ...prev, [member.user_id]: false }));
      }
    },
    [couple, matchedYear, sharedDrafts, sharedRecords, selectedDate, bumpDataVersion, showToast],
  );

  // Debounced auto-save for each dirty partner draft
  useEffect(() => {
    if (loading) return;
    const dirtyMembers = partnerList.filter(
      (m) => dirtyMap[m.user_id] && m.user_id !== '__partner_pending__',
    );
    if (!dirtyMembers.length) return;
    const timer = window.setTimeout(() => {
      dirtyMembers.forEach((m) => persistPartnerMemory(m, false));
    }, 2000);
    return () => clearTimeout(timer);
  }, [dirtyMap, sharedDrafts, loading, partnerList, persistPartnerMemory]);

  const persistPersonalMemory = useCallback(
    async (manual = false) => {
      if (!couple || !matchedYear || !user) return;
      setPersonalSaving(true);
      try {
        const saved = await dataService.saveMemory({
          id: personalRecord?.id,
          couple_id: couple.id,
          year_id: matchedYear.id,
          memory_date: selectedDate,
          visibility: 'personal',
          author_id: user.id,
          author_name: user.display_name,
          ...personalDraft,
        });
        setPersonalRecord(saved);
        setPersonalDirty(false);
        setPersonalSavedAt(
          new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
        );
        bumpDataVersion();
        if (manual) {
          showToast('Kişisel notunuz güvenle kaydedildi.', 'success');
        }
      } catch (err) {
        if (manual) showToast(err instanceof Error ? err.message : 'Kaydedilemedi.', 'error');
      } finally {
        setPersonalSaving(false);
      }
    },
    [couple, matchedYear, user, personalRecord?.id, selectedDate, personalDraft, bumpDataVersion, showToast],
  );

  useEffect(() => {
    if (!personalDirty || loading) return;
    const timer = window.setTimeout(() => {
      persistPersonalMemory(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, [personalDirty, personalDraft, loading, persistPersonalMemory]);

  const handleDeletePartnerMemory = (member: CoupleMember) => {
    const rec = sharedRecords[member.user_id];
    if (!rec) return;
    requestConfirm({
      title: `${trPossessive(member.display_name)} Notu Silinsin mi?`,
      message: `${formatTurkishDate(selectedDate)} tarihindeki ${trDative(member.display_name)} ait not kalıcı olarak silinecek.`,
      confirmLabel: 'Evet, Sil',
      danger: true,
      onConfirm: async () => {
        await dataService.deleteMemory(rec.id);
        setSharedRecords((prev) => ({ ...prev, [member.user_id]: null }));
        setSharedDrafts((prev) => ({ ...prev, [member.user_id]: { ...EMPTY_DRAFT } }));
        setDirtyMap((prev) => ({ ...prev, [member.user_id]: false }));
        bumpDataVersion();
        showToast(`${trPossessive(member.display_name)} notu silindi.`, 'info');
      },
    });
  };

  const changeDate = (nextDate: string, dir: 'next' | 'prev') => {
    const nextYearNum = getYearFromIso(nextDate);
    if (!years.some((y) => y.year_number === nextYearNum)) {
      showToast(`${nextYearNum} yılı henüz başlatılmadı. Geçmiş Yıllar bölümünden ekleyebilirsiniz.`, 'info');
      return;
    }
    setTurnDir(dir);
    navigate('journal', { date: nextDate });
  };

  const openMonthFilmstrip = () => {
    sessionStorage.setItem('olu_filmstrip_month', String(getMonthIndexFromIso(selectedDate)));
    navigate('filmstrip');
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple || !matchedYear || !actDraft.title.trim()) return;
    try {
      const saved = await dataService.saveActivity({
        id: actDraft.id,
        couple_id: couple.id,
        year_id: matchedYear.id,
        memory_date: selectedDate,
        title: actDraft.title.trim(),
        location: actDraft.location.trim(),
        activity_date: actDraft.activity_date || selectedDate,
        review: actDraft.review.trim(),
        rating: actDraft.rating,
        description: actDraft.description.trim(),
      });
      setActivities((prev) =>
        actDraft.id ? prev.map((a) => (a.id === saved.id ? saved : a)) : [saved, ...prev],
      );
      setActFormOpen(false);
      setActDraft({
        title: '',
        location: '',
        activity_date: selectedDate,
        review: '',
        rating: 9,
        description: '',
      });
      bumpDataVersion();
      showToast('Aktivite kaydedildi!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Aktivite kaydedilemedi.', 'error');
    }
  };

  const handleDeleteActivity = (activity: Activity) => {
    requestConfirm({
      title: 'Aktiviteyi Sil',
      message: `"${activity.title}" aktivitesi silinecek. Fotoğraflarınız güvende kalır.`,
      confirmLabel: 'Sil',
      danger: true,
      onConfirm: async () => {
        await dataService.deleteActivity(activity.id);
        setActivities((prev) => prev.filter((a) => a.id !== activity.id));
        bumpDataVersion();
        showToast('Aktivite silindi.', 'info');
      },
    });
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList?.length || !couple || !matchedYear) return;
    setUploading(true);
    try {
      const uploaded: MemoryPhoto[] = [];
      for (const file of Array.from(fileList)) {
        if (!file.type.startsWith('image/')) continue;
        const processed = await processImageFile(file, optimizePhotos);
        const photo = await dataService.uploadPhoto({
          couple_id: couple.id,
          year_id: matchedYear.id,
          memory_date: selectedDate,
          activity_id: activities[0]?.id || null,
          blob: processed.blob,
          extension: processed.extension,
          mimeType: processed.mimeType,
          width: processed.width,
          height: processed.height,
        });
        uploaded.push(photo);
      }
      if (uploaded.length) {
        setPhotos((prev) => [...uploaded, ...prev]);
        bumpDataVersion();
        showToast(`${uploaded.length} fotoğraf albüme eklendi!`, 'romantic');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Fotoğraf yüklenemedi.', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleToggleFavoritePhoto = async (photo: MemoryPhoto) => {
    const updated = await dataService.updatePhoto(photo.id, { is_favorite: !photo.is_favorite });
    setPhotos((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    bumpDataVersion();
  };

  const handleUpdateCaption = async (photo: MemoryPhoto, caption: string) => {
    const updated = await dataService.updatePhoto(photo.id, { caption });
    setPhotos((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    bumpDataVersion();
    showToast('Açıklama güncellendi.', 'success');
  };

  const handleDeletePhoto = async (photo: MemoryPhoto) => {
    await dataService.deletePhoto(photo);
    setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    bumpDataVersion();
    showToast('Fotoğraf silindi.', 'info');
  };

  const bothWrote =
    partnerList.length >= 2 &&
    partnerList.every((p) => hasAnyContent(sharedDrafts[p.user_id] || EMPTY_DRAFT));

  const todayIso = getTodayIso();
  const detailMember = partnerList.find((p) => p.user_id === activeDetailsMemberId) || partnerList[0];
  const detailDraft = detailMember ? sharedDrafts[detailMember.user_id] || EMPTY_DRAFT : EMPTY_DRAFT;

  return (
    <div className="space-y-5">
      {/* Header Date Navigator */}
      <div className="glass-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => changeDate(addDaysIso(selectedDate, -1), 'prev')}
            className="btn-secondary p-2.5"
            aria-label="Önceki gün"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div className="min-w-0 flex-1 text-center sm:flex-none sm:text-left">
            <h1 className="truncate font-display text-2xl font-semibold text-stone-900 dark:text-white sm:text-3xl">
              {formatTurkishDate(selectedDate)}
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center justify-center gap-2 text-xs text-stone-500 dark:text-stone-400 sm:justify-start">
              {partnerList.map((p) => {
                const moodObj = MOODS.find((m) => m.id === (sharedDrafts[p.user_id]?.mood || ''));
                const hasNote = hasAnyContent(sharedDrafts[p.user_id] || EMPTY_DRAFT);
                return (
                  <span key={p.user_id} className="inline-flex items-center gap-1">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: hasNote ? p.avatar_color : '#d6d3d1' }}
                    />
                    <span>{p.display_name}</span>
                    {moodObj && <span>{moodObj.emoji}</span>}
                  </span>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => changeDate(addDaysIso(selectedDate, 1), 'next')}
            className="btn-secondary p-2.5"
            aria-label="Sonraki gün"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && changeDate(e.target.value, e.target.value > selectedDate ? 'next' : 'prev')}
            className="rounded-xl border border-stone-200/80 bg-white/80 px-3 py-2 text-xs font-medium text-stone-700 outline-none focus:border-blush-400 dark:border-white/10 dark:bg-night-900/70 dark:text-stone-200"
          />
          {years.some((y) => y.year_number === getYearFromIso(todayIso)) && selectedDate !== todayIso && (
            <button type="button" onClick={() => changeDate(todayIso, 'next')} className="btn-ghost text-xs">
              Bugüne Dön
            </button>
          )}
          <button
            type="button"
            onClick={openMonthFilmstrip}
            className="btn-secondary text-xs"
            title="Bu ayın karşılıklı notlarını film rulosunda izle"
          >
            <Clapperboard className="h-3.5 w-3.5 text-lavender-500 dark:text-lavender-300" />
            Bu Ayın Film Rulosu
          </button>
        </div>
      </div>

      {/* Shared vs Personal Toggle + Section Tabs */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="inline-flex w-fit shrink-0 rounded-2xl bg-white/60 p-1 shadow-sm backdrop-blur dark:bg-night-800/70">
          <button
            type="button"
            onClick={() => setVisibility('shared')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              visibility === 'shared'
                ? 'bg-gradient-to-r from-blush-300 to-lavender-300 text-stone-900 shadow-sm dark:from-blush-500/40 dark:to-lavender-500/40 dark:text-white'
                : 'text-stone-600 dark:text-stone-300'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Karşılıklı Notlarımız
          </button>
          <button
            type="button"
            onClick={() => setVisibility('personal')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              visibility === 'personal'
                ? 'bg-gradient-to-r from-lavender-300 to-indigo-200 text-stone-900 shadow-sm dark:from-lavender-500/40 dark:to-indigo-500/40 dark:text-white'
                : 'text-stone-600 dark:text-stone-300'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            Kişisel ({user?.display_name})
          </button>
        </div>

        <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 xl:flex-wrap xl:overflow-visible">
          {[
            { id: 'note' as const, label: 'Günlük', icon: Heart },
            { id: 'activity' as const, label: `Aktivite (${activities.length})`, icon: Sparkles },
            { id: 'photos' as const, label: `Fotoğraflar (${photos.length})`, icon: Camera },
            { id: 'voice' as const, label: `Sesli Not (${voiceNotes.length})`, icon: Mic },
            { id: 'details' as const, label: 'Detaylar', icon: Clock },
            ...(revisions.length > 0
              ? [{ id: 'history' as const, label: `Geçmiş (${revisions.length})`, icon: History }]
              : []),
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl px-3.5 py-2 text-xs font-semibold transition ${
                  section === tab.id
                    ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                    : 'bg-white/60 text-stone-600 hover:bg-white dark:bg-night-800/60 dark:text-stone-300 dark:hover:bg-night-700'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <div
        key={`${selectedDate}-${visibility}-${section}`}
        className={`${turnDir === 'next' ? 'animate-page-turn-next' : 'animate-page-turn-prev'}`}
      >
        {loading ? (
          <div className="glass-card py-16 text-center text-sm text-stone-500">Sayfa açılıyor...</div>
        ) : section === 'note' && visibility === 'shared' ? (
          <div className="space-y-4">
            {bothWrote && (
              <div className="animate-fade-up flex items-center justify-center gap-2 rounded-2xl border border-blush-300/80 bg-gradient-to-r from-lavender-100 via-white to-blush-100 px-4 py-2.5 text-xs font-semibold text-stone-800 shadow-sm dark:border-blush-400/35 dark:from-lavender-500/30 dark:via-night-700 dark:to-blush-500/30 dark:text-white">
                <Sparkles className="h-4 w-4 text-blush-500 dark:text-blush-300" />
                {partnerList[0].display_name} &amp; {partnerList[1].display_name} bu günü birlikte yazdı ✨
              </div>
            )}

            {/* Mobile segmented partner switcher (1 calm card at a time on phone) */}
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-white/70 p-1 shadow-sm dark:bg-night-800/70 lg:hidden">
              {partnerList.map((p) => {
                const hasNote = hasAnyContent(sharedDrafts[p.user_id] || EMPTY_DRAFT);
                const selected = mobilePartnerId === p.user_id;
                return (
                  <button
                    key={p.user_id}
                    type="button"
                    onClick={() => setMobilePartnerId(p.user_id)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold transition ${
                      selected
                        ? 'bg-gradient-to-r from-lavender-400 to-blush-400 text-white shadow-sm'
                        : 'text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    <span>{p.display_name}</span>
                    {hasNote && (
                      <span
                        className={`h-2 w-2 rounded-full ${
                          selected ? 'bg-white' : 'bg-emerald-400'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Dual Side-by-Side Named Entry Cards */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {partnerList.map((member, idx) => {
                if (!isDesktop && mobilePartnerId && mobilePartnerId !== member.user_id) {
                  return null;
                }
                const otherPartner = partnerList.find((p) => p.user_id !== member.user_id);
                const draft = sharedDrafts[member.user_id] || EMPTY_DRAFT;
                const rec = sharedRecords[member.user_id] || null;
                const isFirst = idx === 0;
                const isDirty = Boolean(dirtyMap[member.user_id]);
                const isSaving = Boolean(savingMap[member.user_id]);
                const savedAt = savedAtMap[member.user_id];
                const isPulsing = Boolean(pulseMap[member.user_id]);
                const isPending = member.user_id === '__partner_pending__';
                const canEdit = !isPending && (mode === 'local' || user?.id === member.user_id);

                const headerGradient = isFirst
                  ? 'from-lavender-100/90 to-indigo-50/70 dark:from-lavender-500/20 dark:to-indigo-500/10'
                  : 'from-blush-100/90 to-pink-50/70 dark:from-blush-500/20 dark:to-pink-500/10';
                const accentRing = isFirst
                  ? 'border-lavender-200/80 dark:border-lavender-400/25'
                  : 'border-blush-200/80 dark:border-blush-400/25';
                const saveBtnClass = isFirst
                  ? 'inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-lavender-400 to-indigo-400 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 active:scale-[0.97] disabled:opacity-60'
                  : 'btn-primary text-xs';

                return (
                  <div
                    key={member.user_id}
                    className={`glass-card overflow-hidden border ${accentRing}`}
                  >
                    {/* Card Header */}
                    <div className={`flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r px-5 py-4 ${headerGradient}`}>
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-10 w-10 items-center justify-center rounded-2xl font-display text-lg font-bold text-white shadow-sm"
                          style={{ backgroundColor: member.avatar_color || (isFirst ? '#B09AE9' : '#E593B0') }}
                        >
                          {member.display_name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h2 className="font-display text-2xl font-bold leading-none text-stone-900 dark:text-white">
                            {trPossessive(member.display_name)} Notu
                          </h2>
                          <p className="mt-1 text-[11px] font-medium text-stone-500 dark:text-stone-400">
                            {isPending
                              ? 'Partner henüz davet koduyla katılmadı'
                              : isSaving
                                ? 'Kaydediliyor...'
                                : isDirty
                                  ? 'Kaydedilmemiş değişiklik'
                                  : savedAt
                                    ? `✓ Kaydedildi (${savedAt})`
                                    : rec
                                      ? `Kayıtlı • ${new Date(rec.updated_at).toLocaleDateString('tr-TR')}`
                                      : 'Henüz not yazılmadı'}
                          </p>
                        </div>
                      </div>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => persistPartnerMemory(member, true)}
                          disabled={isSaving}
                          className={`${saveBtnClass} ${isPulsing ? 'animate-save-pop' : ''}`}
                        >
                          <Save className="h-3.5 w-3.5" />
                          Kaydet
                        </button>
                      )}
                    </div>

                    {/* Card Body */}
                    <div className="space-y-4 p-5">
                      {!canEdit ? (
                        hasAnyContent(draft) ? (
                          <div className="space-y-3 text-sm leading-relaxed text-stone-700 dark:text-stone-200">
                            {draft.mood && (
                              <span className={`pill-badge ${MOODS.find((m) => m.id === draft.mood)?.color || ''}`}>
                                {MOODS.find((m) => m.id === draft.mood)?.emoji}{' '}
                                {MOODS.find((m) => m.id === draft.mood)?.label}
                              </span>
                            )}
                            {draft.what_we_did && (
                              <div>
                                <div className="text-xs font-semibold text-stone-500">Bugün neler yaptık?</div>
                                <p className="mt-0.5 whitespace-pre-wrap">{draft.what_we_did}</p>
                              </div>
                            )}
                            {draft.how_it_went && (
                              <div>
                                <div className="text-xs font-semibold text-stone-500">Bugün nasıl geçti?</div>
                                <p className="mt-0.5 whitespace-pre-wrap">{draft.how_it_went}</p>
                              </div>
                            )}
                            {draft.best_moment && (
                              <div className="rounded-2xl bg-blush-50/70 p-3 dark:bg-white/5">
                                <div className="text-xs font-semibold text-blush-500">En güzel an</div>
                                <p className="mt-0.5 font-display text-lg italic">{draft.best_moment}</p>
                              </div>
                            )}
                            {draft.message_to_partner && (
                              <div className="rounded-2xl bg-lavender-50/70 p-3 dark:bg-white/5">
                                <div className="text-xs font-semibold text-lavender-500">
                                  {trDative(otherPartner?.display_name || 'Sevgilim')} notum
                                </div>
                                <p className="mt-0.5 whitespace-pre-wrap">{draft.message_to_partner}</p>
                              </div>
                            )}
                            {draft.special_note && (
                              <div>
                                <div className="text-xs font-semibold text-stone-500">Özel küçük not</div>
                                <p className="mt-0.5 whitespace-pre-wrap">{draft.special_note}</p>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="py-10 text-center text-sm text-stone-500 dark:text-stone-400">
                            <Heart className="mx-auto mb-2 h-6 w-6 text-blush-300" />
                            {member.display_name} henüz bu gün için not yazmadı.
                          </div>
                        )
                      ) : (
                        <>
                          {/* Quick Mood Row */}
                          <div>
                            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                              Bugünkü Ruh Hâli
                            </label>
                            <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 lg:flex-wrap lg:overflow-visible">
                              {MOODS.map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() =>
                                    updatePartnerField(member.user_id, 'mood', draft.mood === m.id ? '' : m.id)
                                  }
                                  className={`shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                                    draft.mood === m.id
                                      ? isFirst
                                        ? 'bg-lavender-400 text-white shadow-sm'
                                        : 'bg-blush-400 text-white shadow-sm'
                                      : 'bg-white/80 text-stone-600 hover:bg-white dark:bg-night-900/60 dark:text-stone-300'
                                  }`}
                                  title={m.label}
                                >
                                  {m.emoji} {m.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div>
                            <label className="mb-1 block font-display text-lg font-semibold text-stone-800 dark:text-stone-100">
                              Bugün neler yaptık?
                            </label>
                            <textarea
                              rows={2}
                              value={draft.what_we_did}
                              onChange={(e) => updatePartnerField(member.user_id, 'what_we_did', e.target.value)}
                              placeholder={`${trPossessive(member.display_name)} gözünden bugün neler yaptık?`}
                              className="glass-input resize-y py-2.5"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block font-display text-lg font-semibold text-stone-800 dark:text-stone-100">
                              Bugünün en güzel anı neydi?
                            </label>
                            <textarea
                              rows={2}
                              value={draft.best_moment}
                              onChange={(e) => updatePartnerField(member.user_id, 'best_moment', e.target.value)}
                              placeholder="Yıllar sonra okuyunca gülümsetecek o an..."
                              className="glass-input resize-y py-2.5"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block font-display text-lg font-semibold text-stone-800 dark:text-stone-100">
                              {trDative(otherPartner?.display_name || 'Sevgilim')} söylemek istediğim
                            </label>
                            <textarea
                              rows={2}
                              value={draft.message_to_partner}
                              onChange={(e) => updatePartnerField(member.user_id, 'message_to_partner', e.target.value)}
                              placeholder={`${trDative(otherPartner?.display_name || 'Sevgilim')} küçük bir cümle bırak...`}
                              className="glass-input resize-y py-2.5"
                            />
                          </div>

                          {(() => {
                            const hasExtra = Boolean(draft.how_it_went.trim() || draft.special_note.trim());
                            const isExtraOpen = isDesktop || expandedSecondary[member.user_id] || hasExtra;
                            return (
                              <>
                                {!isDesktop && !hasExtra && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedSecondary((prev) => ({
                                        ...prev,
                                        [member.user_id]: !prev[member.user_id],
                                      }))
                                    }
                                    className="w-full rounded-xl border border-dashed border-stone-200 py-2 text-xs font-medium text-stone-500 transition hover:border-blush-300 hover:text-stone-700 dark:border-white/15 dark:text-stone-400"
                                  >
                                    {isExtraOpen
                                      ? 'Ek alanları gizle'
                                      : '+ Diğer alanları göster (Nasıl geçti? · Küçük not)'}
                                  </button>
                                )}

                                {isExtraOpen && (
                                  <div className="space-y-4">
                                    <div>
                                      <label className="mb-1 block font-display text-lg font-semibold text-stone-800 dark:text-stone-100">
                                        Bugün nasıl geçti?
                                      </label>
                                      <textarea
                                        rows={2}
                                        value={draft.how_it_went}
                                        onChange={(e) =>
                                          updatePartnerField(member.user_id, 'how_it_went', e.target.value)
                                        }
                                        placeholder="Nasıl hissettin, enerjin nasıldı?"
                                        className="glass-input resize-y py-2.5"
                                      />
                                    </div>

                                    <div>
                                      <label className="mb-1 block font-display text-lg font-semibold text-stone-800 dark:text-stone-100">
                                        Bugüne özel küçük not
                                      </label>
                                      <textarea
                                        rows={2}
                                        value={draft.special_note}
                                        onChange={(e) =>
                                          updatePartnerField(member.user_id, 'special_note', e.target.value)
                                        }
                                        placeholder="Unutmak istemediğin bir detay..."
                                        className="glass-input resize-y py-2.5"
                                      />
                                    </div>
                                  </div>
                                )}
                              </>
                            );
                          })()}

                          <div className="flex items-center justify-between gap-2 border-t border-stone-200/60 pt-3 dark:border-white/10">
                            {rec ? (
                              <button
                                type="button"
                                onClick={() => handleDeletePartnerMemory(member)}
                                className="btn-ghost px-2 text-xs text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Sil
                              </button>
                            ) : (
                              <span className="text-[11px] text-stone-400">Otomatik kaydedilir</span>
                            )}
                            <button
                              type="button"
                              onClick={() => persistPartnerMemory(member, true)}
                              disabled={isSaving}
                              className={`${saveBtnClass} ${isPulsing ? 'animate-save-pop' : ''}`}
                            >
                              <Heart className={`h-3.5 w-3.5 ${isPulsing ? 'fill-white' : ''}`} />
                              {isSaving ? 'Kaydediliyor...' : `${trPossessive(member.display_name)} Notunu Kaydet`}
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : section === 'note' && visibility === 'personal' ? (
          <div className="glass-card space-y-5 p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-lavender-50/80 px-4 py-2.5 text-xs text-lavender-500 dark:bg-lavender-500/10 dark:text-lavender-200">
              <span className="inline-flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Bu not yalnızca <strong>{user?.display_name}</strong> hesabına özeldir.
              </span>
              {personalSaving && <span>Kaydediliyor...</span>}
              {!personalSaving && personalSavedAt && (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300">
                  <Check className="h-3 w-3" /> Kaydedildi ({personalSavedAt})
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-5">
              <div>
                <label className="mb-1.5 block font-display text-xl font-semibold text-stone-800 dark:text-stone-100">
                  Sadece kendime notum
                </label>
                <textarea
                  rows={5}
                  value={personalDraft.special_note}
                  onChange={(e) => {
                    setPersonalDraft((p) => ({ ...p, special_note: e.target.value }));
                    setPersonalDirty(true);
                  }}
                  placeholder="İçinden geçenleri özgürce yaz..."
                  className="glass-input resize-y"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => persistPersonalMemory(true)}
                disabled={personalSaving}
                className="btn-primary text-xs"
              >
                <Save className="h-3.5 w-3.5" /> Kişisel Notumu Kaydet
              </button>
            </div>
          </div>
        ) : section === 'activity' ? (
          <div className="glass-card space-y-6 p-5 sm:p-8">
            <div className="flex flex-col gap-3 rounded-2xl bg-blush-50/60 p-4 dark:bg-white/5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
                  Bugün birlikte bir aktivite yaptınız mı?
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Aktivite yapılmadıysa da günlük notlarınız ayrı ayrı kaydedilmeye devam eder.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActDraft({
                    title: '',
                    location: '',
                    activity_date: selectedDate,
                    review: '',
                    rating: 9,
                    description: '',
                  });
                  setActFormOpen((o) => !o);
                }}
                className="btn-primary shrink-0 text-xs"
              >
                <Plus className="h-4 w-4" /> Aktivite Ekle
              </button>
            </div>

            {actFormOpen && (
              <form
                onSubmit={handleSaveActivity}
                className="space-y-4 rounded-2xl border border-blush-200/70 bg-white/70 p-5 dark:border-white/10 dark:bg-night-900/50"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                      Ne yaptınız? *
                    </label>
                    <input
                      required
                      value={actDraft.title}
                      onChange={(e) => setActDraft((p) => ({ ...p, title: e.target.value }))}
                      placeholder="Örn. Sahilde gün batımı kahvesi"
                      className="glass-input"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                      Nereye gittiniz?
                    </label>
                    <input
                      value={actDraft.location}
                      onChange={(e) => setActDraft((p) => ({ ...p, location: e.target.value }))}
                      placeholder="Örn. Moda Sahili"
                      className="glass-input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                      Aktivitenin tarihi
                    </label>
                    <input
                      type="date"
                      value={actDraft.activity_date}
                      onChange={(e) => setActDraft((p) => ({ ...p, activity_date: e.target.value }))}
                      className="glass-input"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                      Bugüne kaç puan verirsiniz?{' '}
                      {(() => {
                        const meta = getActivityRatingMeta(actDraft.rating);
                        return meta ? (
                          <span className="ml-1 font-bold text-blush-500 dark:text-blush-300">
                            {meta.emoji} {meta.score}/10 — {meta.label}
                          </span>
                        ) : null;
                      })()}
                    </label>
                    <div className="grid grid-cols-5 gap-1.5 pt-1 sm:grid-cols-10">
                      {ACTIVITY_RATINGS.map((r) => (
                        <button
                          key={r.score}
                          type="button"
                          onClick={() => setActDraft((p) => ({ ...p, rating: r.score }))}
                          title={`${r.score}/10 — ${r.label}`}
                          className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-center transition ${
                            actDraft.rating === r.score
                              ? 'scale-105 bg-gradient-to-br from-blush-400 to-lavender-500 text-white shadow-md'
                              : 'bg-stone-100/90 text-stone-600 hover:bg-blush-100 dark:bg-night-800 dark:text-stone-300 dark:hover:bg-night-700'
                          }`}
                        >
                          <span className="text-base leading-none">{r.emoji}</span>
                          <span className="mt-1 text-[10px] font-bold leading-none">{r.score}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                    Değerlendirme
                  </label>
                  <input
                    value={actDraft.review}
                    onChange={(e) => setActDraft((p) => ({ ...p, review: e.target.value }))}
                    placeholder="Örn. Çok keyifli ve huzurluydu, tekrar gidelim!"
                    className="glass-input"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                    Açıklama
                  </label>
                  <textarea
                    rows={2}
                    value={actDraft.description}
                    onChange={(e) => setActDraft((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Hatırlamak istediğiniz detaylar..."
                    className="glass-input"
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button type="button" onClick={() => setActFormOpen(false)} className="btn-secondary text-xs">
                    İptal
                  </button>
                  <button type="submit" className="btn-primary text-xs">
                    Aktiviteyi Kaydet
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {activities.length ? (
                activities.map((act) => (
                  <div
                    key={act.id}
                    className="flex flex-col gap-2 rounded-2xl border border-white/70 bg-white/60 p-4 dark:border-white/10 dark:bg-night-900/50 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-xl font-semibold text-stone-900 dark:text-white">
                          {act.title}
                        </h3>
                        {act.rating && (() => {
                          const meta = getActivityRatingMeta(act.rating);
                          return (
                            <span className="pill-badge bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200">
                              {meta ? `${meta.emoji} ${meta.score}/10 · ${meta.label}` : `⭐ ${act.rating}/10`}
                            </span>
                          );
                        })()}
                      </div>
                      {act.location && <p className="text-xs text-stone-500 dark:text-stone-400">📍 {act.location}</p>}
                      {act.review && <p className="text-sm text-stone-700 dark:text-stone-200">{act.review}</p>}
                      {act.description && <p className="text-xs text-stone-500 dark:text-stone-400">{act.description}</p>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setActDraft({
                            id: act.id,
                            title: act.title,
                            location: act.location,
                            activity_date: act.activity_date,
                            review: act.review,
                            rating: act.rating || 8,
                            description: act.description,
                          });
                          setActFormOpen(true);
                        }}
                        className="btn-ghost text-xs"
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteActivity(act)}
                        className="rounded-xl p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                        aria-label="Aktiviteyi sil"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-sm text-stone-500">Bu gün için henüz aktivite eklenmedi.</p>
              )}
            </div>
          </div>
        ) : section === 'photos' ? (
          <div className="glass-card space-y-5 p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
                  Günün Fotoğraf Albümü
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Birden fazla fotoğraf ekleyebilir, tıklayarak büyütebilir ve açıklama yazabilirsiniz.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white/70 px-3 py-1.5 text-xs font-medium text-stone-700 dark:bg-night-900/60 dark:text-stone-300">
                <input
                  type="checkbox"
                  checked={optimizePhotos}
                  onChange={(e) => setOptimizePhotos(e.target.checked)}
                  className="accent-blush-500"
                />
                Boyut optimize et (kapalıysa orijinal kalite)
              </label>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                handleUploadFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-3xl border-2 border-dashed p-8 text-center transition ${
                dragActive
                  ? 'border-blush-400 bg-blush-50/70 dark:bg-blush-500/10'
                  : 'border-blush-200 bg-white/50 hover:border-blush-400 dark:border-white/15 dark:bg-white/5'
              }`}
            >
              <Upload className="mx-auto mb-2 h-8 w-8 text-blush-400" />
              <p className="text-sm font-semibold text-stone-700 dark:text-stone-200">
                {uploading ? 'Fotoğraflar yükleniyor...' : 'Fotoğrafları buraya sürükleyin veya tıklayarak seçin'}
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                JPG, PNG, WebP desteklenir • Birden fazla seçim yapabilirsiniz
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handleUploadFiles(e.target.files)}
              />
            </div>

            {photos.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {photos.map((photo, idx) => (
                  <div
                    key={photo.id}
                    className="group relative overflow-hidden rounded-2xl bg-stone-100 shadow-sm dark:bg-night-900"
                  >
                    <img
                      src={photo.resolved_url}
                      alt={photo.caption || 'Anı fotoğrafı'}
                      onClick={() => setLightboxIndex(idx)}
                      className="h-44 w-full cursor-pointer object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <button
                      type="button"
                      onClick={() => handleToggleFavoritePhoto(photo)}
                      className={`absolute right-2 top-2 rounded-full p-1.5 backdrop-blur transition ${
                        photo.is_favorite
                          ? 'bg-blush-500 text-white'
                          : 'bg-black/35 text-white/90 hover:bg-black/55'
                      }`}
                      aria-label="Favori yap"
                    >
                      <Heart className={`h-3.5 w-3.5 ${photo.is_favorite ? 'fill-current' : ''}`} />
                    </button>
                    {photo.caption && (
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2.5 pb-2 pt-6 text-[11px] text-white">
                        {photo.caption}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : section === 'voice' ? (
          <div className="glass-card space-y-6 p-5 sm:p-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
                  Sesli Anı Kayıtları
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Mikrofonla en fazla 60 saniyelik ses notu kaydedin veya telefonunuzdan bir ses dosyası yükleyin.
                </p>
              </div>
              {partnerList.filter((p) => p.user_id !== '__partner_pending__').length > 1 && mode === 'local' && (
                <div className="inline-flex shrink-0 rounded-xl bg-white/75 p-1 dark:bg-night-900/60">
                  {partnerList
                    .filter((p) => p.user_id !== '__partner_pending__')
                    .map((p) => (
                      <button
                        key={p.user_id}
                        type="button"
                        onClick={() => setVoiceAuthorId(p.user_id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          voiceAuthorId === p.user_id
                            ? 'bg-gradient-to-r from-lavender-400 to-blush-400 text-white'
                            : 'text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        {p.display_name}
                      </button>
                    ))}
                </div>
              )}
            </div>

            <div className="rounded-3xl border border-blush-200/70 bg-gradient-to-br from-lavender-50/70 via-white/70 to-blush-50/70 p-5 dark:border-white/10 dark:from-night-900/70 dark:to-night-800/70">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-center">
                <input
                  value={voiceTitle}
                  onChange={(e) => setVoiceTitle(e.target.value)}
                  placeholder="Küçük başlık (örn. Sahilde rüzgar sesi)"
                  className="glass-input py-2.5"
                  disabled={recording}
                />

                {!recording ? (
                  <button
                    type="button"
                    disabled={uploadingVoice}
                    onClick={async () => {
                      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
                        showToast('Tarayıcınız doğrudan ses kaydını desteklemiyor. Ses dosyası yükleyebilirsiniz.', 'error');
                        return;
                      }
                      try {
                        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                        const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
                        const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
                        recordChunksRef.current = [];
                        recordSecRef.current = 0;
                        setRecordSec(0);
                        recorder.ondataavailable = (ev) => {
                          if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
                        };
                        recorder.onstop = async () => {
                          stream.getTracks().forEach((t) => t.stop());
                          if (recordTimerRef.current) {
                            window.clearInterval(recordTimerRef.current);
                            recordTimerRef.current = null;
                          }
                          const chunks = recordChunksRef.current;
                          if (!chunks.length || !couple || !matchedYear) return;
                          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
                          const ext = (recorder.mimeType || 'audio/webm').includes('mp4') ? 'm4a' : 'webm';
                          const speaker = partnerList.find((p) => p.user_id === voiceAuthorId) || partnerList[0];
                          setUploadingVoice(true);
                          try {
                            const saved = await dataService.uploadVoiceNote({
                              couple_id: couple.id,
                              year_id: matchedYear.id,
                              memory_date: selectedDate,
                              author_id: mode === 'local' ? speaker?.user_id : user?.id,
                              author_name: mode === 'local' ? speaker?.display_name : user?.display_name,
                              blob,
                              extension: ext,
                              mimeType: blob.type || 'audio/webm',
                              duration_sec: recordSecRef.current,
                              title: voiceTitle.trim() || 'Sesli Not',
                            });
                            setVoiceNotes((prev) => [saved, ...prev]);
                            setVoiceTitle('');
                            bumpDataVersion();
                            showToast('Sesli anı kaydedildi! 🎤', 'romantic');
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Ses kaydedilemedi.', 'error');
                          } finally {
                            setUploadingVoice(false);
                          }
                        };
                        mediaRecorderRef.current = recorder;
                        recorder.start();
                        setRecording(true);
                        recordTimerRef.current = window.setInterval(() => {
                          recordSecRef.current += 1;
                          setRecordSec(recordSecRef.current);
                          if (recordSecRef.current >= 60) {
                            recorder.stop();
                            setRecording(false);
                          }
                        }, 1000);
                      } catch {
                        showToast('Mikrofon izni verilmedi. İzin verin veya ses dosyası yükleyin.', 'error');
                      }
                    }}
                    className="btn-primary whitespace-nowrap text-xs"
                  >
                    <Mic className="h-4 w-4" />
                    {uploadingVoice ? 'Kaydediliyor...' : 'Kaydı Başlat'}
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-2 text-xs font-bold tabular-nums text-rose-600 dark:bg-rose-500/20 dark:text-rose-200">
                      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
                      00:{String(recordSec).padStart(2, '0')} / 01:00
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        mediaRecorderRef.current?.stop();
                        setRecording(false);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-rose-500 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-rose-600"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" /> Bitir &amp; Kaydet
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        recordChunksRef.current = [];
                        mediaRecorderRef.current?.stop();
                        setRecording(false);
                      }}
                      className="btn-secondary px-3 py-2.5 text-xs"
                    >
                      İptal
                    </button>
                  </div>
                )}

                {!recording && (
                  <>
                    <button
                      type="button"
                      disabled={uploadingVoice}
                      onClick={() => voiceFileRef.current?.click()}
                      className="btn-secondary whitespace-nowrap text-xs"
                    >
                      <Upload className="h-4 w-4" /> Ses Yükle
                    </button>
                    <input
                      ref={voiceFileRef}
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file || !couple || !matchedYear) return;
                        const speaker = partnerList.find((p) => p.user_id === voiceAuthorId) || partnerList[0];
                        const ext = file.name.split('.').pop()?.toLowerCase() || 'mp3';
                        setUploadingVoice(true);
                        try {
                          const saved = await dataService.uploadVoiceNote({
                            couple_id: couple.id,
                            year_id: matchedYear.id,
                            memory_date: selectedDate,
                            author_id: mode === 'local' ? speaker?.user_id : user?.id,
                            author_name: mode === 'local' ? speaker?.display_name : user?.display_name,
                            blob: file,
                            extension: ext,
                            mimeType: file.type || 'audio/mpeg',
                            duration_sec: 0,
                            title: voiceTitle.trim() || file.name.replace(/\.[^/.]+$/, ''),
                          });
                          setVoiceNotes((prev) => [saved, ...prev]);
                          setVoiceTitle('');
                          bumpDataVersion();
                          showToast('Ses dosyası eklendi!', 'romantic');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Ses dosyası eklenemedi.', 'error');
                        } finally {
                          setUploadingVoice(false);
                          if (voiceFileRef.current) voiceFileRef.current.value = '';
                        }
                      }}
                    />
                  </>
                )}
              </div>
            </div>

            {voiceNotes.length ? (
              <div className="space-y-3">
                {voiceNotes.map((note) => (
                  <div
                    key={note.id}
                    className="flex flex-col gap-3 rounded-2xl border border-white/70 bg-white/70 p-4 dark:border-white/10 dark:bg-night-900/55 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="pill-badge bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200">
                          🎤 {note.author_name}
                        </span>
                        <span className="truncate text-sm font-semibold text-stone-800 dark:text-stone-100">
                          {note.title || 'Sesli Not'}
                        </span>
                        {note.duration_sec > 0 && (
                          <span className="text-[11px] font-medium text-stone-400">
                            0:{String(note.duration_sec).padStart(2, '0')}
                          </span>
                        )}
                      </div>
                      {note.resolved_url && (
                        <audio controls src={note.resolved_url} className="h-9 w-full max-w-md" />
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        requestConfirm({
                          title: 'Sesli Notu Sil',
                          message: `"${note.title || 'Sesli Not'}" kaydı kalıcı olarak silinecek.`,
                          confirmLabel: 'Sil',
                          danger: true,
                          onConfirm: async () => {
                            await dataService.deleteVoiceNote(note);
                            setVoiceNotes((prev) => prev.filter((n) => n.id !== note.id));
                            bumpDataVersion();
                            showToast('Sesli not silindi.', 'info');
                          },
                        })
                      }
                      className="shrink-0 self-end rounded-xl p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15 sm:self-center"
                      aria-label="Sesli notu sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-sm text-stone-500">
                Bu gün için henüz sesli anı eklenmedi. Küçük bir ses notu yıllar sonra çok güzel bir sürpriz olur.
              </p>
            )}
          </div>
        ) : section === 'details' && detailMember ? (
          <div className="glass-card space-y-6 p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
                Günün Küçük Detayları
              </h2>
              <div className="inline-flex rounded-xl bg-white/70 p-1 dark:bg-night-900/60">
                {partnerList.filter((p) => p.user_id !== '__partner_pending__').map((p) => (
                  <button
                    key={p.user_id}
                    type="button"
                    onClick={() => setActiveDetailsMemberId(p.user_id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      detailMember.user_id === p.user_id
                        ? 'bg-gradient-to-r from-lavender-400 to-blush-400 text-white'
                        : 'text-stone-600 dark:text-stone-300'
                    }`}
                  >
                    {p.display_name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-2.5 block font-display text-xl font-semibold text-stone-900 dark:text-white">
                {trPossessive(detailMember.display_name)} ruh hâli
              </label>
              <div className="flex flex-wrap gap-2">
                {MOODS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      updatePartnerField(detailMember.user_id, 'mood', detailDraft.mood === m.id ? '' : m.id)
                    }
                    className={`rounded-2xl px-3.5 py-2 text-xs font-semibold transition ${
                      detailDraft.mood === m.id
                        ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                        : 'bg-white/75 text-stone-700 hover:bg-white dark:bg-night-900/60 dark:text-stone-200'
                    }`}
                  >
                    <span className="mr-1.5">{m.emoji}</span>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                  Bugünün şarkısı 🎵
                </label>
                <input
                  value={detailDraft.song_of_day}
                  onChange={(e) => updatePartnerField(detailMember.user_id, 'song_of_day', e.target.value)}
                  placeholder="Şarkı adı — Sanatçı"
                  className="glass-input"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                  Bugünün kelimesi ✨
                </label>
                <input
                  value={detailDraft.word_of_day}
                  onChange={(e) => updatePartnerField(detailMember.user_id, 'word_of_day', e.target.value)}
                  placeholder="Örn. Huzur, Kahkaha..."
                  className="glass-input"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                Bugünün emojisi
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() =>
                      updatePartnerField(
                        detailMember.user_id,
                        'emoji_of_day',
                        detailDraft.emoji_of_day === em ? '' : em,
                      )
                    }
                    className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl transition ${
                      detailDraft.emoji_of_day === em
                        ? 'scale-110 bg-blush-200 ring-2 ring-blush-400 dark:bg-blush-500/30'
                        : 'bg-white/70 hover:bg-white dark:bg-night-900/60'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                Bugünün unutulmaz detayı
              </label>
              <textarea
                rows={2}
                value={detailDraft.unforgettable_detail}
                onChange={(e) => updatePartnerField(detailMember.user_id, 'unforgettable_detail', e.target.value)}
                placeholder="Küçücük ama hafızamıza kazınan o an..."
                className="glass-input"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => persistPartnerMemory(detailMember, true)}
                className="btn-primary text-xs"
              >
                <Save className="h-3.5 w-3.5" /> {trPossessive(detailMember.display_name)} Detaylarını Kaydet
              </button>
            </div>
          </div>
        ) : (
          <div className="glass-card space-y-4 p-5 sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
              Değişiklik Geçmişi
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Geçmiş anılar düzenlendiğinde orijinal sürümleri otomatik olarak burada saklanır.
            </p>
            <div className="space-y-3">
              {revisions.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-stone-200/70 bg-white/60 p-4 text-sm dark:border-white/10 dark:bg-night-900/50"
                >
                  <div className="mb-2 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                    <span>
                      <strong>{rev.ownerLabel}</strong> • Düzenleyen: {rev.editor_name || 'Bilinmiyor'}
                    </span>
                    <span>{new Date(rev.edited_at).toLocaleString('tr-TR')}</span>
                  </div>
                  {rev.snapshot.what_we_did && (
                    <p className="mb-1 text-stone-700 dark:text-stone-200">
                      <strong>Ne yaptık:</strong> {rev.snapshot.what_we_did}
                    </p>
                  )}
                  {rev.snapshot.best_moment && (
                    <p className="text-stone-700 dark:text-stone-200">
                      <strong>En güzel an:</strong> {rev.snapshot.best_moment}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {lightboxIndex !== null && (
        <Lightbox
          photos={photos}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onToggleFavorite={handleToggleFavoritePhoto}
          onUpdateCaption={handleUpdateCaption}
          onDelete={handleDeletePhoto}
        />
      )}
    </div>
  );
};
