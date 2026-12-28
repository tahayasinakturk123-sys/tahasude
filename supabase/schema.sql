-- ============================================================================
-- OUR LITTLE UNIVERSE — Birlikte Biriktirdiğimiz Hayat
-- Complete Supabase PostgreSQL Schema, RLS Policies, Triggers, RPCs & Storage
-- Run this once inside your Supabase project's SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'Sevgilim',
  avatar_color TEXT NOT NULL DEFAULT '#E593B0',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, avatar_color)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'display_name'), ''), split_part(NEW.email, '@', 1)),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'avatar_color'), ''), '#E593B0')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. COUPLES & COUPLE MEMBERS (Max 2 members per couple)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.couples (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL DEFAULT 'Bizim Küçük Evrenimiz',
  relationship_start_date TEXT NOT NULL DEFAULT '2026-01-20T23:22',
  invite_code TEXT NOT NULL UNIQUE DEFAULT UPPER(SUBSTRING(ENCODE(gen_random_bytes(6), 'hex') FROM 1 FOR 8)),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.couple_members (
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'partner')) DEFAULT 'partner',
  display_name TEXT NOT NULL DEFAULT 'Sevgilim',
  avatar_color TEXT NOT NULL DEFAULT '#B09AE9',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (couple_id, user_id),
  UNIQUE (user_id)
);

CREATE OR REPLACE FUNCTION public.is_couple_member(target_couple_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.couple_members cm
    WHERE cm.couple_id = target_couple_id
      AND cm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.enforce_max_two_members()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  member_count INT;
BEGIN
  SELECT COUNT(*) INTO member_count
  FROM public.couple_members
  WHERE couple_id = NEW.couple_id;

  IF member_count >= 2 THEN
    RAISE EXCEPTION 'Bu ortak alan zaten iki kişilik maksimum üye sayısına ulaştı.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_max_two_members ON public.couple_members;
CREATE TRIGGER trg_max_two_members
  BEFORE INSERT ON public.couple_members
  FOR EACH ROW EXECUTE FUNCTION public.enforce_max_two_members();

-- ----------------------------------------------------------------------------
-- 3. YEARS (Independent multi-year time capsules, leap-year aware in UI)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  year_number INT NOT NULL CHECK (year_number >= 2000 AND year_number <= 2200),
  title TEXT NOT NULL,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  closing_message TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (couple_id, year_number)
);

-- ----------------------------------------------------------------------------
-- 4. DAILY MEMORIES & AUTOMATIC REVISION HISTORY
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.daily_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  year_id UUID NOT NULL REFERENCES public.years(id) ON DELETE CASCADE,
  memory_date DATE NOT NULL,
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT '',
  last_edited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  last_edited_by_name TEXT NOT NULL DEFAULT '',
  visibility TEXT NOT NULL CHECK (visibility IN ('shared', 'personal')) DEFAULT 'shared',
  what_we_did TEXT NOT NULL DEFAULT '',
  how_it_went TEXT NOT NULL DEFAULT '',
  best_moment TEXT NOT NULL DEFAULT '',
  message_to_partner TEXT NOT NULL DEFAULT '',
  special_note TEXT NOT NULL DEFAULT '',
  mood TEXT NOT NULL DEFAULT '',
  song_of_day TEXT NOT NULL DEFAULT '',
  word_of_day TEXT NOT NULL DEFAULT '',
  emoji_of_day TEXT NOT NULL DEFAULT '',
  unforgettable_detail TEXT NOT NULL DEFAULT '',
  has_activity BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_memories_shared_unique
  ON public.daily_memories (couple_id, memory_date, author_id)
  WHERE visibility = 'shared';

CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_memories_personal_unique
  ON public.daily_memories (couple_id, memory_date, author_id)
  WHERE visibility = 'personal';

CREATE INDEX IF NOT EXISTS idx_daily_memories_year_date
  ON public.daily_memories (couple_id, year_id, memory_date);

