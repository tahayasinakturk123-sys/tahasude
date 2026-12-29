import { supabase } from '../supabase';
import { YEAR_SUGGESTION_TITLES } from '../constants';
import { writeCachedCouplePet, type CouplePetRecord } from '../couplePet';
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

const BUCKET = 'memory-photos';
const BOOT_CACHE_KEY = 'olu_boot_cache_v1';
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();
const readCache = new Map<string, { data: unknown; expiresAt: number }>();
const inflightReads = new Map<string, Promise<unknown>>();
let cachedSession: SessionState | null = null;
let sessionExpiresAt = 0;

interface BootCachePayload {
  userId: string;
  session: SessionState;
  years: YearRecord[];
  cachedAt: number;
}

function readBootCache(userId: string): BootCachePayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(BOOT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BootCachePayload;
    if (parsed?.userId === userId && parsed?.session?.couple && Array.isArray(parsed?.years)) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeBootCache(payload: BootCachePayload) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

function clearBootCache() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(BOOT_CACHE_KEY);
  } catch {
    // ignore
  }
}

function invalidateSessionCache() {
  cachedSession = null;
  sessionExpiresAt = 0;
}

function invalidateCache(prefix?: string) {
  if (!prefix) {
    readCache.clear();
    inflightReads.clear();
    return;
  }
  for (const k of readCache.keys()) {
    if (k.startsWith(prefix)) readCache.delete(k);
  }
  for (const k of inflightReads.keys()) {
    if (k.startsWith(prefix)) inflightReads.delete(k);
  }
}

async function cachedRead<T>(key: string, fetcher: () => Promise<T>, ttlMs = 45_000): Promise<T> {
  const hit = readCache.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.data as T;
  }
  const pending = inflightReads.get(key);
  if (pending) {
    return pending as Promise<T>;
  }
  const promise = fetcher()
    .then((data) => {
      readCache.set(key, { data, expiresAt: Date.now() + ttlMs });
      return data;
    })
    .finally(() => {
      inflightReads.delete(key);
    });
  inflightReads.set(key, promise);
  return promise;
}

const ALLOWED_NAME_EMAIL_MAP: Record<string, string> = {
  taha: 'taha@tahasude.app',
  asude: 'asude@tahasude.app',
};

function resolveAllowedEmail(rawName: string): string {
  const key = rawName.trim().toLocaleLowerCase('tr-TR');
  const email = ALLOWED_NAME_EMAIL_MAP[key];
  if (!email) {
    throw new Error('Yalnızca Taha veya Asude giriş yapabilir.');
  }
  return email;
}

function mustClient() {
  if (!supabase) throw new Error('Supabase yapılandırılmamış.');
  return supabase;
}

async function getSignedPhotoUrl(path: string | null): Promise<string | undefined> {
  if (!path) return undefined;
  if (path.startsWith('http') || path.startsWith('data:')) return path;
  const cached = signedUrlCache.get(path);
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.url;
  const client = mustClient();
  const { data, error } = await client.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) return undefined;
  signedUrlCache.set(path, { url: data.signedUrl, expiresAt: Date.now() + 3600_000 });
  return data.signedUrl;
}

async function getSignedPhotoUrlsBatch(
  paths: Array<string | null | undefined>,
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const missing: string[] = [];
  const seen = new Set<string>();
  const now = Date.now();

  for (const p of paths) {
    if (!p || seen.has(p)) continue;
    seen.add(p);
    if (p.startsWith('http') || p.startsWith('data:')) {
      result.set(p, p);
      continue;
    }
    const cached = signedUrlCache.get(p);
    if (cached && cached.expiresAt > now + 60_000) {
      result.set(p, cached.url);
    } else {
      missing.push(p);
    }
  }

  if (missing.length === 0) return result;
  const client = mustClient();
  const { data, error } = await client.storage.from(BUCKET).createSignedUrls(missing, 3600);
  if (!error && Array.isArray(data)) {
    const expiresAt = now + 3600_000;
    for (const item of data) {
      if (item.path && item.signedUrl) {
        signedUrlCache.set(item.path, { url: item.signedUrl, expiresAt });
        result.set(item.path, item.signedUrl);
      }
    }
  }
  return result;
}

export class SupabaseDataService implements DataService {
  readonly mode = 'supabase' as const;

