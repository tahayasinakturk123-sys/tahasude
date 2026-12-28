export type RouteKey =
  | 'home'
  | 'journal'
  | 'filmstrip'
  | 'calendar'
  | 'goals'
  | 'spontaneous'
  | 'gallery'
  | 'movie'
  | 'stats'
  | 'archive'
  | 'extras'
  | 'settings';

export type MemoryVisibility = 'shared' | 'personal';

export type GoalCategory =
  | 'travel'
  | 'activity'
  | 'food'
  | 'learning'
  | 'special'
  | 'happiness'
  | 'other';

export type GoalPriority = 'low' | 'medium' | 'high';
export type GoalStatus = 'pending' | 'in_progress' | 'completed';

export type CalendarDayStatus = 'empty' | 'note' | 'photo' | 'activity' | 'complete';

export type LoveNudgeKind = 'thinking' | 'miss' | 'kiss' | 'hug';

export interface LoveNudge {
  id: string;
  couple_id: string;
  sender_id: string;
  sender_name: string;
  kind: LoveNudgeKind;
  emoji: string;
  label: string;
  note: string;
  created_at: string;
}

export interface CoupleQuizQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface CoupleQuiz {
  id: string;
  couple_id: string;
  author_id: string;
  author_name: string;
  title: string;
  questions: CoupleQuizQuestion[];
  created_at: string;
}

export interface CoupleQuizAttempt {
  id: string;
  couple_id: string;
  quiz_id: string;
  player_id: string;
  player_name: string;
  selected_answers: number[];
  score: number;
  total: number;
  completed_at: string;
}

export interface UserProfile {
  id: string;
  email?: string;
  display_name: string;
  avatar_color: string;
}

export interface CoupleMember {
  couple_id: string;
  user_id: string;
  role: 'owner' | 'partner';
  display_name: string;
  avatar_color: string;
  joined_at: string;
}

export interface Couple {
  id: string;
  name: string;
  relationship_start_date: string; // YYYY-MM-DD
  invite_code: string;
  created_by: string | null;
  created_at: string;
}

export interface YearRecord {
  id: string;
  couple_id: string;
  year_number: number;
  title: string;
  is_archived: boolean;
  closing_message: string;
  created_at: string;
}

export interface DailyMemory {
  id: string;
  couple_id: string;
  year_id: string;
  memory_date: string; // YYYY-MM-DD
  author_id: string;
  author_name: string;
  last_edited_by: string | null;
  last_edited_by_name: string;
  visibility: MemoryVisibility;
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
  created_at: string;
  updated_at: string;
}

export interface MemoryRevision {
  id: string;
  memory_id: string;
  couple_id: string;
  memory_date: string;
  editor_id: string | null;
  editor_name: string;
  snapshot: {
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
    updated_at: string;
  };
  edited_at: string;
}

export interface Activity {
  id: string;
  couple_id: string;
  year_id: string;
  memory_date: string;
  author_id: string | null;
  title: string;
  location: string;
  activity_date: string;
  review: string;
  rating: number | null;
  description: string;
  created_at: string;
}

export interface MemoryPhoto {
  id: string;
  couple_id: string;
  year_id: string;
  memory_date: string;
  activity_id: string | null;
  uploaded_by: string | null;
  storage_path: string;
  caption: string;
  is_favorite: boolean;
  width: number | null;
  height: number | null;
  created_at: string;
  resolved_url?: string;
}

export interface VoiceNote {
  id: string;
  couple_id: string;
  year_id: string;
  memory_date: string;
  author_id: string | null;
  author_name: string;
  storage_path: string;
  duration_sec: number;
  title: string;
  created_at: string;
  resolved_url?: string;
}

export interface YearlyGoal {
  id: string;
  couple_id: string;
  year_id: string;
  title: string;
  description: string;
  category: GoalCategory;
  target_date: string | null;
  cover_photo_path: string | null;
  priority: GoalPriority;
  status: GoalStatus;
  completed_at: string | null;
  completion_story: string;
  completion_photo_path: string | null;
  created_by: string | null;
  created_at: string;
  cover_photo_url?: string;
  completion_photo_url?: string;
}

export interface SpontaneousActivity {
  id: string;
  couple_id: string;
  title: string;
  category: string;
  notes: string;
  is_done: boolean;
  done_count: number;
  last_done_at: string | null;
  created_by: string | null;
  created_at: string;
}

export interface QuestionAnswer {
  id: string;
  couple_id: string;
  question_id: string;
  question_text: string;
  author_id: string;
  author_name: string;
  answer_text: string;
  answered_at: string;
}

export interface CountdownItem {
  id: string;
  couple_id: string;
  title: string;
  target_date: string; // ISO datetime or YYYY-MM-DD
  category: 'anniversary' | 'birthday' | 'travel' | 'special';
  emoji: string;
  notes: string;
  created_by: string | null;
  created_at: string;
}

export interface SongItem {
  id: string;
  couple_id: string;
  title: string;
  artist: string;
  story: string;
  external_url: string;
  added_by: string | null;
  added_by_name: string;
  created_at: string;
}

export interface FutureLetter {
  id: string;
  couple_id: string;
  author_id: string;
  author_name: string;
  recipient_name: string;
  title: string;
  content: string | null; // null when locked (unlock_date > today)
  unlock_date: string; // YYYY-MM-DD
  is_unlocked: boolean;
  created_at: string;
}

export interface SessionState {
  mode: 'local' | 'supabase';
  user: UserProfile | null;
  couple: Couple | null;
  members: CoupleMember[];
}

export interface BackupPayload {
  version: number;
  exported_at: string;
  couple: Couple;
  members: CoupleMember[];
  years: YearRecord[];
  daily_memories: DailyMemory[];
  memory_revisions: MemoryRevision[];
  activities: Activity[];
  memory_photos: MemoryPhoto[];
  voice_notes?: VoiceNote[];
  yearly_goals: YearlyGoal[];
  spontaneous_activities: SpontaneousActivity[];
  question_answers: QuestionAnswer[];
  countdowns: CountdownItem[];
  songs: SongItem[];
  future_letters: Array<Omit<FutureLetter, 'is_unlocked'> & { content: string | null }>;
  love_nudges?: LoveNudge[];
  couple_quizzes?: CoupleQuiz[];
  couple_quiz_attempts?: CoupleQuizAttempt[];
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'error' | 'romantic';
}