CREATE TABLE IF NOT EXISTS public.memory_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  memory_id UUID NOT NULL REFERENCES public.daily_memories(id) ON DELETE CASCADE,
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  memory_date DATE NOT NULL,
  editor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  editor_name TEXT NOT NULL DEFAULT '',
  snapshot JSONB NOT NULL,
  edited_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.archive_memory_revision()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (
    OLD.what_we_did IS DISTINCT FROM NEW.what_we_did OR
    OLD.how_it_went IS DISTINCT FROM NEW.how_it_went OR
    OLD.best_moment IS DISTINCT FROM NEW.best_moment OR
    OLD.message_to_partner IS DISTINCT FROM NEW.message_to_partner OR
    OLD.special_note IS DISTINCT FROM NEW.special_note OR
    OLD.mood IS DISTINCT FROM NEW.mood OR
    OLD.song_of_day IS DISTINCT FROM NEW.song_of_day OR
    OLD.word_of_day IS DISTINCT FROM NEW.word_of_day OR
    OLD.emoji_of_day IS DISTINCT FROM NEW.emoji_of_day OR
    OLD.unforgettable_detail IS DISTINCT FROM NEW.unforgettable_detail
  ) THEN
    INSERT INTO public.memory_revisions (
      memory_id,
      couple_id,
      memory_date,
      editor_id,
      editor_name,
      snapshot
    )
    VALUES (
      OLD.id,
      OLD.couple_id,
      OLD.memory_date,
      COALESCE(OLD.last_edited_by, OLD.author_id),
      COALESCE(NULLIF(OLD.last_edited_by_name, ''), OLD.author_name),
      jsonb_build_object(
        'what_we_did', OLD.what_we_did,
        'how_it_went', OLD.how_it_went,
        'best_moment', OLD.best_moment,
        'message_to_partner', OLD.message_to_partner,
        'special_note', OLD.special_note,
        'mood', OLD.mood,
        'song_of_day', OLD.song_of_day,
        'word_of_day', OLD.word_of_day,
        'emoji_of_day', OLD.emoji_of_day,
        'unforgettable_detail', OLD.unforgettable_detail,
        'updated_at', OLD.updated_at
      )
    );
  END IF;
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_archive_memory_revision ON public.daily_memories;
CREATE TRIGGER trg_archive_memory_revision
  BEFORE UPDATE ON public.daily_memories
  FOR EACH ROW EXECUTE FUNCTION public.archive_memory_revision();

-- ----------------------------------------------------------------------------
-- 5. ACTIVITIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  year_id UUID NOT NULL REFERENCES public.years(id) ON DELETE CASCADE,
  memory_date DATE NOT NULL,
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  activity_date DATE NOT NULL,
  review TEXT NOT NULL DEFAULT '',
  rating INT CHECK (rating BETWEEN 1 AND 10),
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activities_couple_year
  ON public.activities (couple_id, year_id, memory_date);

-- ----------------------------------------------------------------------------
-- 6. MEMORY PHOTOS (Stored in Supabase Storage bucket 'memory-photos')
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.memory_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  year_id UUID NOT NULL REFERENCES public.years(id) ON DELETE CASCADE,
  memory_date DATE NOT NULL,
  activity_id UUID REFERENCES public.activities(id) ON DELETE SET NULL,
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  storage_path TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  width INT,
  height INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_memory_photos_couple_year
  ON public.memory_photos (couple_id, year_id, memory_date);

-- ----------------------------------------------------------------------------
-- 6B. VOICE NOTES (Stored in Supabase Storage bucket 'memory-photos' under /audio/)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.voice_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  year_id UUID NOT NULL REFERENCES public.years(id) ON DELETE CASCADE,
  memory_date DATE NOT NULL,
  author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL DEFAULT '',
  storage_path TEXT NOT NULL,
  duration_sec INT NOT NULL DEFAULT 0,
  title TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_voice_notes_couple_year
  ON public.voice_notes (couple_id, year_id, memory_date);

ALTER TABLE public.voice_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "voice_notes_all_member" ON public.voice_notes
  FOR ALL TO authenticated
  USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