  private async hydrateFromBootBundle(authUser: { id: string; email?: string }): Promise<SessionState> {
    const client = mustClient();
    const { data: bundle, error: rpcErr } = await client.rpc('get_boot_bundle');

    if (!rpcErr && bundle && typeof bundle === 'object') {
      const b = bundle as {
        profile?: { id?: string; display_name?: string; avatar_color?: string } | null;
        couple?: Couple | null;
        members?: CoupleMember[] | null;
        years?: YearRecord[] | null;
        pet?: CouplePetRecord | null;
      };
      const couple = b.couple || null;
      const members = Array.isArray(b.members) ? b.members : [];
      const years = Array.isArray(b.years) ? b.years : [];

      const state: SessionState = {
        mode: 'supabase',
        user: {
          id: authUser.id,
          email: authUser.email,
          display_name: b.profile?.display_name || authUser.email?.split('@')[0] || 'Kullanıcı',
          avatar_color: b.profile?.avatar_color || '#E593B0',
        },
        couple,
        members,
      };
      cachedSession = state;
      sessionExpiresAt = Date.now() + 60_000;
      if (couple) {
        readCache.set(`years:${couple.id}`, { data: years, expiresAt: Date.now() + 60_000 });
        writeBootCache({ userId: authUser.id, session: state, years, cachedAt: Date.now() });
      }
      if (b.pet?.couple_id) {
        writeCachedCouplePet(b.pet);
      }
      return state;
    }

    // Fallback: parallel direct queries if RPC unavailable
    const [{ data: profile }, { data: membership }] = await Promise.all([
      client.from('profiles').select('id, display_name, avatar_color').eq('id', authUser.id).maybeSingle(),
      client.from('couple_members').select('couple_id').eq('user_id', authUser.id).maybeSingle(),
    ]);

    if (!membership?.couple_id) {
      const state: SessionState = {
        mode: 'supabase',
        user: {
          id: authUser.id,
          email: authUser.email,
          display_name: profile?.display_name || authUser.email?.split('@')[0] || 'Kullanıcı',
          avatar_color: profile?.avatar_color || '#E593B0',
        },
        couple: null,
        members: [],
      };
      cachedSession = state;
      sessionExpiresAt = Date.now() + 60_000;
      return state;
    }

    const [{ data: couple }, { data: members }, { data: years }] = await Promise.all([
      client.from('couples').select('*').eq('id', membership.couple_id).single(),
      client.from('couple_members').select('*').eq('couple_id', membership.couple_id).order('joined_at'),
      client.from('years').select('*').eq('couple_id', membership.couple_id).order('year_number'),
    ]);

    const state: SessionState = {
      mode: 'supabase',
      user: {
        id: authUser.id,
        email: authUser.email,
        display_name: profile?.display_name || authUser.email?.split('@')[0] || 'Kullanıcı',
        avatar_color: profile?.avatar_color || '#E593B0',
      },
      couple: (couple as Couple) || null,
      members: (members as CoupleMember[]) || [],
    };
    const yearList = (years as YearRecord[]) || [];
    cachedSession = state;
    sessionExpiresAt = Date.now() + 60_000;
    if (state.couple) {
      readCache.set(`years:${state.couple.id}`, { data: yearList, expiresAt: Date.now() + 60_000 });
      writeBootCache({ userId: authUser.id, session: state, years: yearList, cachedAt: Date.now() });
    }
    return state;
  }

  async getSession(): Promise<SessionState> {
    if (cachedSession && sessionExpiresAt > Date.now()) {
      return cachedSession;
    }
    const client = mustClient();
    // Instant in-memory check (0ms network cost on cold load with persistSession: false)
    const { data: sessData } = await client.auth.getSession();
    const user = sessData.session?.user;
    if (!user) {
      invalidateSessionCache();
      return { mode: 'supabase', user: null, couple: null, members: [] };
    }
    return this.hydrateFromBootBundle(user);
  }

  async signUp(): Promise<SessionState> {
    throw new Error('Yeni kayıt kapalıdır.');
  }

  async signIn(nameInput: string, password: string): Promise<SessionState> {
    invalidateSessionCache();
    invalidateCache();
    const client = mustClient();
    const email = resolveAllowedEmail(nameInput);
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      if (error && /invalid login credentials/i.test(error.message)) {
        throw new Error('İsim veya şifre hatalı.');
      }
      throw error || new Error('İsim veya şifre hatalı.');
    }

    // Fast path for repeat devices: enter HomePage immediately (0ms after auth) and refresh silently
    const cached = readBootCache(data.user.id);
    if (cached?.session?.couple) {
      cachedSession = cached.session;
      sessionExpiresAt = Date.now() + 60_000;
      readCache.set(`years:${cached.session.couple.id}`, {
        data: cached.years,
        expiresAt: Date.now() + 60_000,
      });
      void this.hydrateFromBootBundle(data.user).catch(() => {});
      return cached.session;
    }

