import { getTodayIso } from '../dateUtils';
import { YEAR_SUGGESTION_TITLES } from '../constants';
import type {
  Activity,
  BackupPayload,
  CountdownItem,
  Couple,
  CoupleMember,
  CoupleQuiz,
  CoupleQuizAttempt,
  CoupleQuizQuestion,
  DailyMemory,
  FutureLetter,
  LoveNudge,
  MemoryPhoto,
  MemoryRevision,
  QuestionAnswer,
  SessionState,
  SongItem,
  SpontaneousActivity,
  UserProfile,
  VoiceNote,
  YearlyGoal,
  YearRecord,
} from '../../types';
import type {
  CompleteGoalInput,
  DataService,
  SaveActivityInput,
  SaveGoalInput,
  SaveMemoryInput,
  SendNudgeInput,
  UploadPhotoInput,
  UploadVoiceNoteInput,
} from './DataService';

const DB_NAME = 'our_little_universe_local_v1';
const DB_VERSION = 1;
const STORE_META = 'app_data';
const STORE_BLOBS = 'photo_blobs';
const DATA_KEY = 'universe_state';

interface LocalStore {
  activeUserId: string | null;
  couple: Couple | null;
  members: CoupleMember[];
  years: YearRecord[];
  daily_memories: DailyMemory[];
  memory_revisions: MemoryRevision[];
  activities: Activity[];
  memory_photos: MemoryPhoto[];
  voice_notes: VoiceNote[];
  yearly_goals: YearlyGoal[];
  spontaneous_activities: SpontaneousActivity[];
  question_answers: QuestionAnswer[];
  countdowns: CountdownItem[];
  songs: SongItem[];
  future_letters: Array<Omit<FutureLetter, 'is_unlocked'> & { content: string }>;
  love_nudges?: LoveNudge[];
  couple_quizzes?: CoupleQuiz[];
  couple_quiz_attempts?: CoupleQuizAttempt[];
}

const EMPTY_STORE: LocalStore = {
  activeUserId: null,
  couple: null,
  members: [],
  years: [],
  daily_memories: [],
  memory_revisions: [],
  activities: [],
  memory_photos: [],
  voice_notes: [],
  yearly_goals: [],
  spontaneous_activities: [],
  question_answers: [],
  countdowns: [],
  songs: [],
  future_letters: [],
  love_nudges: [],
  couple_quizzes: [],
  couple_quiz_attempts: [],
};

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function makeInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

let dbPromise: Promise<IDBDatabase> | null = null;
const urlCache = new Map<string, string>();

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META);
      if (!db.objectStoreNames.contains(STORE_BLOBS)) db.createObjectStore(STORE_BLOBS);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function readStore(): Promise<LocalStore> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const req = tx.objectStore(STORE_META).get(DATA_KEY);
    req.onsuccess = () => resolve((req.result as LocalStore | undefined) || { ...EMPTY_STORE });
    req.onerror = () => reject(req.error);
  });
}

async function writeStore(store: LocalStore): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put(store, DATA_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function saveBlob(key: string, blob: Blob): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    tx.objectStore(STORE_BLOBS).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function readBlob(key: string): Promise<Blob | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readonly');
    const req = tx.objectStore(STORE_BLOBS).get(key);
    req.onsuccess = () => resolve((req.result as Blob | undefined) || null);
    req.onerror = () => reject(req.error);
  });
}