-- ----------------------------------------------------------------------------
-- 7. YEARLY GOALS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.yearly_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  year_id UUID NOT NULL REFERENCES public.years(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'other',
  target_date DATE,
  cover_photo_path TEXT,
  priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high')) DEFAULT 'medium',
  status TEXT NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed')) DEFAULT 'pending',
  completed_at DATE,
  completion_story TEXT NOT NULL DEFAULT '',
  completion_photo_path TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_yearly_goals_couple_year
  ON public.yearly_goals (couple_id, year_id);

-- ----------------------------------------------------------------------------
-- 8. SPONTANEOUS ACTIVITIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.spontaneous_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'activity',
  notes TEXT NOT NULL DEFAULT '',
  is_done BOOLEAN NOT NULL DEFAULT FALSE,
  done_count INT NOT NULL DEFAULT 0,
  last_done_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 9. SPECIAL QUESTIONS & ANSWERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.special_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID REFERENCES public.couples(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.question_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  question_text TEXT NOT NULL,
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT '',
  answer_text TEXT NOT NULL,
  answered_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 10. COUNTDOWNS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.countdowns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_date TIMESTAMPTZ NOT NULL,
  category TEXT NOT NULL DEFAULT 'special',
  emoji TEXT NOT NULL DEFAULT '✨',
  notes TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 11. SONGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.songs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  story TEXT NOT NULL DEFAULT '',
  external_url TEXT NOT NULL DEFAULT '',
  added_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  added_by_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 12. FUTURE LETTERS (Server-side time lock via REVOKE SELECT + RPC)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.future_letters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT '',
  recipient_name TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  unlock_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent direct SELECT on future_letters so locked letter content can NEVER be fetched early.
REVOKE SELECT ON public.future_letters FROM anon, authenticated;

-- ----------------------------------------------------------------------------
-- 12B. LOVE NUDGES ("Seni Düşündüm" live touches between two phones)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.love_nudges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'thinking' CHECK (kind IN ('thinking', 'miss', 'kiss', 'hug')),
  emoji TEXT NOT NULL DEFAULT '💕',
  label TEXT NOT NULL DEFAULT 'Seni düşündüm',
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_love_nudges_couple_created
  ON public.love_nudges (couple_id, created_at DESC);

ALTER TABLE public.love_nudges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "love_nudges_select_member" ON public.love_nudges
  FOR SELECT TO authenticated
  USING (public.is_couple_member(couple_id));

CREATE POLICY "love_nudges_insert_own" ON public.love_nudges
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_couple_member(couple_id)
    AND sender_id = (SELECT auth.uid())
  );

CREATE POLICY "love_nudges_delete_own" ON public.love_nudges
  FOR DELETE TO authenticated
  USING (
    public.is_couple_member(couple_id)
    AND sender_id = (SELECT auth.uid())
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'love_nudges'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.love_nudges;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 12C. WEB PUSH NOTIFICATIONS (VAPID config + per-device subscriptions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.push_config (
  id TEXT PRIMARY KEY,
  public_key TEXT NOT NULL,
  private_key TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT 'mailto:taha@tahasude.app',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.push_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.push_config FROM PUBLIC, anon, authenticated;
CREATE POLICY "push_config_deny_all" ON public.push_config
  FOR ALL TO authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, endpoint)
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_couple_user
  ON public.push_subscriptions (couple_id, user_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "push_subscriptions_select_own" ON public.push_subscriptions
  FOR SELECT TO authenticated
  USING (public.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));

CREATE POLICY "push_subscriptions_insert_own" ON public.push_subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));

CREATE POLICY "push_subscriptions_update_own" ON public.push_subscriptions
  FOR UPDATE TO authenticated
  USING (public.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()))
  WITH CHECK (public.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));

CREATE POLICY "push_subscriptions_delete_own" ON public.push_subscriptions
  FOR DELETE TO authenticated
  USING (public.is_couple_member(couple_id) AND user_id = (SELECT auth.uid()));

-- ----------------------------------------------------------------------------
-- 12D. COUPLE QUIZ ("Beni Ne Kadar Tanıyorsun?" mini game)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.couple_quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_couple_quizzes_couple
  ON public.couple_quizzes (couple_id, created_at DESC);