    // Cold path: single Postgres RPC instead of 4 sequential round trips
    return this.hydrateFromBootBundle(data.user);
  }

  async signOut(): Promise<void> {
    signedUrlCache.clear();
    clearBootCache();
    invalidateSessionCache();
    invalidateCache();
    await mustClient().auth.signOut();
  }

  async createCouple(params: {
    name: string;
    relationship_start_date: string;
    partner1Name: string;
  }): Promise<SessionState> {
    invalidateSessionCache();
    const client = mustClient();
    const { error } = await client.rpc('create_couple_space', {
      p_name: params.name,
      p_start_date: params.relationship_start_date,
      p_display_name: params.partner1Name,
    });
    if (error) throw error;
    return this.getSession();
  }

  async joinCoupleByCode(inviteCode: string, displayName: string): Promise<SessionState> {
    invalidateSessionCache();
    const client = mustClient();
    const { error } = await client.rpc('join_couple_by_code', {
      p_invite_code: inviteCode,
      p_display_name: displayName,
    });
    if (error) throw error;
    return this.getSession();
  }

  async updateCouple(
    coupleId: string,
    patch: Partial<Pick<Couple, 'name' | 'relationship_start_date'>>,
  ): Promise<Couple> {
    const { data, error } = await mustClient()
      .from('couples')
      .update(patch)
      .eq('id', coupleId)
      .select('*')
      .single();
    if (error) throw error;
    invalidateSessionCache();
    return data as Couple;
  }

  async updateMemberName(_coupleId: string, userId: string, displayName: string): Promise<void> {
    const client = mustClient();
    await client.from('profiles').update({ display_name: displayName }).eq('id', userId);
    await client.from('couple_members').update({ display_name: displayName }).eq('user_id', userId);
    invalidateSessionCache();
  }

  async listYears(coupleId: string): Promise<YearRecord[]> {
    return cachedRead(`years:${coupleId}`, async () => {
      const { data, error } = await mustClient()
        .from('years')
        .select('*')
        .eq('couple_id', coupleId)
        .order('year_number', { ascending: true });
      if (error) throw error;
      return (data as YearRecord[]) || [];
    });
  }

  async createYear(coupleId: string, yearNumber: number, title: string): Promise<YearRecord> {
    const { data, error } = await mustClient()
      .from('years')
      .insert({
        couple_id: coupleId,
        year_number: yearNumber,
        title: title.trim() || YEAR_SUGGESTION_TITLES[yearNumber] || 'Yeni Bir Yıl, Yeni Anılar',
        is_archived: false,
      })
      .select('*')
      .single();
    if (error) throw error;
    invalidateCache('years:');
    return data as YearRecord;
  }

  async updateYear(
    yearId: string,
    patch: Partial<Pick<YearRecord, 'title' | 'closing_message' | 'is_archived'>>,
  ): Promise<YearRecord> {
    const { data, error } = await mustClient()
      .from('years')
      .update(patch)
      .eq('id', yearId)
      .select('*')
      .single();
    if (error) throw error;
    invalidateCache('years:');
    return data as YearRecord;
  }

  async listMemoriesForCouple(coupleId: string): Promise<DailyMemory[]> {
    return cachedRead(`memories:${coupleId}:all`, async () => {
      const { data, error } = await mustClient()
        .from('daily_memories')
        .select('*')
        .eq('couple_id', coupleId)
        .order('memory_date', { ascending: true });
      if (error) throw error;
      return (data as DailyMemory[]) || [];
    });
  }

  async listMemoriesForYear(coupleId: string, yearId: string): Promise<DailyMemory[]> {
    return cachedRead(`memories:${coupleId}:${yearId}`, async () => {
      const { data, error } = await mustClient()
        .from('daily_memories')
        .select('*')
        .eq('couple_id', coupleId)
        .eq('year_id', yearId)
        .order('memory_date', { ascending: true });
      if (error) throw error;
      return (data as DailyMemory[]) || [];
    });
  }

  async saveMemory(input: SaveMemoryInput): Promise<DailyMemory> {
    const client = mustClient();
    const session = await this.getSession();
    const user = session.user;
    if (!user) throw new Error('Oturum bulunamadı.');

    if (input.id) {
      const { id, author_id: _aid, author_name: _aname, ...rest } = input;
      const { data, error } = await client
        .from('daily_memories')
        .update({
          ...rest,
          last_edited_by: user.id,
          last_edited_by_name: user.display_name,
        })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw error;
      invalidateCache('memories:');
      return data as DailyMemory;
    }

    const { data, error } = await client
      .from('daily_memories')
      .insert({
        couple_id: input.couple_id,
        year_id: input.year_id,
        memory_date: input.memory_date,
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
        author_id: user.id,
        author_name: user.display_name,
        last_edited_by: user.id,
        last_edited_by_name: user.display_name,
      })
      .select('*')
      .single();
    if (error) throw error;
    invalidateCache('memories:');
    return data as DailyMemory;
  }

  async deleteMemory(memoryId: string): Promise<void> {
    const { error } = await mustClient().from('daily_memories').delete().eq('id', memoryId);
    if (error) throw error;
    invalidateCache('memories:');
  }

  async getRevisions(memoryId: string): Promise<MemoryRevision[]> {
    const { data, error } = await mustClient()
      .from('memory_revisions')
      .select('*')
      .eq('memory_id', memoryId)
      .order('edited_at', { ascending: false });
    if (error) throw error;
    return (data as MemoryRevision[]) || [];
  }

  async listActivities(coupleId: string, yearId?: string): Promise<Activity[]> {
    return cachedRead(`activities:${coupleId}:${yearId || 'all'}`, async () => {
      let query = mustClient().from('activities').select('*').eq('couple_id', coupleId);
      if (yearId) query = query.eq('year_id', yearId);
      const { data, error } = await query.order('activity_date', { ascending: false });
      if (error) throw error;
      return (data as Activity[]) || [];
    });
  }

  async saveActivity(input: SaveActivityInput): Promise<Activity> {
    const client = mustClient();
    const { data: authData } = await client.auth.getUser();
    if (input.id) {
      const { id, ...rest } = input;
      const { data, error } = await client
        .from('activities')
        .update(rest)
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw error;
      invalidateCache('activities:');
      return data as Activity;
    }
    const { data, error } = await client
      .from('activities')
      .insert({ ...input, author_id: authData.user?.id || null })
      .select('*')
      .single();
    if (error) throw error;
    invalidateCache('activities:');
    return data as Activity;
  }

  async deleteActivity(activityId: string): Promise<void> {
    const { error } = await mustClient().from('activities').delete().eq('id', activityId);
    if (error) throw error;
    invalidateCache('activities:');
  }

  async listPhotos(coupleId: string, yearId?: string): Promise<MemoryPhoto[]> {
    return cachedRead(`photos:${coupleId}:${yearId || 'all'}`, async () => {
      let query = mustClient().from('memory_photos').select('*').eq('couple_id', coupleId);
      if (yearId) query = query.eq('year_id', yearId);
      const { data, error } = await query
        .order('memory_date', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      const rows = (data as MemoryPhoto[]) || [];
      const urls = await getSignedPhotoUrlsBatch(rows.map((p) => p.storage_path));
      return rows.map((p) => ({
        ...p,
        resolved_url: urls.get(p.storage_path),
      }));
    });
  }

  async uploadPhoto(input: UploadPhotoInput): Promise<MemoryPhoto> {
    const client = mustClient();
    const { data: authData } = await client.auth.getUser();
    const path = `${input.couple_id}/${input.memory_date}/${crypto.randomUUID()}.${input.extension}`;
    const { error: uploadError } = await client.storage
      .from(BUCKET)
      .upload(path, input.blob, { contentType: input.mimeType, upsert: false });
    if (uploadError) throw uploadError;

    const { data, error } = await client
      .from('memory_photos')
      .insert({
        couple_id: input.couple_id,
        year_id: input.year_id,
        memory_date: input.memory_date,
        activity_id: input.activity_id || null,
        uploaded_by: authData.user?.id || null,
        storage_path: path,
        caption: input.caption || '',
        is_favorite: false,
        width: input.width ?? null,
        height: input.height ?? null,
      })
      .select('*')
      .single();
    if (error) throw error;
    invalidateCache('photos:');
    const row = data as MemoryPhoto;
    return { ...row, resolved_url: await getSignedPhotoUrl(row.storage_path) };
  }

  async updatePhoto(
    photoId: string,
    patch: Partial<Pick<MemoryPhoto, 'caption' | 'is_favorite' | 'activity_id'>>,
  ): Promise<MemoryPhoto> {
    const { data, error } = await mustClient()
      .from('memory_photos')
      .update(patch)
      .eq('id', photoId)
      .select('*')
      .single();
    if (error) throw error;
    invalidateCache('photos:');
    const row = data as MemoryPhoto;
    return { ...row, resolved_url: await getSignedPhotoUrl(row.storage_path) };
  }

  async deletePhoto(photo: MemoryPhoto): Promise<void> {
    const client = mustClient();
    await client.storage.from(BUCKET).remove([photo.storage_path]);
    signedUrlCache.delete(photo.storage_path);
    const { error } = await client.from('memory_photos').delete().eq('id', photo.id);
    if (error) throw error;
    invalidateCache('photos:');
  }

  async resolveUrl(path: string | null): Promise<string | undefined> {
    return getSignedPhotoUrl(path);
  }

  async listVoiceNotes(coupleId: string, yearId?: string): Promise<VoiceNote[]> {
    return cachedRead(`voice:${coupleId}:${yearId || 'all'}`, async () => {
      let query = mustClient().from('voice_notes').select('*').eq('couple_id', coupleId);
      if (yearId) query = query.eq('year_id', yearId);
      const { data, error } = await query
        .order('memory_date', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      const rows = (data as VoiceNote[]) || [];
      const urls = await getSignedPhotoUrlsBatch(rows.map((n) => n.storage_path));
      return rows.map((n) => ({
        ...n,
        resolved_url: urls.get(n.storage_path),
      }));
    });
  }

  async uploadVoiceNote(input: UploadVoiceNoteInput): Promise<VoiceNote> {
    const client = mustClient();
    const session = await this.getSession();
    const path = `${input.couple_id}/audio/${input.memory_date}/${crypto.randomUUID()}.${input.extension}`;
    const { error: uploadError } = await client.storage
      .from(BUCKET)
      .upload(path, input.blob, { contentType: input.mimeType, upsert: false });
    if (uploadError) throw uploadError;

    const { data, error } = await client
      .from('voice_notes')
      .insert({
        couple_id: input.couple_id,
        year_id: input.year_id,
        memory_date: input.memory_date,
        author_id: input.author_id || session.user?.id || null,
        author_name: input.author_name || session.user?.display_name || 'Biz',
        storage_path: path,
        duration_sec: Math.max(0, Math.round(input.duration_sec)),
        title: (input.title || '').trim(),
      })
      .select('*')
      .single();
    if (error) throw error;
    invalidateCache('voice:');
    const row = data as VoiceNote;
    return { ...row, resolved_url: await getSignedPhotoUrl(row.storage_path) };
  }

  async deleteVoiceNote(note: VoiceNote): Promise<void> {
    const client = mustClient();
    await client.storage.from(BUCKET).remove([note.storage_path]);
    signedUrlCache.delete(note.storage_path);
    const { error } = await client.from('voice_notes').delete().eq('id', note.id);
    if (error) throw error;
    invalidateCache('voice:');
  }

  async listGoals(coupleId: string, yearId: string): Promise<YearlyGoal[]> {
    return cachedRead(`goals:${coupleId}:${yearId}`, async () => {
      const { data, error } = await mustClient()
        .from('yearly_goals')
        .select('*')
        .eq('couple_id', coupleId)
        .eq('year_id', yearId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      const rows = (data as YearlyGoal[]) || [];
      const urls = await getSignedPhotoUrlsBatch(
        rows.flatMap((g) => [g.cover_photo_path, g.completion_photo_path]),
      );
      return rows.map((g) => ({
        ...g,
        cover_photo_url: g.cover_photo_path ? urls.get(g.cover_photo_path) : undefined,
        completion_photo_url: g.completion_photo_path ? urls.get(g.completion_photo_path) : undefined,
      }));
    });
  }

  async listAllGoals(coupleId: string): Promise<YearlyGoal[]> {
    return cachedRead(`goals:${coupleId}:all`, async () => {
      const { data, error } = await mustClient()
        .from('yearly_goals')
        .select('*')
        .eq('couple_id', coupleId);
      if (error) throw error;
      const rows = (data as YearlyGoal[]) || [];
      const urls = await getSignedPhotoUrlsBatch(
        rows.flatMap((g) => [g.cover_photo_path, g.completion_photo_path]),
      );
      return rows.map((g) => ({
        ...g,
        cover_photo_url: g.cover_photo_path ? urls.get(g.cover_photo_path) : undefined,
        completion_photo_url: g.completion_photo_path ? urls.get(g.completion_photo_path) : undefined,
      }));
    });
  }

  async saveGoal(input: SaveGoalInput): Promise<YearlyGoal> {
    const client = mustClient();
    const { data: authData } = await client.auth.getUser();
    let coverPath = input.cover_photo_path ?? null;
    if (input.cover_photo_blob) {
      coverPath = `${input.couple_id}/goals/${crypto.randomUUID()}.jpg`;
      const { error: upErr } = await client.storage
        .from(BUCKET)
        .upload(coverPath, input.cover_photo_blob, { contentType: 'image/jpeg' });
      if (upErr) throw upErr;
    }

    const payload = {
      couple_id: input.couple_id,
      year_id: input.year_id,
      title: input.title,
      description: input.description,
      category: input.category,
      target_date: input.target_date,
      priority: input.priority,
      status: input.status,
      cover_photo_path: coverPath,
      ...(input.completed_at !== undefined ? { completed_at: input.completed_at } : {}),
      ...(input.completion_story !== undefined ? { completion_story: input.completion_story } : {}),
    };

    const query = input.id
      ? client.from('yearly_goals').update(payload).eq('id', input.id)
      : client.from('yearly_goals').insert({ ...payload, created_by: authData.user?.id || null });

    const { data, error } = await query.select('*').single();
    if (error) throw error;
    invalidateCache('goals:');
    const row = data as YearlyGoal;
    return {
      ...row,
      cover_photo_url: await getSignedPhotoUrl(row.cover_photo_path),
      completion_photo_url: await getSignedPhotoUrl(row.completion_photo_path),
    };
  }

  async completeGoal(input: CompleteGoalInput): Promise<YearlyGoal> {
    const client = mustClient();
    let completionPath: string | undefined;
    if (input.completion_photo_blob) {
      completionPath = `${input.couple_id}/goals/${crypto.randomUUID()}_done.jpg`;
      const { error: upErr } = await client.storage
        .from(BUCKET)
        .upload(completionPath, input.completion_photo_blob, { contentType: 'image/jpeg' });
      if (upErr) throw upErr;
    }
    const { data, error } = await client
      .from('yearly_goals')
      .update({
        status: 'completed',
        completed_at: input.completed_at,
        completion_story: input.completion_story,
        ...(completionPath ? { completion_photo_path: completionPath } : {}),
      })
      .eq('id', input.goalId)
      .select('*')
      .single();
    if (error) throw error;
    invalidateCache('goals:');
    const row = data as YearlyGoal;
    return {
      ...row,
      cover_photo_url: await getSignedPhotoUrl(row.cover_photo_path),
      completion_photo_url: await getSignedPhotoUrl(row.completion_photo_path),
    };
  }

  async deleteGoal(goalId: string): Promise<void> {
    const { error } = await mustClient().from('yearly_goals').delete().eq('id', goalId);
    if (error) throw error;
    invalidateCache('goals:');
  }

  async listSpontaneous(coupleId: string): Promise<SpontaneousActivity[]> {
    return cachedRead(`spontaneous:${coupleId}`, async () => {
      const { data, error } = await mustClient()
        .from('spontaneous_activities')
        .select('*')
        .eq('couple_id', coupleId)
        .order('is_done', { ascending: true })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as SpontaneousActivity[]) || [];
    });
  }

  async saveSpontaneous(input: {
    id?: string;
    couple_id: string;
    title: string;
    category: string;
    notes: string;
  }): Promise<SpontaneousActivity> {
    const client = mustClient();
    const { data: authData } = await client.auth.getUser();
    const query = input.id
      ? client.from('spontaneous_activities').update(input).eq('id', input.id)
      : client.from('spontaneous_activities').insert({ ...input, created_by: authData.user?.id || null });
    const { data, error } = await query.select('*').single();
    if (error) throw error;
    invalidateCache('spontaneous:');
    return data as SpontaneousActivity;
  }

  async toggleSpontaneous(item: SpontaneousActivity): Promise<SpontaneousActivity> {
    const nextDone = !item.is_done;
    const { data, error } = await mustClient()
      .from('spontaneous_activities')
      .update({
        is_done: nextDone,
        done_count: nextDone ? item.done_count + 1 : item.done_count,
        last_done_at: nextDone ? new Date().toISOString() : item.last_done_at,
      })
      .eq('id', item.id)
      .select('*')
      .single();
    if (error) throw error;
    invalidateCache('spontaneous:');
    return data as SpontaneousActivity;
  }

  async deleteSpontaneous(id: string): Promise<void> {
    const { error } = await mustClient().from('spontaneous_activities').delete().eq('id', id);
    if (error) throw error;
    invalidateCache('spontaneous:');
  }

  async listAnswers(coupleId: string): Promise<QuestionAnswer[]> {
    return cachedRead(`answers:${coupleId}`, async () => {
      const { data, error } = await mustClient()
        .from('question_answers')
        .select('*')
        .eq('couple_id', coupleId)
        .order('answered_at', { ascending: false });
      if (error) throw error;
      return (data as QuestionAnswer[]) || [];
    });
  }

  async saveAnswer(input: {
    id?: string;
    couple_id: string;
    question_id: string;
    question_text: string;
    answer_text: string;
  }): Promise<QuestionAnswer> {
    const session = await this.getSession();
    if (!session.user) throw new Error('Oturum bulunamadı.');
    if (input.id) {
      const { data, error } = await mustClient()
        .from('question_answers')
        .update({
          answer_text: input.answer_text,
          answered_at: new Date().toISOString(),
        })
        .eq('id', input.id)
        .eq('author_id', session.user.id)
        .select('*')
        .single();
      if (error) throw error;
      invalidateCache('answers:');
      return data as QuestionAnswer;
    }
    const { data, error } = await mustClient()
      .from('question_answers')
      .insert({
        couple_id: input.couple_id,
        question_id: input.question_id,
        question_text: input.question_text,
        answer_text: input.answer_text,
        author_id: session.user.id,
        author_name: session.user.display_name,
      })
      .select('*')
      .single();
    if (error) throw error;
    invalidateCache('answers:');
    return data as QuestionAnswer;
  }

  async deleteAnswer(id: string): Promise<void> {
    const { error } = await mustClient().from('question_answers').delete().eq('id', id);
    if (error) throw error;
    invalidateCache('answers:');
  }

  async listCountdowns(coupleId: string): Promise<CountdownItem[]> {
    return cachedRead(`countdowns:${coupleId}`, async () => {
      const { data, error } = await mustClient()
        .from('countdowns')
        .select('*')
        .eq('couple_id', coupleId)
        .order('target_date', { ascending: true });
      if (error) throw error;
      return (data as CountdownItem[]) || [];
    });
  }

  async saveCountdown(
    input: Omit<CountdownItem, 'id' | 'created_by' | 'created_at'> & { id?: string },
  ): Promise<CountdownItem> {
    const client = mustClient();
    const { data: authData } = await client.auth.getUser();
    const query = input.id
      ? client.from('countdowns').update(input).eq('id', input.id)
      : client.from('countdowns').insert({ ...input, created_by: authData.user?.id || null });
    const { data, error } = await query.select('*').single();
    if (error) throw error;
    invalidateCache('countdowns:');
    return data as CountdownItem;
  }

  async deleteCountdown(id: string): Promise<void> {
    const { error } = await mustClient().from('countdowns').delete().eq('id', id);
    if (error) throw error;
    invalidateCache('countdowns:');
  }

  async listSongs(coupleId: string): Promise<SongItem[]> {
    return cachedRead(`songs:${coupleId}`, async () => {
      const { data, error } = await mustClient()
        .from('songs')
        .select('*')
        .eq('couple_id', coupleId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as SongItem[]) || [];
    });
  }

  async saveSong(
    input: Omit<SongItem, 'id' | 'added_by' | 'added_by_name' | 'created_at'> & { id?: string },
  ): Promise<SongItem> {
    const session = await this.getSession();
    const query = input.id
      ? mustClient().from('songs').update(input).eq('id', input.id)
      : mustClient().from('songs').insert({
          ...input,
          added_by: session.user?.id || null,
          added_by_name: session.user?.display_name || 'Biz',
        });
    const { data, error } = await query.select('*').single();
    if (error) throw error;
    invalidateCache('songs:');
    return data as SongItem;
  }

  async deleteSong(id: string): Promise<void> {
    const { error } = await mustClient().from('songs').delete().eq('id', id);
    if (error) throw error;
    invalidateCache('songs:');
  }

  async listFutureLetters(coupleId: string): Promise<FutureLetter[]> {
    return cachedRead(`letters:${coupleId}`, async () => {
      // Calls SECURITY DEFINER RPC that strips locked letter content server-side
      const { data, error } = await mustClient().rpc('get_future_letters', {
        p_couple_id: coupleId,
      });
      if (error) throw error;
      return (data as FutureLetter[]) || [];
    });
  }

  async createFutureLetter(input: {
    couple_id: string;
    recipient_name: string;
    title: string;
    content: string;
    unlock_date: string;
  }): Promise<FutureLetter> {
    const session = await this.getSession();
    if (!session.user) throw new Error('Oturum bulunamadı.');
    const { error } = await mustClient().from('future_letters').insert({
      ...input,
      author_id: session.user.id,
      author_name: session.user.display_name,
    });
    if (error) throw error;
    invalidateCache('letters:');
    const all = await this.listFutureLetters(input.couple_id);
    return all[0];
  }

  async deleteFutureLetter(id: string): Promise<void> {
    const { error } = await mustClient().from('future_letters').delete().eq('id', id);
    if (error) throw error;
    invalidateCache('letters:');
  }

  async listNudges(coupleId: string, limit = 20): Promise<LoveNudge[]> {
    return cachedRead(
      `nudges:${coupleId}:${limit}`,
      async () => {
        const { data, error } = await mustClient()
          .from('love_nudges')
          .select('*')
          .eq('couple_id', coupleId)
          .order('created_at', { ascending: false })
          .limit(limit);
        if (error) throw error;
        return (data as LoveNudge[]) || [];
      },
      15_000,
    );
  }

  async sendNudge(input: SendNudgeInput): Promise<LoveNudge> {
    const session = await this.getSession();
    if (!session.user) throw new Error('Oturum bulunamadı.');
    const { data, error } = await mustClient()
      .from('love_nudges')
      .insert({
        couple_id: input.couple_id,
        sender_id: session.user.id,
        sender_name: session.user.display_name,
        kind: input.kind,
        emoji: input.emoji,
        label: input.label,
        note: (input.note || '').trim().slice(0, 140),
      })
      .select('*')
      .single();
    if (error) throw error;
    invalidateCache('nudges:');
    return data as LoveNudge;
  }

  async deleteNudge(id: string): Promise<void> {
    const { error } = await mustClient().from('love_nudges').delete().eq('id', id);
    if (error) throw error;
    invalidateCache('nudges:');
  }

  async listQuizzes(coupleId: string): Promise<CoupleQuiz[]> {
    return cachedRead(`quizzes:${coupleId}`, async () => {
      const { data, error } = await mustClient()
        .from('couple_quizzes')
        .select('*')
        .eq('couple_id', coupleId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data as CoupleQuiz[]) || [];
    });
  }

  async createQuiz(input: {
    couple_id: string;
    title: string;
    questions: CoupleQuizQuestion[];
  }): Promise<CoupleQuiz> {
    const session = await this.getSession();
    if (!session.user) throw new Error('Oturum bulunamadı.');
    const { data, error } = await mustClient()
      .from('couple_quizzes')
      .insert({
        couple_id: input.couple_id,
        author_id: session.user.id,
        author_name: session.user.display_name,
        title: input.title.trim(),
        questions: input.questions,
      })
      .select('*')
      .single();
    if (error) throw error;
    invalidateCache('quizzes:');
    return data as CoupleQuiz;
  }

  async deleteQuiz(id: string): Promise<void> {
    const { error } = await mustClient().from('couple_quizzes').delete().eq('id', id);
    if (error) throw error;
    invalidateCache('quizzes:');
    invalidateCache('quiz_attempts:');
  }

  async listQuizAttempts(coupleId: string): Promise<CoupleQuizAttempt[]> {
    return cachedRead(`quiz_attempts:${coupleId}`, async () => {
      const { data, error } = await mustClient()
        .from('couple_quiz_attempts')
        .select('*')
        .eq('couple_id', coupleId)
        .order('completed_at', { ascending: false });
      if (error) throw error;
      return (data as CoupleQuizAttempt[]) || [];
    });
  }

  async saveQuizAttempt(input: {
    couple_id: string;
    quiz_id: string;
    selected_answers: number[];
    score: number;
    total: number;
  }): Promise<CoupleQuizAttempt> {
    const session = await this.getSession();
    if (!session.user) throw new Error('Oturum bulunamadı.');
    const { data, error } = await mustClient()
      .from('couple_quiz_attempts')
      .insert({
        couple_id: input.couple_id,
        quiz_id: input.quiz_id,
        player_id: session.user.id,
        player_name: session.user.display_name,
        selected_answers: input.selected_answers,
        score: input.score,
        total: input.total,
      })
      .select('*')
      .single();
    if (error) throw error;
    invalidateCache('quiz_attempts:');
    return data as CoupleQuizAttempt;
  }

  async exportAllData(coupleId: string): Promise<BackupPayload> {
    const session = await this.getSession();
    if (!session.couple) throw new Error('Ortak alan bulunamadı.');
    const [years, memories, activities, photos, goals, spontaneous, answers, countdowns, songs, letters, nudges, quizzes, quizAttempts] =
      await Promise.all([
        this.listYears(coupleId),
        this.listMemoriesForCouple(coupleId),
        this.listActivities(coupleId),
        this.listPhotos(coupleId),
        this.listAllGoals(coupleId),
        this.listSpontaneous(coupleId),
        this.listAnswers(coupleId),
        this.listCountdowns(coupleId),
        this.listSongs(coupleId),
        this.listFutureLetters(coupleId),
        this.listNudges(coupleId, 200),
        this.listQuizzes(coupleId),
        this.listQuizAttempts(coupleId),
      ]);

    return {
      version: 1,
      exported_at: new Date().toISOString(),
      couple: session.couple,
      members: session.members,
      years,
      daily_memories: memories,
      memory_revisions: [],
      activities,
      memory_photos: photos.map(({ resolved_url: _u, ...rest }) => rest),
      yearly_goals: goals.map(({ cover_photo_url: _c, completion_photo_url: _d, ...rest }) => rest),
      spontaneous_activities: spontaneous,
      question_answers: answers,
      countdowns,
      songs,
      future_letters: letters.map(({ is_unlocked: _u, ...rest }) => rest),
      love_nudges: nudges,
      couple_quizzes: quizzes,
      couple_quiz_attempts: quizAttempts,
    };
  }

  async importAllData(): Promise<void> {
    throw new Error('Bulut modunda toplu içe aktarma güvenlik nedeniyle Supabase SQL/Dashboard üzerinden yapılır.');
  }
}