async function deleteBlob(key: string): Promise<void> {
  const cached = urlCache.get(key);
  if (cached) {
    URL.revokeObjectURL(cached);
    urlCache.delete(key);
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BLOBS, 'readwrite');
    tx.objectStore(STORE_BLOBS).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function resolveBlobUrl(path: string | null): Promise<string | undefined> {
  if (!path) return undefined;
  if (path.startsWith('data:') || path.startsWith('http')) return path;
  const cached = urlCache.get(path);
  if (cached) return cached;
  const blob = await readBlob(path);
  if (!blob) return undefined;
  const url = URL.createObjectURL(blob);
  urlCache.set(path, url);
  return url;
}

function getActiveMember(store: LocalStore): CoupleMember | null {
  if (!store.members.length) return null;
  return store.members.find((m) => m.user_id === store.activeUserId) || store.members[0];
}

function toUserProfile(member: CoupleMember | null): UserProfile | null {
  if (!member) return null;
  return {
    id: member.user_id,
    display_name: member.display_name,
    avatar_color: member.avatar_color,
  };
}

function buildSession(store: LocalStore): SessionState {
  const active = getActiveMember(store);
  return {
    mode: 'local',
    user: toUserProfile(active),
    couple: store.couple,
    members: store.members,
  };
}

export class LocalDataService implements DataService {
  readonly mode = 'local' as const;

  async getSession(): Promise<SessionState> {
    let store = await readStore();
    const isOldQaSeed =
      store.couple?.name === 'Our Little Universe' &&
      store.members.length === 2 &&
      store.members.some((m) => m.display_name === 'Ece') &&
      store.members.some((m) => m.display_name === 'Kerem');

    if (!store.couple || isOldQaSeed) {
      if (isOldQaSeed) {
        await this.resetLocalData();
      }
      return this.createCouple({
        name: 'Bizim Küçük Evrenimiz',
        relationship_start_date: '2026-01-20T23:22',
        partner1Name: 'Taha',
        partner2Name: 'Asude',
      });
    }
    return buildSession(store);
  }

  async signUp(_email: string, _password: string, displayName: string): Promise<SessionState> {
    return this.createCouple({
      name: 'Bizim Küçük Evrenimiz',
      relationship_start_date: '2026-01-20T23:22',
      partner1Name: displayName || 'Taha',
      partner2Name: 'Asude',
    });
  }

  async signIn(): Promise<SessionState> {
    return this.getSession();
  }

  async signOut(): Promise<void> {
    // In local mode, keep data safely stored — user can switch partner or reset in Settings
  }

  async createCouple(params: {
    name: string;
    relationship_start_date: string;
    partner1Name: string;
    partner2Name?: string;
  }): Promise<SessionState> {
    const now = new Date().toISOString();
    const coupleId = uid();
    const p1Id = uid();
    const p2Id = uid();

    const couple: Couple = {
      id: coupleId,
      name: params.name.trim() || 'Bizim Küçük Evrenimiz',
      relationship_start_date: params.relationship_start_date || '2026-01-20T23:22',
      invite_code: makeInviteCode(),
      created_by: p1Id,
      created_at: now,
    };

    const members: CoupleMember[] = [
      {
        couple_id: coupleId,
        user_id: p1Id,
        role: 'owner',
        display_name: params.partner1Name.trim() || 'Taha',
        avatar_color: '#B09AE9',
        joined_at: now,
      },
      {
        couple_id: coupleId,
        user_id: p2Id,
        role: 'partner',
        display_name: params.partner2Name?.trim() || 'Asude',
        avatar_color: '#E593B0',
        joined_at: now,
      },
    ];

    const firstYear: YearRecord = {
      id: uid(),
      couple_id: coupleId,
      year_number: 2027,
      title: YEAR_SUGGESTION_TITLES[2027],
      is_archived: false,
      closing_message: '',
      created_at: now,
    };

    const store: LocalStore = {
      ...EMPTY_STORE,
      activeUserId: p1Id,
      couple,
      members,
      years: [firstYear],
    };

    await writeStore(store);
    return buildSession(store);
  }

  async joinCoupleByCode(): Promise<SessionState> {
    throw new Error('Davet kodu ile başka cihazdan katılım için Supabase bulut bağlantısı gerekir.');
  }

  async updateCouple(
    coupleId: string,
    patch: Partial<Pick<Couple, 'name' | 'relationship_start_date'>>,
  ): Promise<Couple> {
    const store = await readStore();
    if (!store.couple || store.couple.id !== coupleId) throw new Error('Ortak alan bulunamadı.');
    store.couple = { ...store.couple, ...patch };
    await writeStore(store);
    return store.couple;
  }

  async updateMemberName(_coupleId: string, userId: string, displayName: string): Promise<void> {
    const store = await readStore();
    store.members = store.members.map((m) =>
      m.user_id === userId ? { ...m, display_name: displayName.trim() || m.display_name } : m,
    );
    await writeStore(store);
  }

  async switchLocalPartner(userId: string): Promise<SessionState> {
    const store = await readStore();
    if (store.members.some((m) => m.user_id === userId)) {
      store.activeUserId = userId;
      await writeStore(store);
    }
    return buildSession(store);
  }

  async resetLocalData(): Promise<void> {
    for (const url of urlCache.values()) URL.revokeObjectURL(url);
    urlCache.clear();
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_META, STORE_BLOBS], 'readwrite');
      tx.objectStore(STORE_META).clear();
      tx.objectStore(STORE_BLOBS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async listYears(coupleId: string): Promise<YearRecord[]> {
    const store = await readStore();
    return store.years
      .filter((y) => y.couple_id === coupleId)
      .sort((a, b) => a.year_number - b.year_number);
  }

  async createYear(coupleId: string, yearNumber: number, title: string): Promise<YearRecord> {
    const store = await readStore();
    const existing = store.years.find((y) => y.couple_id === coupleId && y.year_number === yearNumber);
    if (existing) throw new Error(`${yearNumber} yılı zaten mevcut.`);

    const record: YearRecord = {
      id: uid(),
      couple_id: coupleId,
      year_number: yearNumber,
      title: title.trim() || YEAR_SUGGESTION_TITLES[yearNumber] || 'Yeni Bir Yıl, Yeni Anılar',
      is_archived: false,
      closing_message: '',
      created_at: new Date().toISOString(),
    };
    store.years.push(record);
    await writeStore(store);
    return record;
  }

  async updateYear(
    yearId: string,
    patch: Partial<Pick<YearRecord, 'title' | 'closing_message' | 'is_archived'>>,
  ): Promise<YearRecord> {
    const store = await readStore();
    const idx = store.years.findIndex((y) => y.id === yearId);
    if (idx === -1) throw new Error('Yıl bulunamadı.');
    store.years[idx] = { ...store.years[idx], ...patch };
    await writeStore(store);
    return store.years[idx];
  }

  async listMemoriesForCouple(coupleId: string): Promise<DailyMemory[]> {
    const store = await readStore();
    const active = getActiveMember(store);
    return store.daily_memories.filter(
      (m) =>
        m.couple_id === coupleId &&
        (m.visibility === 'shared' || m.author_id === active?.user_id),
    );
  }

  async listMemoriesForYear(coupleId: string, yearId: string): Promise<DailyMemory[]> {
    const all = await this.listMemoriesForCouple(coupleId);
    return all
      .filter((m) => m.year_id === yearId)
      .sort((a, b) => a.memory_date.localeCompare(b.memory_date));
  }

  async saveMemory(input: SaveMemoryInput): Promise<DailyMemory> {
    const store = await readStore();
    const active = getActiveMember(store);
    if (!active) throw new Error('Aktif kullanıcı bulunamadı.');
    const now = new Date().toISOString();
    const effectiveAuthorId = input.author_id || active.user_id;
    const effectiveAuthorName =
      input.author_name ||
      store.members.find((m) => m.user_id === effectiveAuthorId)?.display_name ||
      active.display_name;

    const existingIdx = store.daily_memories.findIndex((m) => {
      if (input.id && m.id === input.id) return true;
      return (
        m.couple_id === input.couple_id &&
        m.memory_date === input.memory_date &&
        m.visibility === input.visibility &&
        m.author_id === effectiveAuthorId
      );
    });

    if (existingIdx !== -1) {
      const old = store.daily_memories[existingIdx];
      const textChanged =
        old.what_we_did !== input.what_we_did ||
        old.how_it_went !== input.how_it_went ||
        old.best_moment !== input.best_moment ||
        old.message_to_partner !== input.message_to_partner ||
        old.special_note !== input.special_note ||
        old.mood !== input.mood ||
        old.song_of_day !== input.song_of_day ||
        old.word_of_day !== input.word_of_day ||
        old.emoji_of_day !== input.emoji_of_day ||
        old.unforgettable_detail !== input.unforgettable_detail;

      if (textChanged) {
        store.memory_revisions.push({
          id: uid(),
          memory_id: old.id,
          couple_id: old.couple_id,
          memory_date: old.memory_date,
          editor_id: old.last_edited_by || old.author_id,
          editor_name: old.last_edited_by_name || old.author_name,
          snapshot: {
            what_we_did: old.what_we_did,
            how_it_went: old.how_it_went,
            best_moment: old.best_moment,
            message_to_partner: old.message_to_partner,
            special_note: old.special_note,
            mood: old.mood,
            song_of_day: old.song_of_day,
            word_of_day: old.word_of_day,
            emoji_of_day: old.emoji_of_day,
            unforgettable_detail: old.unforgettable_detail,
            updated_at: old.updated_at,
          },
          edited_at: now,
        });
      }

      const updated: DailyMemory = {
        ...old,
        ...input,
        id: old.id,
        author_id: old.author_id,
        author_name: effectiveAuthorName,
        last_edited_by: effectiveAuthorId,
        last_edited_by_name: effectiveAuthorName,
        updated_at: now,
      };
      store.daily_memories[existingIdx] = updated;
      await writeStore(store);
      return updated;
    }

    const created: DailyMemory = {
      id: uid(),
      couple_id: input.couple_id,
      year_id: input.year_id,
      memory_date: input.memory_date,
      author_id: effectiveAuthorId,
      author_name: effectiveAuthorName,
      last_edited_by: effectiveAuthorId,
      last_edited_by_name: effectiveAuthorName,
      visibility: input.visibility,
      what_we_did: input.what_we_did,
      how_it_went: input.how_it_went,
      best_moment: input.best_moment,
      message_to_partner: input.message_to_partner,
      special_note: input.special_note,
      mood: input.mood,
      song_of_day: input.song_of_day,
      word_of_day: input.word_of_day,
      emoji_of_day: input.emoji_of_day,
      unforgettable_detail: input.unforgettable_detail,
      has_activity: input.has_activity,
      created_at: now,
      updated_at: now,
    };
    store.daily_memories.push(created);
    await writeStore(store);
    return created;
  }

  async deleteMemory(memoryId: string): Promise<void> {
    const store = await readStore();
    store.daily_memories = store.daily_memories.filter((m) => m.id !== memoryId);
    store.memory_revisions = store.memory_revisions.filter((r) => r.memory_id !== memoryId);
    await writeStore(store);
  }

  async getRevisions(memoryId: string): Promise<MemoryRevision[]> {
    const store = await readStore();
    return store.memory_revisions
      .filter((r) => r.memory_id === memoryId)
      .sort((a, b) => b.edited_at.localeCompare(a.edited_at));
  }

  async listActivities(coupleId: string, yearId?: string): Promise<Activity[]> {
    const store = await readStore();
    return store.activities
      .filter((a) => a.couple_id === coupleId && (!yearId || a.year_id === yearId))
      .sort((a, b) => b.activity_date.localeCompare(a.activity_date));
  }

  async saveActivity(input: SaveActivityInput): Promise<Activity> {
    const store = await readStore();
    const active = getActiveMember(store);
    if (input.id) {
      const idx = store.activities.findIndex((a) => a.id === input.id);
      if (idx !== -1) {
        store.activities[idx] = { ...store.activities[idx], ...input };
        await writeStore(store);
        return store.activities[idx];
      }
    }
    const created: Activity = {
      id: uid(),
      couple_id: input.couple_id,
      year_id: input.year_id,
      memory_date: input.memory_date,
      author_id: active?.user_id || null,
      title: input.title,
      location: input.location,
      activity_date: input.activity_date || input.memory_date,
      review: input.review,
      rating: input.rating,
      description: input.description,
      created_at: new Date().toISOString(),
    };
    store.activities.push(created);
    await writeStore(store);
    return created;
  }

  async deleteActivity(activityId: string): Promise<void> {
    const store = await readStore();
    store.activities = store.activities.filter((a) => a.id !== activityId);
    store.memory_photos = store.memory_photos.map((p) =>
      p.activity_id === activityId ? { ...p, activity_id: null } : p,
    );
    await writeStore(store);
  }

  async listPhotos(coupleId: string, yearId?: string): Promise<MemoryPhoto[]> {
    const store = await readStore();
    const rows = store.memory_photos
      .filter((p) => p.couple_id === coupleId && (!yearId || p.year_id === yearId))
      .sort((a, b) => b.memory_date.localeCompare(a.memory_date) || b.created_at.localeCompare(a.created_at));
    return Promise.all(
      rows.map(async (p) => ({
        ...p,
        resolved_url: await resolveBlobUrl(p.storage_path),
      })),
    );
  }

  async uploadPhoto(input: UploadPhotoInput): Promise<MemoryPhoto> {
    const store = await readStore();
    const active = getActiveMember(store);
    const id = uid();
    const storagePath = `local/${input.couple_id}/${input.memory_date}/${id}.${input.extension}`;
    await saveBlob(storagePath, input.blob);

    const record: MemoryPhoto = {
      id,
      couple_id: input.couple_id,
      year_id: input.year_id,
      memory_date: input.memory_date,
      activity_id: input.activity_id || null,
      uploaded_by: active?.user_id || null,
      storage_path: storagePath,
      caption: input.caption || '',
      is_favorite: false,
      width: input.width ?? null,
      height: input.height ?? null,
      created_at: new Date().toISOString(),
    };
    store.memory_photos.push(record);
    await writeStore(store);
    return { ...record, resolved_url: await resolveBlobUrl(storagePath) };
  }

  async updatePhoto(
    photoId: string,
    patch: Partial<Pick<MemoryPhoto, 'caption' | 'is_favorite' | 'activity_id'>>,
  ): Promise<MemoryPhoto> {
    const store = await readStore();
    const idx = store.memory_photos.findIndex((p) => p.id === photoId);
    if (idx === -1) throw new Error('Fotoğraf bulunamadı.');
    store.memory_photos[idx] = { ...store.memory_photos[idx], ...patch };
    await writeStore(store);
    const updated = store.memory_photos[idx];
    return { ...updated, resolved_url: await resolveBlobUrl(updated.storage_path) };
  }

  async deletePhoto(photo: MemoryPhoto): Promise<void> {
    const store = await readStore();
    store.memory_photos = store.memory_photos.filter((p) => p.id !== photo.id);
    await writeStore(store);
    await deleteBlob(photo.storage_path);
  }

  async resolveUrl(path: string | null): Promise<string | undefined> {
    return resolveBlobUrl(path);
  }

  async listVoiceNotes(coupleId: string, yearId?: string): Promise<VoiceNote[]> {
    const store = await readStore();
    const rows = (store.voice_notes || [])
      .filter((n) => n.couple_id === coupleId && (!yearId || n.year_id === yearId))
      .sort((a, b) => b.memory_date.localeCompare(a.memory_date) || b.created_at.localeCompare(a.created_at));
    return Promise.all(
      rows.map(async (n) => ({
        ...n,
        resolved_url: await resolveBlobUrl(n.storage_path),
      })),
    );
  }

  async uploadVoiceNote(input: UploadVoiceNoteInput): Promise<VoiceNote> {
    const store = await readStore();
    const active = getActiveMember(store);
    const id = uid();
    const storagePath = `local/${input.couple_id}/audio/${input.memory_date}/${id}.${input.extension}`;
    await saveBlob(storagePath, input.blob);

    const record: VoiceNote = {
      id,
      couple_id: input.couple_id,
      year_id: input.year_id,
      memory_date: input.memory_date,
      author_id: input.author_id || active?.user_id || null,
      author_name: input.author_name || active?.display_name || 'Biz',
      storage_path: storagePath,
      duration_sec: Math.max(0, Math.round(input.duration_sec)),
      title: (input.title || '').trim(),
      created_at: new Date().toISOString(),
    };
    if (!store.voice_notes) store.voice_notes = [];
    store.voice_notes.push(record);
    await writeStore(store);
    return { ...record, resolved_url: await resolveBlobUrl(storagePath) };
  }

  async deleteVoiceNote(note: VoiceNote): Promise<void> {
    const store = await readStore();
    store.voice_notes = (store.voice_notes || []).filter((n) => n.id !== note.id);
    await writeStore(store);
    await deleteBlob(note.storage_path);
  }

  async listGoals(coupleId: string, yearId: string): Promise<YearlyGoal[]> {
    const store = await readStore();
    const rows = store.yearly_goals
      .filter((g) => g.couple_id === coupleId && g.year_id === yearId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return Promise.all(
      rows.map(async (g) => ({
        ...g,
        cover_photo_url: await resolveBlobUrl(g.cover_photo_path),
        completion_photo_url: await resolveBlobUrl(g.completion_photo_path),
      })),
    );
  }

  async listAllGoals(coupleId: string): Promise<YearlyGoal[]> {
    const store = await readStore();
    const rows = store.yearly_goals.filter((g) => g.couple_id === coupleId);
    return Promise.all(
      rows.map(async (g) => ({
        ...g,
        cover_photo_url: await resolveBlobUrl(g.cover_photo_path),
        completion_photo_url: await resolveBlobUrl(g.completion_photo_path),
      })),
    );
  }

  async saveGoal(input: SaveGoalInput): Promise<YearlyGoal> {
    const store = await readStore();
    const active = getActiveMember(store);
    let coverPath = input.cover_photo_path ?? null;
    if (input.cover_photo_blob) {
      coverPath = `local/${input.couple_id}/goals/${uid()}.jpg`;
      await saveBlob(coverPath, input.cover_photo_blob);
    }

    if (input.id) {
      const idx = store.yearly_goals.findIndex((g) => g.id === input.id);
      if (idx !== -1) {
        const updated: YearlyGoal = {
          ...store.yearly_goals[idx],
          title: input.title,
          description: input.description,
          category: input.category,
          target_date: input.target_date,
          priority: input.priority,
          status: input.status,
          cover_photo_path: coverPath,
          completed_at: input.completed_at !== undefined ? input.completed_at : store.yearly_goals[idx].completed_at,
          completion_story: input.completion_story !== undefined ? input.completion_story : store.yearly_goals[idx].completion_story,
        };
        store.yearly_goals[idx] = updated;
        await writeStore(store);
        return {
          ...updated,
          cover_photo_url: await resolveBlobUrl(updated.cover_photo_path),
          completion_photo_url: await resolveBlobUrl(updated.completion_photo_path),
        };
      }
    }

    const created: YearlyGoal = {
      id: uid(),
      couple_id: input.couple_id,
      year_id: input.year_id,
      title: input.title,
      description: input.description,
      category: input.category,
      target_date: input.target_date,
      cover_photo_path: coverPath,
      priority: input.priority,
      status: input.status,
      completed_at: input.completed_at || null,
      completion_story: input.completion_story || '',
      completion_photo_path: null,
      created_by: active?.user_id || null,
      created_at: new Date().toISOString(),
    };
    store.yearly_goals.push(created);
    await writeStore(store);
    return { ...created, cover_photo_url: await resolveBlobUrl(coverPath) };
  }

  async completeGoal(input: CompleteGoalInput): Promise<YearlyGoal> {
    const store = await readStore();
    const idx = store.yearly_goals.findIndex((g) => g.id === input.goalId);
    if (idx === -1) throw new Error('Hedef bulunamadı.');

    let completionPath = store.yearly_goals[idx].completion_photo_path;
    if (input.completion_photo_blob) {
      completionPath = `local/${input.couple_id}/goals/${uid()}_done.jpg`;
      await saveBlob(completionPath, input.completion_photo_blob);
    }

    store.yearly_goals[idx] = {
      ...store.yearly_goals[idx],
      status: 'completed',
      completed_at: input.completed_at,
      completion_story: input.completion_story,
      completion_photo_path: completionPath,
    };
    await writeStore(store);
    const updated = store.yearly_goals[idx];
    return {
      ...updated,
      cover_photo_url: await resolveBlobUrl(updated.cover_photo_path),
      completion_photo_url: await resolveBlobUrl(updated.completion_photo_path),
    };
  }

  async deleteGoal(goalId: string): Promise<void> {
    const store = await readStore();
    const goal = store.yearly_goals.find((g) => g.id === goalId);
    store.yearly_goals = store.yearly_goals.filter((g) => g.id !== goalId);
    await writeStore(store);
    if (goal?.cover_photo_path) await deleteBlob(goal.cover_photo_path);
    if (goal?.completion_photo_path) await deleteBlob(goal.completion_photo_path);
  }

  async listSpontaneous(coupleId: string): Promise<SpontaneousActivity[]> {
    const store = await readStore();
    return store.spontaneous_activities
      .filter((s) => s.couple_id === coupleId)
      .sort((a, b) => Number(a.is_done) - Number(b.is_done) || b.created_at.localeCompare(a.created_at));
  }

  async saveSpontaneous(input: {
    id?: string;
    couple_id: string;
    title: string;
    category: string;
    notes: string;
  }): Promise<SpontaneousActivity> {
    const store = await readStore();
    const active = getActiveMember(store);
    if (input.id) {
      const idx = store.spontaneous_activities.findIndex((s) => s.id === input.id);
      if (idx !== -1) {
        store.spontaneous_activities[idx] = { ...store.spontaneous_activities[idx], ...input };
        await writeStore(store);
        return store.spontaneous_activities[idx];
      }
    }
    const created: SpontaneousActivity = {
      id: uid(),
      couple_id: input.couple_id,
      title: input.title,
      category: input.category,
      notes: input.notes,
      is_done: false,
      done_count: 0,
      last_done_at: null,
      created_by: active?.user_id || null,
      created_at: new Date().toISOString(),
    };
    store.spontaneous_activities.push(created);
    await writeStore(store);
    return created;
  }

  async toggleSpontaneous(item: SpontaneousActivity): Promise<SpontaneousActivity> {
    const store = await readStore();
    const idx = store.spontaneous_activities.findIndex((s) => s.id === item.id);
    if (idx === -1) throw new Error('Aktivite bulunamadı.');
    const nextDone = !item.is_done;
    const updated: SpontaneousActivity = {
      ...store.spontaneous_activities[idx],
      is_done: nextDone,
      done_count: nextDone ? item.done_count + 1 : item.done_count,
      last_done_at: nextDone ? new Date().toISOString() : item.last_done_at,
    };
    store.spontaneous_activities[idx] = updated;
    await writeStore(store);
    return updated;
  }

  async deleteSpontaneous(id: string): Promise<void> {
    const store = await readStore();
    store.spontaneous_activities = store.spontaneous_activities.filter((s) => s.id !== id);
    await writeStore(store);
  }

  async listAnswers(coupleId: string): Promise<QuestionAnswer[]> {
    const store = await readStore();
    return store.question_answers
      .filter((a) => a.couple_id === coupleId)
      .sort((a, b) => b.answered_at.localeCompare(a.answered_at));
  }

  async saveAnswer(input: {
    id?: string;
    couple_id: string;
    question_id: string;
    question_text: string;
    answer_text: string;
  }): Promise<QuestionAnswer> {
    const store = await readStore();
    const active = getActiveMember(store);
    if (!active) throw new Error('Aktif kullanıcı bulunamadı.');
    if (input.id) {
      const idx = store.question_answers.findIndex(
        (a) => a.id === input.id && a.author_id === active.user_id,
      );
      if (idx !== -1) {
        store.question_answers[idx] = {
          ...store.question_answers[idx],
          answer_text: input.answer_text,
          answered_at: new Date().toISOString(),
        };
        await writeStore(store);
        return store.question_answers[idx];
      }
    }
    const created: QuestionAnswer = {
      id: uid(),
      couple_id: input.couple_id,
      question_id: input.question_id,
      question_text: input.question_text,
      author_id: active.user_id,
      author_name: active.display_name,
      answer_text: input.answer_text,
      answered_at: new Date().toISOString(),
    };
    store.question_answers.push(created);
    await writeStore(store);
    return created;
  }

  async deleteAnswer(id: string): Promise<void> {
    const store = await readStore();
    store.question_answers = store.question_answers.filter((a) => a.id !== id);
    await writeStore(store);
  }

  async listCountdowns(coupleId: string): Promise<CountdownItem[]> {
    const store = await readStore();
    return store.countdowns
      .filter((c) => c.couple_id === coupleId)
      .sort((a, b) => a.target_date.localeCompare(b.target_date));
  }

  async saveCountdown(
    input: Omit<CountdownItem, 'id' | 'created_by' | 'created_at'> & { id?: string },
  ): Promise<CountdownItem> {
    const store = await readStore();
    const active = getActiveMember(store);
    if (input.id) {
      const idx = store.countdowns.findIndex((c) => c.id === input.id);
      if (idx !== -1) {
        store.countdowns[idx] = { ...store.countdowns[idx], ...input };
        await writeStore(store);
        return store.countdowns[idx];
      }
    }
    const created: CountdownItem = {
      ...input,
      id: uid(),
      created_by: active?.user_id || null,
      created_at: new Date().toISOString(),
    };
    store.countdowns.push(created);
    await writeStore(store);
    return created;
  }

  async deleteCountdown(id: string): Promise<void> {
    const store = await readStore();
    store.countdowns = store.countdowns.filter((c) => c.id !== id);
    await writeStore(store);
  }

  async listSongs(coupleId: string): Promise<SongItem[]> {
    const store = await readStore();
    return store.songs
      .filter((s) => s.couple_id === coupleId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async saveSong(
    input: Omit<SongItem, 'id' | 'added_by' | 'added_by_name' | 'created_at'> & { id?: string },
  ): Promise<SongItem> {
    const store = await readStore();
    const active = getActiveMember(store);
    if (input.id) {
      const idx = store.songs.findIndex((s) => s.id === input.id);
      if (idx !== -1) {
        store.songs[idx] = { ...store.songs[idx], ...input };
        await writeStore(store);
        return store.songs[idx];
      }
    }
    const created: SongItem = {
      ...input,
      id: uid(),
      added_by: active?.user_id || null,
      added_by_name: active?.display_name || 'Biz',
      created_at: new Date().toISOString(),
    };
    store.songs.push(created);
    await writeStore(store);
    return created;
  }

  async deleteSong(id: string): Promise<void> {
    const store = await readStore();
    store.songs = store.songs.filter((s) => s.id !== id);
    await writeStore(store);
  }

  async listFutureLetters(coupleId: string): Promise<FutureLetter[]> {
    const store = await readStore();
    const today = getTodayIso();
    return store.future_letters
      .filter((l) => l.couple_id === coupleId)
      .sort((a, b) => a.unlock_date.localeCompare(b.unlock_date))
      .map((l) => {
        const isUnlocked = l.unlock_date <= today;
        return {
          ...l,
          is_unlocked: isUnlocked,
          content: isUnlocked ? l.content : null,
        };
      });
  }

  async createFutureLetter(input: {
    couple_id: string;
    recipient_name: string;
    title: string;
    content: string;
    unlock_date: string;
  }): Promise<FutureLetter> {
    const store = await readStore();
    const active = getActiveMember(store);
    if (!active) throw new Error('Aktif kullanıcı bulunamadı.');
    const created = {
      id: uid(),
      couple_id: input.couple_id,
      author_id: active.user_id,
      author_name: active.display_name,
      recipient_name: input.recipient_name,
      title: input.title,
      content: input.content,
      unlock_date: input.unlock_date,
      created_at: new Date().toISOString(),
    };
    store.future_letters.push(created);
    await writeStore(store);
    const isUnlocked = created.unlock_date <= getTodayIso();
    return { ...created, is_unlocked: isUnlocked, content: isUnlocked ? created.content : null };
  }

  async deleteFutureLetter(id: string): Promise<void> {
    const store = await readStore();
    store.future_letters = store.future_letters.filter((l) => l.id !== id);
    await writeStore(store);
  }

  async listNudges(coupleId: string, limit = 20): Promise<LoveNudge[]> {
    const store = await readStore();
    return (store.love_nudges || [])
      .filter((n) => n.couple_id === coupleId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  }

  async sendNudge(input: SendNudgeInput): Promise<LoveNudge> {
    const store = await readStore();
    const active = getActiveMember(store);
    if (!active) throw new Error('Aktif kullanıcı bulunamadı.');
    const created: LoveNudge = {
      id: uid(),
      couple_id: input.couple_id,
      sender_id: active.user_id,
      sender_name: active.display_name,
      kind: input.kind,
      emoji: input.emoji,
      label: input.label,
      note: (input.note || '').trim().slice(0, 140),
      created_at: new Date().toISOString(),
    };
    if (!store.love_nudges) store.love_nudges = [];
    store.love_nudges.push(created);
    await writeStore(store);
    return created;
  }

  async deleteNudge(id: string): Promise<void> {
    const store = await readStore();
    store.love_nudges = (store.love_nudges || []).filter((n) => n.id !== id);
    await writeStore(store);
  }

  async listQuizzes(coupleId: string): Promise<CoupleQuiz[]> {
    const store = await readStore();
    return (store.couple_quizzes || [])
      .filter((q) => q.couple_id === coupleId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async createQuiz(input: {
    couple_id: string;
    title: string;
    questions: CoupleQuizQuestion[];
  }): Promise<CoupleQuiz> {
    const store = await readStore();
    const active = getActiveMember(store);
    if (!active) throw new Error('Aktif kullanıcı bulunamadı.');
    const created: CoupleQuiz = {
      id: uid(),
      couple_id: input.couple_id,
      author_id: active.user_id,
      author_name: active.display_name,
      title: input.title.trim(),
      questions: input.questions,
      created_at: new Date().toISOString(),
    };
    if (!store.couple_quizzes) store.couple_quizzes = [];
    store.couple_quizzes.push(created);
    await writeStore(store);
    return created;
  }

  async deleteQuiz(id: string): Promise<void> {
    const store = await readStore();
    store.couple_quizzes = (store.couple_quizzes || []).filter((q) => q.id !== id);
    store.couple_quiz_attempts = (store.couple_quiz_attempts || []).filter((a) => a.quiz_id !== id);
    await writeStore(store);
  }

  async listQuizAttempts(coupleId: string): Promise<CoupleQuizAttempt[]> {
    const store = await readStore();
    return (store.couple_quiz_attempts || [])
      .filter((a) => a.couple_id === coupleId)
      .sort((a, b) => b.completed_at.localeCompare(a.completed_at));
  }

  async saveQuizAttempt(input: {
    couple_id: string;
    quiz_id: string;
    selected_answers: number[];
    score: number;
    total: number;
  }): Promise<CoupleQuizAttempt> {
    const store = await readStore();
    const active = getActiveMember(store);
    if (!active) throw new Error('Aktif kullanıcı bulunamadı.');
    const created: CoupleQuizAttempt = {
      id: uid(),
      couple_id: input.couple_id,
      quiz_id: input.quiz_id,
      player_id: active.user_id,
      player_name: active.display_name,
      selected_answers: input.selected_answers,
      score: input.score,
      total: input.total,
      completed_at: new Date().toISOString(),
    };
    if (!store.couple_quiz_attempts) store.couple_quiz_attempts = [];
    store.couple_quiz_attempts.push(created);
    await writeStore(store);
    return created;
  }

  async exportAllData(coupleId: string): Promise<BackupPayload> {
    const store = await readStore();
    if (!store.couple || store.couple.id !== coupleId) {
      throw new Error('Dışa aktarılacak alan bulunamadı.');
    }
    return {
      version: 1,
      exported_at: new Date().toISOString(),
      couple: store.couple,
      members: store.members,
      years: store.years,
      daily_memories: store.daily_memories,
      memory_revisions: store.memory_revisions,
      activities: store.activities,
      memory_photos: store.memory_photos,
      voice_notes: store.voice_notes || [],
      yearly_goals: store.yearly_goals,
      spontaneous_activities: store.spontaneous_activities,
      question_answers: store.question_answers,
      countdowns: store.countdowns,
      songs: store.songs,
      future_letters: store.future_letters,
      love_nudges: store.love_nudges || [],
      couple_quizzes: store.couple_quizzes || [],
      couple_quiz_attempts: store.couple_quiz_attempts || [],
    };
  }

  async importAllData(payload: BackupPayload): Promise<void> {
    if (!payload || !payload.couple || !Array.isArray(payload.years)) {
      throw new Error('Geçersiz yedek dosyası.');
    }
    const store: LocalStore = {
      activeUserId: payload.members?.[0]?.user_id || null,
      couple: payload.couple,
      members: payload.members || [],
      years: payload.years || [],
      daily_memories: payload.daily_memories || [],
      memory_revisions: payload.memory_revisions || [],
      activities: payload.activities || [],
      memory_photos: payload.memory_photos || [],
      voice_notes: payload.voice_notes || [],
      yearly_goals: payload.yearly_goals || [],
      spontaneous_activities: payload.spontaneous_activities || [],
      question_answers: payload.question_answers || [],
      countdowns: payload.countdowns || [],
      songs: payload.songs || [],
      future_letters: (payload.future_letters || []).map((l) => ({
        ...l,
        content: l.content || '',
      })),
      love_nudges: payload.love_nudges || [],
      couple_quizzes: payload.couple_quizzes || [],
      couple_quiz_attempts: payload.couple_quiz_attempts || [],
    };
    await writeStore(store);
  }
}