ALTER TABLE public.couple_quizzes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "couple_quizzes_select_member" ON public.couple_quizzes
  FOR SELECT TO authenticated
  USING (public.is_couple_member(couple_id));

CREATE POLICY "couple_quizzes_insert_own" ON public.couple_quizzes
  FOR INSERT TO authenticated
  WITH CHECK (public.is_couple_member(couple_id) AND author_id = (SELECT auth.uid()));

CREATE POLICY "couple_quizzes_delete_own" ON public.couple_quizzes
  FOR DELETE TO authenticated
  USING (public.is_couple_member(couple_id) AND author_id = (SELECT auth.uid()));

CREATE TABLE IF NOT EXISTS public.couple_quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  quiz_id UUID NOT NULL REFERENCES public.couple_quizzes(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  player_name TEXT NOT NULL DEFAULT '',
  selected_answers JSONB NOT NULL DEFAULT '[]'::jsonb,
  score INT NOT NULL DEFAULT 0,
  total INT NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_couple_quiz_attempts_couple
  ON public.couple_quiz_attempts (couple_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_couple_quiz_attempts_quiz
  ON public.couple_quiz_attempts (quiz_id);

ALTER TABLE public.couple_quiz_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "couple_quiz_attempts_select_member" ON public.couple_quiz_attempts
  FOR SELECT TO authenticated
  USING (public.is_couple_member(couple_id));

CREATE POLICY "couple_quiz_attempts_insert_own" ON public.couple_quiz_attempts
  FOR INSERT TO authenticated
  WITH CHECK (public.is_couple_member(couple_id) AND player_id = (SELECT auth.uid()));

CREATE POLICY "couple_quiz_attempts_delete_own" ON public.couple_quiz_attempts
  FOR DELETE TO authenticated
  USING (public.is_couple_member(couple_id) AND player_id = (SELECT auth.uid()));

-- ----------------------------------------------------------------------------
-- 13. ROW LEVEL SECURITY POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memory_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.yearly_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spontaneous_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.special_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.countdowns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.songs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.future_letters ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "profiles_select_own_or_partner" ON public.profiles
  FOR SELECT TO authenticated USING (
    id = (SELECT auth.uid()) OR EXISTS (
      SELECT 1 FROM public.couple_members m1
      JOIN public.couple_members m2 ON m1.couple_id = m2.couple_id
      WHERE m1.user_id = (SELECT auth.uid()) AND m2.user_id = profiles.id
    )
  );
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- Couples
CREATE POLICY "couples_select_member" ON public.couples
  FOR SELECT TO authenticated USING (public.is_couple_member(id));
CREATE POLICY "couples_update_member" ON public.couples
  FOR UPDATE TO authenticated
  USING (public.is_couple_member(id))
  WITH CHECK (public.is_couple_member(id));

-- Couple members
CREATE POLICY "couple_members_select_member" ON public.couple_members
  FOR SELECT TO authenticated USING (public.is_couple_member(couple_id));
CREATE POLICY "couple_members_update_own" ON public.couple_members
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- Years
CREATE POLICY "years_all_member" ON public.years
  FOR ALL TO authenticated
  USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

-- Daily memories (shared visible to both; personal visible only to author; each edits/deletes own)
CREATE POLICY "memories_select" ON public.daily_memories
  FOR SELECT TO authenticated USING (
    public.is_couple_member(couple_id)
    AND (visibility = 'shared' OR author_id = (SELECT auth.uid()))
  );
CREATE POLICY "memories_insert" ON public.daily_memories
  FOR INSERT TO authenticated WITH CHECK (
    public.is_couple_member(couple_id) AND author_id = (SELECT auth.uid())
  );
CREATE POLICY "memories_update" ON public.daily_memories
  FOR UPDATE TO authenticated USING (
    public.is_couple_member(couple_id) AND author_id = (SELECT auth.uid())
  )
  WITH CHECK (
    public.is_couple_member(couple_id) AND author_id = (SELECT auth.uid())
  );
CREATE POLICY "memories_delete" ON public.daily_memories
  FOR DELETE TO authenticated USING (
    public.is_couple_member(couple_id) AND author_id = (SELECT auth.uid())
  );

-- Memory revisions
CREATE POLICY "revisions_select_member" ON public.memory_revisions
  FOR SELECT TO authenticated USING (
    public.is_couple_member(couple_id) AND EXISTS (
      SELECT 1 FROM public.daily_memories dm
      WHERE dm.id = memory_revisions.memory_id
        AND (dm.visibility = 'shared' OR dm.author_id = (SELECT auth.uid()))
    )
  );

-- Activities
CREATE POLICY "activities_all_member" ON public.activities
  FOR ALL TO authenticated
  USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

-- Memory photos
CREATE POLICY "photos_all_member" ON public.memory_photos
  FOR ALL TO authenticated
  USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

-- Yearly goals
CREATE POLICY "goals_all_member" ON public.yearly_goals
  FOR ALL TO authenticated
  USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

-- Spontaneous activities
CREATE POLICY "spontaneous_all_member" ON public.spontaneous_activities
  FOR ALL TO authenticated
  USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

-- Special questions
CREATE POLICY "questions_select" ON public.special_questions
  FOR SELECT TO authenticated
  USING (couple_id IS NULL OR public.is_couple_member(couple_id));
CREATE POLICY "questions_insert" ON public.special_questions
  FOR INSERT TO authenticated
  WITH CHECK (couple_id IS NOT NULL AND public.is_couple_member(couple_id));
CREATE POLICY "questions_delete" ON public.special_questions
  FOR DELETE TO authenticated
  USING (couple_id IS NOT NULL AND public.is_couple_member(couple_id));

-- Question answers
CREATE POLICY "answers_all_member" ON public.question_answers
  FOR ALL TO authenticated
  USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

-- Countdowns
CREATE POLICY "countdowns_all_member" ON public.countdowns
  FOR ALL TO authenticated
  USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

-- Songs
CREATE POLICY "songs_all_member" ON public.songs
  FOR ALL TO authenticated
  USING (public.is_couple_member(couple_id))
  WITH CHECK (public.is_couple_member(couple_id));

-- Future letters (INSERT & DELETE only via RLS; SELECT exclusively via locked RPC)
CREATE POLICY "future_letters_insert_member" ON public.future_letters
  FOR INSERT TO authenticated WITH CHECK (
    public.is_couple_member(couple_id) AND author_id = (SELECT auth.uid())
  );
CREATE POLICY "future_letters_delete_author" ON public.future_letters
  FOR DELETE TO authenticated USING (
    public.is_couple_member(couple_id) AND author_id = (SELECT auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 14. RPC FUNCTIONS
-- ----------------------------------------------------------------------------

-- Create a new couple space and initialize 2027 as the first year
CREATE OR REPLACE FUNCTION public.create_couple_space(
  p_name TEXT,
  p_start_date TEXT,
  p_display_name TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_couple public.couples;
  v_year public.years;
  v_clean_name TEXT := COALESCE(NULLIF(TRIM(p_display_name), ''), 'Taha');
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Giriş yapmanız gerekiyor.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.couple_members WHERE user_id = v_user_id) THEN
    RAISE EXCEPTION 'Zaten bir ortak alana dahilsiniz.';
  END IF;

  INSERT INTO public.profiles (id, display_name, avatar_color)
  VALUES (v_user_id, v_clean_name, '#B09AE9')
  ON CONFLICT (id) DO UPDATE SET display_name = EXCLUDED.display_name;

  INSERT INTO public.couples (name, relationship_start_date, created_by)
  VALUES (
    COALESCE(NULLIF(TRIM(p_name), ''), 'Bizim Küçük Evrenimiz'),
    COALESCE(NULLIF(TRIM(p_start_date), ''), '2026-01-20T23:22'),
    v_user_id
  )
  RETURNING * INTO v_couple;

  INSERT INTO public.couple_members (couple_id, user_id, role, display_name, avatar_color)
  VALUES (v_couple.id, v_user_id, 'owner', v_clean_name, '#B09AE9');

  INSERT INTO public.years (couple_id, year_number, title, is_archived)
  VALUES (v_couple.id, 2027, 'Birlikte Biriktirdiğimiz İlk Yıl', FALSE)
  RETURNING * INTO v_year;

  RETURN jsonb_build_object(
    'couple', to_jsonb(v_couple),
    'year', to_jsonb(v_year)
  );
END;
$$;

-- Join an existing couple space via 8-char invite code (max 2 members enforced)
CREATE OR REPLACE FUNCTION public.join_couple_by_code(
  p_invite_code TEXT,
  p_display_name TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_couple public.couples;
  v_clean_name TEXT := COALESCE(NULLIF(TRIM(p_display_name), ''), 'Partner 2');
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Giriş yapmanız gerekiyor.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.couple_members WHERE user_id = v_user_id) THEN
    RAISE EXCEPTION 'Zaten bir ortak alana dahilsiniz.';
  END IF;

  SELECT * INTO v_couple
  FROM public.couples
  WHERE UPPER(invite_code) = UPPER(TRIM(p_invite_code));

  IF v_couple.id IS NULL THEN
    RAISE EXCEPTION 'Davet kodu bulunamadı. Lütfen kodu kontrol edin.';
  END IF;

  INSERT INTO public.profiles (id, display_name, avatar_color)
  VALUES (v_user_id, v_clean_name, '#B09AE9')
  ON CONFLICT (id) DO UPDATE SET display_name = EXCLUDED.display_name;

  INSERT INTO public.couple_members (couple_id, user_id, role, display_name, avatar_color)
  VALUES (v_couple.id, v_user_id, 'partner', v_clean_name, '#B09AE9');

  RETURN to_jsonb(v_couple);
END;
$$;

-- Securely fetch future letters with server-side date gate on content
CREATE OR REPLACE FUNCTION public.get_future_letters(p_couple_id UUID)
RETURNS TABLE (
  id UUID,
  couple_id UUID,
  author_id UUID,
  author_name TEXT,
  recipient_name TEXT,
  title TEXT,
  content TEXT,
  unlock_date DATE,
  is_unlocked BOOLEAN,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    fl.id,
    fl.couple_id,
    fl.author_id,
    fl.author_name,
    fl.recipient_name,
    fl.title,
    CASE WHEN fl.unlock_date <= CURRENT_DATE THEN fl.content ELSE NULL END AS content,
    fl.unlock_date,
    (fl.unlock_date <= CURRENT_DATE) AS is_unlocked,
    fl.created_at
  FROM public.future_letters fl
  WHERE fl.couple_id = p_couple_id
    AND public.is_couple_member(p_couple_id)
  ORDER BY fl.unlock_date ASC, fl.created_at DESC;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.archive_memory_revision() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_couple_member(UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.create_couple_space(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.join_couple_by_code(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_future_letters(UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_couple_member(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_couple_space(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_couple_by_code(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_future_letters(UUID) TO authenticated;

-- ----------------------------------------------------------------------------
-- 15. PRIVATE STORAGE BUCKET FOR MEMORY PHOTOS & VOICE NOTES
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('memory-photos', 'memory-photos', FALSE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "memory_photos_storage_select" ON storage.objects;
DROP POLICY IF EXISTS "memory_photos_storage_insert" ON storage.objects;
DROP POLICY IF EXISTS "memory_photos_storage_update" ON storage.objects;
DROP POLICY IF EXISTS "memory_photos_storage_delete" ON storage.objects;

CREATE POLICY "memory_photos_storage_select" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'memory-photos'
    AND public.is_couple_member(((storage.foldername(name))[1])::UUID)
  );

CREATE POLICY "memory_photos_storage_insert" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'memory-photos'
    AND public.is_couple_member(((storage.foldername(name))[1])::UUID)
  );

CREATE POLICY "memory_photos_storage_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'memory-photos'
    AND public.is_couple_member(((storage.foldername(name))[1])::UUID)
  )
  WITH CHECK (
    bucket_id = 'memory-photos'
    AND public.is_couple_member(((storage.foldername(name))[1])::UUID)
  );

CREATE POLICY "memory_photos_storage_delete" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'memory-photos'
    AND public.is_couple_member(((storage.foldername(name))[1])::UUID)
  );
