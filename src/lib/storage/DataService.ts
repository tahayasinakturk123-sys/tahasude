import type {
  Activity,
  BackupPayload,
  CountdownItem,
  Couple,
  CoupleQuiz,
  CoupleQuizAttempt,
  CoupleQuizQuestion,
  DailyMemory,
  FutureLetter,
  GoalCategory,
  GoalPriority,
  GoalStatus,
  LoveNudge,
  LoveNudgeKind,
  MemoryPhoto,
  MemoryRevision,
  MemoryVisibility,
  QuestionAnswer,
  SessionState,
  SongItem,
  SpontaneousActivity,
  VoiceNote,
  YearlyGoal,
  YearRecord,
} from '../../types';

export interface SaveMemoryInput {
  id?: string;
  couple_id: string;
  year_id: string;
  memory_date: string;
  visibility: MemoryVisibility;
  author_id?: string;
  author_name?: string;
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

export interface SaveActivityInput {
  id?: string;
  couple_id: string;
  year_id: string;
  memory_date: string;
  title: string;
  location: string;
  activity_date: string;
  review: string;
  rating: number | null;
  description: string;
}

export interface UploadPhotoInput {
  couple_id: string;
  year_id: string;
  memory_date: string;
  activity_id?: string | null;
  blob: Blob;
  extension: string;
  mimeType: string;
  caption?: string;
  width?: number | null;
  height?: number | null;
}

export interface UploadVoiceNoteInput {
  couple_id: string;
  year_id: string;
  memory_date: string;
  author_id?: string;
  author_name?: string;
  blob: Blob;
  extension: string;
  mimeType: string;
  duration_sec: number;
  title?: string;
}

export interface SaveGoalInput {
  id?: string;
  couple_id: string;
  year_id: string;
  title: string;
  description: string;
  category: GoalCategory;
  target_date: string | null;
  priority: GoalPriority;
  status: GoalStatus;
  cover_photo_blob?: Blob | null;
  cover_photo_path?: string | null;
  completed_at?: string | null;
  completion_story?: string;
  completion_photo_path?: string | null;
}

export interface CompleteGoalInput {
  goalId: string;
  completed_at: string;
  completion_story: string;
  completion_photo_blob?: Blob | null;
  couple_id: string;
}

export interface SendNudgeInput {
  couple_id: string;
  kind: LoveNudgeKind;
  emoji: string;
  label: string;
  note?: string;
}

export interface DataService {
  readonly mode: 'local' | 'supabase';

  getSession(): Promise<SessionState>;
  signUp(email: string, password: string, displayName: string): Promise<SessionState>;
  signIn(email: string, password: string): Promise<SessionState>;
  signOut(): Promise<void>;

  createCouple(params: {
    name: string;
    relationship_start_date: string;
    partner1Name: string;
    partner2Name?: string;
  }): Promise<SessionState>;
  joinCoupleByCode(inviteCode: string, displayName: string): Promise<SessionState>;
  updateCouple(coupleId: string, patch: Partial<Pick<Couple, 'name' | 'relationship_start_date'>>): Promise<Couple>;
  updateMemberName(coupleId: string, userId: string, displayName: string): Promise<void>;
  switchLocalPartner?(userId: string): Promise<SessionState>;
  resetLocalData?(): Promise<void>;

  listYears(coupleId: string): Promise<YearRecord[]>;
  createYear(coupleId: string, yearNumber: number, title: string): Promise<YearRecord>;
  updateYear(yearId: string, patch: Partial<Pick<YearRecord, 'title' | 'closing_message' | 'is_archived'>>): Promise<YearRecord>;

  listMemoriesForCouple(coupleId: string): Promise<DailyMemory[]>;
  listMemoriesForYear(coupleId: string, yearId: string): Promise<DailyMemory[]>;
  saveMemory(input: SaveMemoryInput): Promise<DailyMemory>;
  deleteMemory(memoryId: string): Promise<void>;
  getRevisions(memoryId: string): Promise<MemoryRevision[]>;

