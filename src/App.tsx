import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Moon,
  Piano,
  RotateCcw,
  SkipForward,
  Sun,
  Volume2,
  VolumeX,
  AlertCircle,
} from 'lucide-react';
import { ConnectionPopover } from './components/ConnectionPopover';
import { GrandStaff } from './components/GrandStaff';
import { OneKeyLogo } from './components/OneKeyLogo';
import { PianoKeyboard } from './components/PianoKeyboard';
import { useAudioPitch } from './hooks/useAudioPitch';
import { useMidiInput } from './hooks/useMidiInput';
import type {
  AccidentalMode,
  ClefMode,
  InputSourceMode,
  KeyHintMode,
  KeyboardRangeId,
  MusicalNote,
  NoteLogEntry,
  PracticeMode,
} from './types/music';
import { pianoAudio } from './utils/audioSynth';
import {
  QWERTY_TO_MIDI,
  buildMusicalNote,
  generateRandomNote,
} from './utils/musicTheory';

export default function App() {
  // Appearance & sound preferences
  const [isDark, setIsDark] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoPlayPromptSound, setAutoPlayPromptSound] = useState(false);

  // Practice configuration (strictly focused on memorizing notes & keyboard positions)
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('drill');
  const [clefMode, setClefMode] = useState<ClefMode>('grand');
  const [accidentalMode, setAccidentalMode] =
    useState<AccidentalMode>('naturals');
  const [keyHintMode, setKeyHintMode] = useState<KeyHintMode>('always');
  const [rangeId, setRangeId] = useState<KeyboardRangeId>('49');
  const [showKeyLabels, setShowKeyLabels] = useState(false);

  // Connection state
  const [inputSource, setInputSource] = useState<InputSourceMode>('midi');
  const [connectionOpen, setConnectionOpen] = useState(false);

  // Active musical state
  const [targetNote, setTargetNote] = useState<MusicalNote>(() =>
    generateRandomNote('grand', 'naturals', '49', null)
  );
  const [activeMidis, setActiveMidis] = useState<Set<number>>(() => new Set());
  const [feedbackState, setFeedbackState] = useState<
    'idle' | 'correct' | 'wrong'
  >('idle');
  const [lastWrongNote, setLastWrongNote] = useState<MusicalNote | null>(null);
  const [lastReactionMs, setLastReactionMs] = useState<number | null>(null);

  // Live Note Log & Memorization Metrics
  const [noteLog, setNoteLog] = useState<NoteLogEntry[]>([]);
  const [streak, setStreak] = useState(0);
  const [hitCount, setHitCount] = useState(0);
  const [attemptCount, setAttemptCount] = useState(0);

  const promptStartRef = useRef<number>(Date.now());
  const advanceTimerRef = useRef<number | null>(null);
  const hasMissedCurrentRef = useRef<boolean>(false);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  // Helper to spawn next random note
  const spawnNextNote = useCallback(
    (
      nextClef = clefMode,
      nextAcc = accidentalMode,
      nextRange = rangeId,
      prevMidi: number | null = targetNote.midi
    ) => {
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
      const next = generateRandomNote(nextClef, nextAcc, nextRange, prevMidi);
      setTargetNote(next);
      setFeedbackState('idle');
      setLastWrongNote(null);
      hasMissedCurrentRef.current = false;
      promptStartRef.current = Date.now();

      if (autoPlayPromptSound && soundEnabled) {
        pianoAudio.playNote(next.midi, 0.55, 700);
      }
    },
    [
      accidentalMode,
      autoPlayPromptSound,
      clefMode,
      rangeId,
      soundEnabled,
      targetNote.midi,
    ]
  );

  // Re-generate a valid note when Clef, Accidentals, or Keyboard Range changes
  const handleClefChange = (nextClef: ClefMode) => {
    setClefMode(nextClef);
    if (practiceMode === 'drill') {
      spawnNextNote(nextClef, accidentalMode, rangeId, null);
    }
  };

  const handleAccidentalChange = (nextAcc: AccidentalMode) => {
    setAccidentalMode(nextAcc);
    if (practiceMode === 'drill') {
      spawnNextNote(clefMode, nextAcc, rangeId, null);
    }
  };

  const handleRangeChange = (nextRange: KeyboardRangeId) => {
    setRangeId(nextRange);
    if (practiceMode === 'drill') {
      spawnNextNote(clefMode, accidentalMode, nextRange, null);
    }
  };

  // Unified Note On / Off handler for MIDI, Audio Pitch, Mouse/Touch, and QWERTY
  const handleNoteOn = useCallback(
    (midi: number, velocity = 0.8) => {
      pianoAudio.unlock();
      if (soundEnabled) {
        pianoAudio.playNote(midi, velocity);
      }

      setActiveMidis((prev) => {
        const next = new Set(prev);
        next.add(midi);
        return next;
      });

      const played = buildMusicalNote(
        midi,
        targetNote.accidental === 'flat',
        clefMode === 'treble'
          ? 'treble'
          : clefMode === 'bass'
            ? 'bass'
            : undefined
      );

      if (practiceMode === 'record') {
        const entry: NoteLogEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          midi,
          noteName: played.name,
          solfege: played.solfege,
          timestamp: Date.now(),
          outcome: 'recorded',
        };
        setNoteLog((prev) => [entry, ...prev].slice(0, 20));
        return;
      }

      // Drill mode evaluation
      if (feedbackState === 'correct') return;

      if (midi === targetNote.midi) {
        const reactionMs = Math.max(80, Date.now() - promptStartRef.current);
        setFeedbackState('correct');
        setLastWrongNote(null);
        setLastReactionMs(reactionMs);

        if (!hasMissedCurrentRef.current) {
          setStreak((s) => s + 1);
          setHitCount((h) => h + 1);
          setAttemptCount((a) => a + 1);
        }

        const entry: NoteLogEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          midi,
          noteName: targetNote.name,
          solfege: targetNote.solfege,
          timestamp: Date.now(),
          outcome: hasMissedCurrentRef.current ? 'miss' : 'hit',
          reactionMs,
        };
        setNoteLog((prev) => [entry, ...prev].slice(0, 20));

        advanceTimerRef.current = window.setTimeout(() => {
          spawnNextNote(clefMode, accidentalMode, rangeId, targetNote.midi);
        }, 320);
      } else {
        setFeedbackState('wrong');
        setLastWrongNote(played);
        if (!hasMissedCurrentRef.current) {
          hasMissedCurrentRef.current = true;
          setStreak(0);
          setAttemptCount((a) => a + 1);
        }
      }
    },
    [
      accidentalMode,
      clefMode,
      feedbackState,
      practiceMode,
      rangeId,
      soundEnabled,
      spawnNextNote,
      targetNote,
    ]
  );

  const handleNoteOff = useCallback((midi: number) => {
    pianoAudio.stopNote(midi);
    setActiveMidis((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
  }, []);

  // Real hardware inputs
  const midi = useMidiInput({
    onNoteOn: handleNoteOn,
    onNoteOff: handleNoteOff,
  });

  const audioPitch = useAudioPitch({
    onNoteOn: handleNoteOn,
    onNoteOff: handleNoteOff,
  });

  // Computer keyboard shortcuts for playing & Spacebar to skip note
  useEffect(() => {
    const downKeys = new Set<string>();

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.code === 'Space' && practiceMode === 'drill') {
        e.preventDefault();
        spawnNextNote(clefMode, accidentalMode, rangeId, targetNote.midi);
        return;
      }

      const mappedMidi = QWERTY_TO_MIDI[e.code];
      if (mappedMidi !== undefined && !downKeys.has(e.code)) {
        downKeys.add(e.code);
        handleNoteOn(mappedMidi, 0.78);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const mappedMidi = QWERTY_TO_MIDI[e.code];
      if (mappedMidi !== undefined) {
        downKeys.delete(e.code);
        handleNoteOff(mappedMidi);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    accidentalMode,
    clefMode,
    handleNoteOff,
    handleNoteOn,
    practiceMode,
    rangeId,
    spawnNextNote,
    targetNote.midi,
  ]);

  // Derived active played notes for Free Record mode & Staff overlay
  const playedNotes = useMemo(() => {
    const list: MusicalNote[] = [];
    activeMidis.forEach((m) => {
      list.push(
        buildMusicalNote(
          m,
          false,
          clefMode === 'treble'
            ? 'treble'
            : clefMode === 'bass'
              ? 'bass'
              : undefined
        )
      );
    });
    return list.sort((a, b) => a.midi - b.midi);
  }, [activeMidis, clefMode]);

  const primaryPlayedNote = playedNotes[0] ?? null;
  const accuracy =
    attemptCount > 0 ? Math.round((hitCount / attemptCount) * 100) : null;

  const avgReactionMs = useMemo(() => {
    const timed = noteLog.filter(
      (n) => n.outcome === 'hit' && typeof n.reactionMs === 'number'
    );
    if (timed.length === 0) return null;
    const sum = timed.reduce((acc, item) => acc + (item.reactionMs ?? 0), 0);
    return Math.round(sum / timed.length);
  }, [noteLog]);

  const isHardwareConnected =
    (inputSource === 'midi' && midi.devices.length > 0) ||
    (inputSource === 'audio' && audioPitch.isListening);

  const connectionButtonLabel =
    inputSource === 'midi' && midi.devices.length > 0
      ? midi.activeDeviceName || 'MIDI 已连接'
      : inputSource === 'audio' && audioPitch.isListening
        ? '音频识别中'
        : '连接电钢琴';

  const handleResetStats = () => {
    setNoteLog([]);
    setStreak(0);
    setHitCount(0);
    setAttemptCount(0);
    setLastReactionMs(null);
  };

  const clefLabel = (note: MusicalNote) => {
    if (note.midi === 60) return '中央 C · 第 4 八度';
    return `${note.preferredClef === 'treble' ? '高音谱表' : '低音谱表'} · 第 ${note.octave} 八度`;
  };

  return (
    <div className="min-h-screen w-full glass-canvas-light dark:glass-canvas-dark text-zinc-900 dark:text-zinc-100 transition-colors duration-300 flex flex-col">
      {/* Top Bar Contract: 3 clean single-line zones */}
      <header className="w-full max-w-[1200px] mx-auto px-4 sm:px-8 pt-4 pb-3 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Logo */}
        <OneKeyLogo />

        {/* Zone 2: Concise single-line navigation / utility actions */}
        <nav
          aria-label="主功能导航"
          className="flex items-center gap-5 sm:gap-7 text-[13px] font-medium"
        >
          <button
            type="button"
            onClick={() => {
              setPracticeMode('drill');
              setFeedbackState('idle');
              setLastWrongNote(null);
            }}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
              practiceMode === 'drill'
                ? 'text-zinc-900 dark:text-white border-b-[1.5px] border-zinc-900 dark:border-white'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            随机练习
          </button>
          <button
            type="button"
            onClick={() => {
              setPracticeMode('record');
              setFeedbackState('idle');
              setLastWrongNote(null);
            }}
            className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors ${
              practiceMode === 'record'
                ? 'text-zinc-900 dark:text-white border-b-[1.5px] border-zinc-900 dark:border-white'
                : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
            }`}
          >
            实时记录
          </button>
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? '关闭声音' : '开启声音'}
            className="hidden sm:inline-flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            <span>{soundEnabled ? '声音开' : '静音'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            aria-label={isDark ? '切换浅色磨砂' : '切换深色磨砂'}
            className="inline-flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            {isDark ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{isDark ? '浅雾' : '深邃'}</span>
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setConnectionOpen(true)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium transition-all whitespace-nowrap shrink-0 max-w-[190px] ${
              isHardwareConnected
                ? 'frosted-panel bg-white/75 dark:bg-zinc-800/80 text-zinc-900 dark:text-white border border-black/[0.08] dark:border-white/[0.12] shadow-sm'
                : 'bg-[#0071E3] hover:bg-[#0062C4] text-white shadow-sm'
            }`}
          >
            <Piano className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{connectionButtonLabel}</span>
          </button>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-8 pb-6 flex flex-col justify-between gap-4 sm:gap-5">
        {/* Single-Elevation Frosted Glass Stage */}
        <section
          aria-label="五线谱与音名练习主画布"
          className="frosted-panel rounded-[26px] bg-white/66 dark:bg-zinc-900/62 border border-white/75 dark:border-white/[0.1] shadow-[0_24px_56px_-18px_rgba(15,23,42,0.1)] dark:shadow-[0_24px_56px_-18px_rgba(0,0,0,0.55)] flex flex-col"
        >
          {/* Workspace Parameter Strip (Hairline divider, zero nested cards) */}
          <div className="px-5 sm:px-7 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            {/* Clef selector */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.06]">
              {(
                [
                  { id: 'grand', label: '大谱表' },
                  { id: 'treble', label: '高音谱' },
                  { id: 'bass', label: '低音谱' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleClefChange(item.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    clefMode === item.id
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Accidentals & Hint Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              {practiceMode === 'drill' && (
                <>
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => handleAccidentalChange('naturals')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        accidentalMode === 'naturals'
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      仅白键
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAccidentalChange('sharps_flats')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        accidentalMode === 'sharps_flats'
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                          : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                      }`}
                    >
                      含升降号
                    </button>
                  </div>

                  <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.06]">
                    {(
                      [
                        { id: 'always', label: '显示键位' },
                        { id: 'on_error', label: '错时提示' },
                        { id: 'hidden', label: '隐藏键位' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setKeyHintMode(item.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          keyHintMode === item.id
                            ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                            : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {/* Keyboard Range */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.045] dark:bg-white/[0.06]">
                {(['37', '49', '61', '88'] as const).map((rid) => (
                  <button
                    key={rid}
                    type="button"
                    onClick={() => handleRangeChange(rid)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium font-mono-tabular transition-colors whitespace-nowrap shrink-0 ${
                      rangeId === rid
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {rid}键
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowKeyLabels((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  showKeyLabels
                    ? 'bg-[#0071E3]/12 text-[#0071E3] dark:text-[#3898FF]'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {showKeyLabels ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
                <span>键名标注</span>
              </button>
            </div>
          </div>

          {/* Center Interactive Stage: Grand Staff (Left) + Note Name & Feedback (Right) */}
          <div className="px-5 sm:px-8 py-5 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left: Five-Line Staff */}
            <div className="lg:col-span-7 flex items-center justify-center min-h-[190px] sm:min-h-[250px]">
              <GrandStaff
                clefMode={clefMode}
                practiceMode={practiceMode}
                targetNote={targetNote}
                playedNotes={
                  practiceMode === 'record'
                    ? playedNotes
                    : lastWrongNote
                      ? [lastWrongNote]
                      : []
                }
                feedbackState={feedbackState}
              />
            </div>

            {/* Right: Note Name, Solfege, Feedback, and Direct Controls */}
            <div className="lg:col-span-5 lg:pl-8 lg:border-l border-black/[0.06] dark:border-white/[0.08] flex flex-col justify-center">
              {practiceMode === 'drill' ? (
                <>
                  {/* Clean unboxed metadata kicker */}
                  <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span>目标音符</span>
                    <span aria-hidden="true">·</span>
                    <span>{clefLabel(targetNote)}</span>
                  </div>

                  {/* Primary Note Name Display */}
                  <div className="mt-2 flex items-baseline gap-4">
                    <div
                      className={`text-[64px] sm:text-[74px] leading-none font-bold tracking-tight font-mono-tabular transition-colors duration-150 ${
                        feedbackState === 'correct'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : feedbackState === 'wrong'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-zinc-900 dark:text-white'
                      }`}
                    >
                      {targetNote.name}
                    </div>
                    <div className="text-2xl sm:text-[28px] font-medium text-zinc-500 dark:text-zinc-400">
                      {targetNote.solfege}
                    </div>
                  </div>

                  {/* Dual-coded explicit status line (icon + text, never hue-only) */}
                  <div className="mt-3 min-h-[24px] flex items-center gap-2 text-sm">
                    {feedbackState === 'correct' ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          命中正确
                          {lastReactionMs !== null ? ` · ${lastReactionMs} ms` : ''}
                        </span>
                      </span>
                    ) : feedbackState === 'wrong' && lastWrongNote ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-rose-600 dark:text-rose-400">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>
                          当前弹下 {lastWrongNote.name}（{lastWrongNote.solfege}
                          ），目标为 {targetNote.name}
                        </span>
                      </span>
                    ) : (
                      <span className="text-zinc-500 dark:text-zinc-400">
                        在电钢琴或下方键盘弹奏对应琴键
                      </span>
                    )}
                  </div>

                  {/* Primary Controls */}
                  <div className="mt-6 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        pianoAudio.unlock();
                        pianoAudio.playNote(targetNote.midi, 0.78);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.13] text-zinc-900 dark:text-white text-[13px] font-medium transition-colors whitespace-nowrap"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>试听音高</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        spawnNextNote(
                          clefMode,
                          accidentalMode,
                          rangeId,
                          targetNote.midi
                        )
                      }
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0071E3] hover:bg-[#0062C4] text-white text-[13px] font-medium transition-colors whitespace-nowrap"
                    >
                      <SkipForward className="w-4 h-4" />
                      <span>换一题</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                    <span>实时记谱与监听</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {playedNotes.length > 1
                        ? `正在按住 ${playedNotes.length} 个音`
                        : '单音 / 和弦同步显示'}
                    </span>
                  </div>

                  <div className="mt-2 min-h-[76px] flex items-baseline gap-3 flex-wrap">
                    {playedNotes.length > 0 ? (
                      <>
                        <div className="text-[52px] sm:text-[64px] leading-none font-bold tracking-tight font-mono-tabular text-sky-600 dark:text-sky-400">
                          {playedNotes.map((n) => n.name).join(' ')}
                        </div>
                        {primaryPlayedNote && playedNotes.length === 1 && (
                          <div className="text-2xl font-medium text-zinc-500 dark:text-zinc-400">
                            {primaryPlayedNote.solfege}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-400 dark:text-zinc-600">
                        请弹奏琴键
                      </div>
                    )}
                  </div>

                  <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                    {primaryPlayedNote
                      ? clefLabel(primaryPlayedNote)
                      : '弹奏的音符会实时显示在五线谱、音名与底部键盘上，并记录于下方。'}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Live Music Note Record Strip (音乐记录) */}
          <div className="px-5 sm:px-7 py-3 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {/* Unboxed Tabular Stats */}
            <div className="flex items-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400 font-mono-tabular whitespace-nowrap shrink-0">
              <span className="font-sans font-medium text-zinc-700 dark:text-zinc-300">
                音符记录
              </span>
              <span aria-hidden="true">·</span>
              {practiceMode === 'drill' ? (
                <>
                  <span>连击 {streak}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    准确率 {accuracy !== null ? `${accuracy}%` : '—'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    平均 {avgReactionMs !== null ? `${avgReactionMs} ms` : '—'}
                  </span>
                </>
              ) : (
                <span>已记录 {noteLog.length} 音</span>
              )}
            </div>

            {/* Clean horizontal stream of recent notes */}
            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-0.5">
              {noteLog.length === 0 ? (
                <span className="text-xs text-zinc-400 dark:text-zinc-500">
                  弹奏后自动记录音符序列
                </span>
              ) : (
                <div className="flex items-center gap-3 text-xs font-mono-tabular">
                  {noteLog.slice(0, 12).map((entry, idx) => (
                    <span
                      key={entry.id}
                      className={`whitespace-nowrap transition-opacity ${
                        idx === 0 ? 'font-semibold' : 'opacity-75'
                      } ${
                        entry.outcome === 'hit'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : entry.outcome === 'miss'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {entry.noteName}
                    </span>
                  ))}
                </div>
              )}

              {noteLog.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetStats}
                  aria-label="清空音符记录"
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors whitespace-nowrap shrink-0 ml-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>清空</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Bottom Interactive Piano Keyboard Dock */}
        <section aria-label="钢琴键盘位置" className="w-full">
          <PianoKeyboard
            rangeId={rangeId}
            practiceMode={practiceMode}
            keyHintMode={keyHintMode}
            targetMidi={practiceMode === 'drill' ? targetNote.midi : null}
            activeMidis={activeMidis}
            lastWrongMidi={lastWrongNote?.midi ?? null}
            feedbackState={feedbackState}
            showKeyLabels={showKeyLabels}
            onKeyDown={(m) => handleNoteOn(m, 0.8)}
            onKeyUp={handleNoteOff}
          />
          <div className="mt-2 flex items-center justify-between px-2 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span>
              支持电钢琴 USB-MIDI 直连、音频识别、鼠标点击与电脑键盘（Q–P / Z–M 弹奏，空格键换题）
            </span>
            <span className="hidden sm:inline font-mono-tabular">
              {midi.sustainPressed ? '延音踏板踩下' : ''}
            </span>
          </div>
        </section>
      </main>

      {/* Connection & Audio Popover */}
      <ConnectionPopover
        isOpen={connectionOpen}
        onClose={() => setConnectionOpen(false)}
        inputSource={inputSource}
        onChangeInputSource={(mode) => {
          setInputSource(mode);
          if (mode === 'midi' && audioPitch.isListening) {
            audioPitch.stopListening();
          }
        }}
        midiSupported={midi.isSupported}
        midiStatus={midi.status}
        midiError={midi.errorMessage}
        midiDevices={midi.devices}
        selectedMidiId={midi.selectedDeviceId}
        onSelectMidiId={midi.setSelectedDeviceId}
        onConnectMidi={() => void midi.connectMidi()}
        audioListening={audioPitch.isListening}
        audioDevices={audioPitch.audioDevices}
        selectedAudioId={audioPitch.selectedAudioId}
        onSelectAudioId={audioPitch.setSelectedAudioId}
        audioError={audioPitch.errorMessage}
        detectedFreq={audioPitch.detectedFreq}
        onStartAudio={(id) => void audioPitch.startListening(id)}
        onStopAudio={audioPitch.stopListening}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((v) => !v)}
        autoPlayPromptSound={autoPlayPromptSound}
        onToggleAutoPlayPrompt={() => setAutoPlayPromptSound((v) => !v)}
      />
    </div>
  );
}
