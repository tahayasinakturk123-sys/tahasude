import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ExternalLink,
  Headphones,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Volume2,
  X,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { MUSIC_PACKS } from '../lib/extraGamesData';
import { searchMusicTracks, type MusicTrack } from '../lib/musicSearch';
import { triggerConfetti, triggerSparkleBurst } from '../lib/confetti';

interface QuizQuestion {
  target: MusicTrack;
  options: MusicTrack[];
}

const CLIP_DURATIONS = [3, 6, 12] as const;
const TOTAL_ROUNDS = 10;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const SongGuessTab: React.FC = () => {
  const { user, showToast } = useUniverse();

  const [packId, setPackId] = useState<string>(MUSIC_PACKS[0].id);
  const [customArtist, setCustomArtist] = useState('');
  const [clipSec, setClipSec] = useState<number>(6);
  const [turn, setTurn] = useState<'Taha' | 'Asude'>(() =>
    user?.display_name?.toLocaleLowerCase('tr-TR') === 'asude' ? 'Asude' : 'Taha',
  );
  const [scores, setScores] = useState({ Taha: 0, Asude: 0 });

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [roundLabel, setRoundLabel] = useState('');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [pickedId, setPickedId] = useState<number | null>(null);
  const [roundDone, setRoundDone] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);

  // Audio playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stopTimerRef = useRef<number | null>(null);
  const progressRafRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [playProgress, setPlayProgress] = useState(0);

  const stopAudio = () => {
    if (stopTimerRef.current) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    if (progressRafRef.current) {
      window.cancelAnimationFrame(progressRafRef.current);
      progressRafRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      try {
        audioRef.current.currentTime = 0;
      } catch {
        // Ignore seek error before metadata loads
      }
    }
    setPlaying(false);
    setPlayProgress(0);
  };

  useEffect(() => () => stopAudio(), []);

  const buildQuestions = (pool: MusicTrack[]): QuizQuestion[] => {
    const shuffled = shuffle(pool);
    const chosenTargets = shuffled.slice(0, Math.min(TOTAL_ROUNDS, shuffled.length));
    return chosenTargets.map((target) => {
      const others = shuffle(
        pool.filter((t) => t.trackId !== target.trackId && t.trackName !== target.trackName),
      ).slice(0, 3);
      return {
        target,
        options: shuffle([target, ...others]),
      };
    });
  };

  const loadPack = async (selectedPackId: string, overrideArtist?: string) => {
    stopAudio();
    setLoading(true);
    setErrorMsg('');
    setPickedId(null);
    setRoundDone(false);
    setCorrectCount(0);
    setQIndex(0);

    try {
      let collected: MusicTrack[] = [];
      let label = '';

      if (overrideArtist && overrideArtist.trim()) {
        const artistQuery = overrideArtist.trim();
        label = `Sanatçı: ${artistQuery}`;
        const tracks = await searchMusicTracks(artistQuery, 'TR', 35);
        collected = tracks;
      } else {
        const pack = MUSIC_PACKS.find((p) => p.id === selectedPackId) || MUSIC_PACKS[0];
        label = pack.label;
        const allSongs = pack.isMixed
          ? MUSIC_PACKS.filter((p) => !p.isMixed).flatMap((p) => p.songs)
          : pack.songs;
        const shuffledSongs = shuffle(allSongs);
        const primaryBatch = shuffledSongs.slice(0, 12);
        const extraBatch = shuffledSongs.slice(12, 16);
        const seen = new Set<string>();

        const fetchSongQueries = async (queries: string[]) => {
          const batches = await Promise.all(
            queries.map((q) => searchMusicTracks(q, 'TR', 4).catch(() => [])),
          );
          for (const list of batches) {
            const best = list[0];
            if (!best) continue;
            const key = `${best.trackName.toLocaleLowerCase('tr-TR')}::${best.artistName.toLocaleLowerCase('tr-TR')}`;
            if (!seen.has(key)) {
              seen.add(key);
              collected.push(best);
            }
          }
        };

        // Run in two gentle groups of 6 to avoid iTunes rate limiting
        await fetchSongQueries(primaryBatch.slice(0, 6));
        await fetchSongQueries(primaryBatch.slice(6, 12));
        if (collected.length < TOTAL_ROUNDS && extraBatch.length > 0) {
          await fetchSongQueries(extraBatch);
        }
      }

      if (collected.length < 4) {
        setQuestions([]);
        setErrorMsg('Bu aramada yeterli önizlemeli şarkı bulunamadı. Başka bir paket veya sanatçı dene!');
        return;
      }

      setRoundLabel(label);
      setQuestions(buildQuestions(collected));
    } catch (err) {
      setQuestions([]);
      setErrorMsg(err instanceof Error ? err.message : 'Şarkılar yüklenemedi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPack(MUSIC_PACKS[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentQ = questions[qIndex] || null;

  const playClip = () => {
    if (!currentQ) return;
    if (playing) {
      stopAudio();
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;

    stopAudio();
    audio.src = currentQ.target.previewUrl;
    audio.currentTime = 0;

    const maxDurationMs = (pickedId !== null ? 15 : clipSec) * 1000;
    const startedAt = performance.now();

    audio
      .play()
      .then(() => {
        setPlaying(true);
        const tick = () => {
          const elapsed = performance.now() - startedAt;
          const pct = Math.min(1, elapsed / maxDurationMs);
          setPlayProgress(pct);
          if (pct < 1) {
            progressRafRef.current = window.requestAnimationFrame(tick);
          }
        };
        progressRafRef.current = window.requestAnimationFrame(tick);
        stopTimerRef.current = window.setTimeout(() => {
          stopAudio();
        }, maxDurationMs);
      })
      .catch(() => {
        showToast('Ses oynatılamadı — tekrar dokunmayı dene.', 'info');
        setPlaying(false);
      });
  };

  const handleAnswer = (track: MusicTrack, e: React.MouseEvent<HTMLButtonElement>) => {
    if (!currentQ || pickedId !== null) return;
    stopAudio();
    setPickedId(track.trackId);
    const isCorrect = track.trackId === currentQ.target.trackId;
    if (isCorrect) {
      triggerSparkleBurst(e.clientX, e.clientY);
      setScores((prev) => ({ ...prev, [turn]: prev[turn] + 1 }));
      setCorrectCount((c) => c + 1);
    }
  };

  const handleNext = () => {
    stopAudio();
    if (qIndex + 1 >= questions.length) {
      setRoundDone(true);
      triggerConfetti(2200);
      return;
    }
    setQIndex((i) => i + 1);
    setPickedId(null);
    setTurn((t) => (t === 'Taha' ? 'Asude' : 'Taha'));
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customArtist.trim()) return;
    setPackId('custom');
    void loadPack('custom', customArtist.trim());
  };

  return (
    <div className="space-y-4">
      <audio ref={audioRef} playsInline preload="none" />

      {/* Header & Packs */}
      <div className="glass-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
              <Headphones className="h-5 w-5 text-blush-500 dark:text-blush-300" />
              Şarkıyı Bil 🎧
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              En bilindik Türkçe şarkıların kesitini dinle, 4 şıktan doğru olanı kap!
            </p>
          </div>
          <div className="flex items-center gap-1">
            {CLIP_DURATIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  stopAudio();
                  setClipSec(sec);
                }}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  clipSec === sec
                    ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                    : 'bg-white/80 text-stone-600 dark:bg-white/10 dark:text-stone-300'
                }`}
              >
                {sec} sn
              </button>
            ))}
          </div>
        </div>

        {/* Turn / Scoreboard */}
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
                <div className="font-display text-xl font-bold text-stone-900 dark:text-white">
                  {scores[player]} puan
                </div>
              </button>
            );
          })}
        </div>

        {/* 8 Curated Music Packs */}
        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {MUSIC_PACKS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPackId(p.id);
                void loadPack(p.id);
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                packId === p.id
                  ? 'bg-gradient-to-r from-blush-400 to-lavender-400 text-white shadow-sm'
                  : 'bg-white/80 text-stone-600 hover:bg-white dark:bg-white/5 dark:text-stone-300'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Custom Artist Search */}
        <form onSubmit={handleCustomSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={customArtist}
            onChange={(e) => setCustomArtist(e.target.value)}
            maxLength={50}
            placeholder="İstediğin Türkçe sanatçıyı yaz (ör. Tarkan, Sezen Aksu)..."
            className="glass-input flex-1 py-2 text-base sm:text-sm"
          />
          <button type="submit" disabled={loading || !customArtist.trim()} className="btn-secondary shrink-0 px-3.5 py-2 text-xs">
            <Search className="h-3.5 w-3.5" />
            Ara
          </button>
        </form>
      </div>

      {/* Main Stage */}
      <div className="glass-card p-5 sm:p-7">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12 text-center text-sm text-stone-500">
            <Loader2 className="h-8 w-8 animate-spin text-blush-400" />
            <p>Şarkı kesitleri hazırlanıyor...</p>
          </div>
        ) : errorMsg ? (
          <div className="space-y-3 py-8 text-center">
            <p className="text-sm text-rose-500">{errorMsg}</p>
            <button type="button" onClick={() => void loadPack(MUSIC_PACKS[0].id)} className="btn-primary text-xs">
              Karışık Türkçe Hitler ile Başla
            </button>
          </div>
        ) : roundDone ? (
          <div className="animate-tab-enter space-y-4 py-6 text-center">
            <div className="text-5xl">🎉</div>
            <h3 className="font-display text-3xl font-bold text-stone-900 dark:text-white">
              Tur Tamamlandı!
            </h3>
            <p className="text-sm text-stone-600 dark:text-stone-300">
              {roundLabel} turunda <strong>{correctCount}/{questions.length}</strong> doğru tahmin!
            </p>
            <button
              type="button"
              onClick={() => void loadPack(packId, packId === 'custom' ? customArtist : undefined)}
              className="btn-primary text-xs"
            >
              <RotateCcw className="h-4 w-4" />
              Yeni Tur Başlat
            </button>
          </div>
        ) : currentQ ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <span className="pill-badge bg-lavender-100 text-lavender-500 dark:bg-lavender-500/20 dark:text-lavender-200">
                {roundLabel}
              </span>
              <span className="pill-badge bg-blush-100 text-blush-500 dark:bg-blush-500/20 dark:text-blush-200">
                Soru {qIndex + 1} / {questions.length}
              </span>
            </div>

            {/* Audio Player Stage */}
            <div className="flex flex-col items-center gap-3 rounded-3xl bg-gradient-to-br from-blush-50/90 via-cream-50/90 to-lavender-50/90 p-5 text-center dark:from-blush-500/15 dark:via-night-900/60 dark:to-lavender-500/15">
              {pickedId !== null && currentQ.target.artworkUrl ? (
                <img
                  src={currentQ.target.artworkUrl}
                  alt={currentQ.target.trackName}
                  className="h-24 w-24 rounded-2xl object-cover shadow-md"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-gradient-to-br from-blush-400 to-lavender-400 text-white shadow-md">
                  <Volume2 className={`h-10 w-10 ${playing ? 'animate-pulse' : ''}`} />
                </div>
              )}

              <button
                type="button"
                onClick={playClip}
                className="btn-primary px-6 py-2.5 text-sm"
              >
                {playing ? (
                  <>
                    <Pause className="h-4 w-4 fill-current" />
                    Durdur
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    {pickedId !== null ? 'Şarkıyı Dinle (15 sn)' : `${clipSec} Saniye Çal`}
                  </>
                )}
              </button>

              <div className="h-2 w-full max-w-xs overflow-hidden rounded-full bg-stone-200/70 dark:bg-white/10">
                <div
                  className="h-full origin-left rounded-full bg-gradient-to-r from-blush-400 to-lavender-500"
                  style={{ transform: `scaleX(${playProgress})` }}
                />
              </div>

              {pickedId !== null && currentQ.target.trackViewUrl && (
                <a
                  href={currentQ.target.trackViewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blush-500 hover:underline dark:text-blush-300"
                >
                  Apple Music’te Gör <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            {/* 4 Options */}
            <div className="grid grid-cols-1 gap-2.5">
              {currentQ.options.map((opt) => {
                const isCorrect = opt.trackId === currentQ.target.trackId;
                const isPicked = pickedId === opt.trackId;
                let style =
                  'border-stone-200/80 bg-white/85 text-stone-800 hover:border-blush-300 dark:border-white/10 dark:bg-white/5 dark:text-stone-100';
                if (pickedId !== null) {
                  if (isCorrect) {
                    style =
                      'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-100';
                  } else if (isPicked) {
                    style =
                      'border-rose-400 bg-rose-50 text-rose-900 dark:bg-rose-500/20 dark:text-rose-100';
                  } else {
                    style =
                      'border-stone-200/50 bg-white/45 text-stone-400 dark:border-white/5 dark:bg-white/5 dark:text-stone-500';
                  }
                }
                return (
                  <button
                    key={opt.trackId}
                    type="button"
                    disabled={pickedId !== null}
                    onClick={(e) => handleAnswer(opt, e)}
                    className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-transform active:scale-[0.98] ${style}`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{opt.trackName}</div>
                      <div className="truncate text-xs opacity-75">{opt.artistName}</div>
                    </div>
                    {pickedId !== null && isCorrect && (
                      <Check className="h-4 w-4 shrink-0 text-emerald-500" />
                    )}
                    {pickedId !== null && isPicked && !isCorrect && (
                      <X className="h-4 w-4 shrink-0 text-rose-500" />
                    )}
                  </button>
                );
              })}
            </div>

            {pickedId !== null && (
              <div className="flex justify-center pt-1">
                <button type="button" onClick={handleNext} className="btn-primary px-6 py-2.5 text-xs sm:text-sm">
                  {qIndex + 1 >= questions.length ? 'Sonucu Gör 🎉' : 'Sonraki Şarkı →'}
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};