  listActivities(coupleId: string, yearId?: string): Promise<Activity[]>;
  saveActivity(input: SaveActivityInput): Promise<Activity>;
  deleteActivity(activityId: string): Promise<void>;

  listPhotos(coupleId: string, yearId?: string): Promise<MemoryPhoto[]>;
  uploadPhoto(input: UploadPhotoInput): Promise<MemoryPhoto>;
  updatePhoto(photoId: string, patch: Partial<Pick<MemoryPhoto, 'caption' | 'is_favorite' | 'activity_id'>>): Promise<MemoryPhoto>;
  deletePhoto(photo: MemoryPhoto): Promise<void>;
  resolveUrl(path: string | null): Promise<string | undefined>;

  listVoiceNotes(coupleId: string, yearId?: string): Promise<VoiceNote[]>;
  uploadVoiceNote(input: UploadVoiceNoteInput): Promise<VoiceNote>;
  deleteVoiceNote(note: VoiceNote): Promise<void>;

  listGoals(coupleId: string, yearId: string): Promise<YearlyGoal[]>;
  listAllGoals(coupleId: string): Promise<YearlyGoal[]>;
  saveGoal(input: SaveGoalInput): Promise<YearlyGoal>;
  completeGoal(input: CompleteGoalInput): Promise<YearlyGoal>;
  deleteGoal(goalId: string): Promise<void>;

  listSpontaneous(coupleId: string): Promise<SpontaneousActivity[]>;
  saveSpontaneous(input: { id?: string; couple_id: string; title: string; category: string; notes: string }): Promise<SpontaneousActivity>;
  toggleSpontaneous(item: SpontaneousActivity): Promise<SpontaneousActivity>;
  deleteSpontaneous(id: string): Promise<void>;

  listAnswers(coupleId: string): Promise<QuestionAnswer[]>;
  saveAnswer(input: { id?: string; couple_id: string; question_id: string; question_text: string; answer_text: string }): Promise<QuestionAnswer>;
  deleteAnswer(id: string): Promise<void>;

  listCountdowns(coupleId: string): Promise<CountdownItem[]>;
  saveCountdown(input: Omit<CountdownItem, 'id' | 'created_by' | 'created_at'> & { id?: string }): Promise<CountdownItem>;
  deleteCountdown(id: string): Promise<void>;

  listSongs(coupleId: string): Promise<SongItem[]>;
  saveSong(input: Omit<SongItem, 'id' | 'added_by' | 'added_by_name' | 'created_at'> & { id?: string }): Promise<SongItem>;
  deleteSong(id: string): Promise<void>;

  listFutureLetters(coupleId: string): Promise<FutureLetter[]>;
  createFutureLetter(input: { couple_id: string; recipient_name: string; title: string; content: string; unlock_date: string }): Promise<FutureLetter>;
  deleteFutureLetter(id: string): Promise<void>;

  listNudges(coupleId: string, limit?: number): Promise<LoveNudge[]>;
  sendNudge(input: SendNudgeInput): Promise<LoveNudge>;
  deleteNudge(id: string): Promise<void>;

  listQuizzes(coupleId: string): Promise<CoupleQuiz[]>;
  createQuiz(input: { couple_id: string; title: string; questions: CoupleQuizQuestion[] }): Promise<CoupleQuiz>;
  deleteQuiz(id: string): Promise<void>;
  listQuizAttempts(coupleId: string): Promise<CoupleQuizAttempt[]>;
  saveQuizAttempt(input: { couple_id: string; quiz_id: string; selected_answers: number[]; score: number; total: number }): Promise<CoupleQuizAttempt>;

  exportAllData(coupleId: string): Promise<BackupPayload>;
  importAllData(payload: BackupPayload): Promise<void>;
}
