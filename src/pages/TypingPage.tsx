import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  Gauge,
  Keyboard,
  Layers,
  MessageSquareText,
  NotebookPen,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ALL_COMPOUNDS,
  ALL_SENTENCES,
  ALL_VOCAB,
  ENABLED_LESSONS,
  FAMILY_PAIRS,
  TYPING_KANA_DRILLS,
} from '../data/loader';
import { JapaneseInput } from '../components/JapaneseInput';
import { KanjiText } from '../components/KanjiText';
import { RubyText } from '../components/RubyText';
import { SpeakButton } from '../components/SpeakButton';
import {
  convertRomajiToKana,
  kanaToRomaji,
  katakanaToHiraganaIme,
  type ImeMode,
} from '../utils/ime';
import { getTypingCharHint } from '../utils/hints';
import { shuffleArray } from '../utils/japanese';
import { speakJapanese } from '../utils/speech';

type TrainerMode = 'kana' | 'vocab' | 'compounds' | 'sentences' | 'sprint' | 'notebook';
type KanaSub = 'all' | 'basic' | 'dakuon' | 'yoon' | 'sokuon' | 'long';

interface TypingPromptItem {
  key: string;
  /** Primary display text (may contain Kanji) */
  displayJp: string;
  /** Optional ruby HTML for display */
  ruby?: string;
  /** Exact target text user must match (either kana reading or Kanji compound/sentence) */
  targetText: string;
  /** Pure Kana reading for romaji hint & fallback comparison */
  reading: string;
  romajiHint: string;
  vi: string;
  imeMode: ImeMode;
  requireKanji?: boolean;
  badge?: string;
}

function detectMistakeReason(target: string): string | undefined {
  if (target.includes('っ') || target.includes('ッ')) return 'Chú ý âm ngắt っ (gấp đôi phụ âm)';
  if (target.includes('ー')) return 'Chú ý trường âm ー (phím -)';
  if (/[ぢづじず]/.test(target)) return 'Chú ý phân biệt じ/ぢ hoặc ず/づ';
  if (/[ゃゅょャュョ]/.test(target)) return 'Chú ý âm ghép (kya/sha/cha/ja...)';
  if (target.includes('ん') || target.includes('ン')) return 'Chú ý âm ん (gõ nn trước nguyên âm/y)';
  return undefined;
}

function normalizeCompare(str: string, requireKanji: boolean): string {
  const clean = str.replace(/[\s\u3000。、.,!?！？]/g, '').trim();
  return requireKanji ? clean : katakanaToHiraganaIme(clean);
}

const NOTEBOOK_STARTERS = [
  'わたしは学生です。',
  '毎朝コーヒーを飲みます。',
  '電車で学校へ行きます。',
  '日本語の勉強が好きです。',
  '友達とレストランで昼ごはんを食べました。',
];

export const TypingPage: React.FC = () => {
  const {
    progress,
    recordTypingSession,
    recordTypingMistake,
    clearTypingMistake,
    addCustomSentence,
    deleteCustomSentence,
  } = useApp();

  const typingStats = progress.typingStats;
  const customSentences = progress.customSentences || [];

  const [mode, setMode] = useState<TrainerMode>('kana');

  // Filters per mode
  const [kanaSub, setKanaSub] = useState<KanaSub>('all');
  const [vocabLesson, setVocabLesson] = useState<number | 'all' | 'family'>('all');
  const [vocabKeyOnly, setVocabKeyOnly] = useState(false);
  const [compoundKanjiRequired, setCompoundKanjiRequired] = useState(true);
  const [sentenceFilter, setSentenceFilter] = useState<'all' | 'cross' | 'translate'>('all');
  const [practiceMistakesOnly, setPracticeMistakesOnly] = useState(false);

  // Settings — default "Tự nhớ" (hide Romaji until toggled or 2 consecutive mistakes)
  const [showRomajiHint, setShowRomajiHint] = useState(false);
  const [autoSpeakOnDone, setAutoSpeakOnDone] = useState(true);

  // Active session state
  const [deck, setDeck] = useState<TypingPromptItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [imeMode, setImeMode] = useState<ImeMode>('hiragana');
  const [sessionActive, setSessionActive] = useState(false);
  const [sessionFinished, setSessionFinished] = useState(false);
  const [wrongStreakOnItem, setWrongStreakOnItem] = useState(0);
  const [shakeError, setShakeError] = useState(false);

  // Live metrics
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [completedChars, setCompletedChars] = useState(0);
  const [completedItems, setCompletedItems] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [sprintScore, setSprintScore] = useState(0);
  const [sprintTimeLeft, setSprintTimeLeft] = useState(60);

  // Notebook (Prompt Builder) state
  const [noteJp, setNoteJp] = useState('');
  const [noteVi, setNoteVi] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);

  // Build candidate pool for current mode & filters
  const modePool = useMemo<TypingPromptItem[]>(() => {
    if (practiceMistakesOnly && typingStats && typingStats.mistakes.length > 0) {
      return typingStats.mistakes.map((m) => ({
        key: m.key,
        displayJp: m.jp,
        targetText: m.reading,
        reading: m.reading,
        romajiHint: kanaToRomaji(m.reading),
        vi: m.vi,
        imeMode: /[\u30A1-\u30F6]/.test(m.reading) ? 'katakana' : 'hiragana',
        badge: `Sai ${m.count} lần`,
      }));
    }

    if (mode === 'kana') {
      const list =
        kanaSub === 'all'
          ? TYPING_KANA_DRILLS
          : TYPING_KANA_DRILLS.filter((k) => k.sub === kanaSub);
      return list.map((k) => ({
        key: k.id,
        displayJp: k.target,
        targetText: k.target,
        reading: k.target,
        romajiHint: k.romaji,
        vi: k.vi,
        imeMode: k.mode as ImeMode,
        badge: k.mode === 'katakana' ? 'Katakana' : 'Hiragana',
      }));
    }

    if (mode === 'vocab') {
      if (vocabLesson === 'family') {
        return FAMILY_PAIRS.flatMap((f) => [
          {
            key: `${f.id}-own`,
            displayJp: f.ownJp,
            ruby: f.ownRuby,
            targetText: f.ownReading,
            reading: f.ownReading,
            romajiHint: kanaToRomaji(f.ownReading),
            vi: `${f.relation} (gia đình tôi)`,
            imeMode: 'hiragana' as ImeMode,
            badge: 'Gia đình tôi',
          },
          {
            key: `${f.id}-other`,
            displayJp: f.otherJp,
            ruby: f.otherRuby,
            targetText: f.otherReading,
            reading: f.otherReading,
            romajiHint: kanaToRomaji(f.otherReading),
            vi: `${f.relation} (gia đình người khác)`,
            imeMode: 'hiragana' as ImeMode,
            badge: 'Gia đình người khác',
          },
        ]);
      }

      return ALL_VOCAB.filter((w) => {
        if (vocabLesson !== 'all' && w.lesson !== vocabLesson) return false;
        if (vocabKeyOnly && !w.key) return false;
        const rd = w.reading.split('／')[0].trim();
        return rd.length > 0 && /^[\u3041-\u3096\u30A1-\u30F6ー]+$/.test(rd);
      }).map((w) => {
        const rd = w.reading.split('／')[0].trim();
        const isKata = /^[\u30A1-\u30F6ー]+$/.test(rd);
        return {
          key: w.id,
          displayJp: w.jp,
          ruby: w.ruby,
          targetText: rd,
          reading: rd,
          romajiHint: kanaToRomaji(rd),
          vi: w.vi,
          imeMode: isKata ? ('katakana' as ImeMode) : ('hiragana' as ImeMode),
          badge: `Bài ${w.lesson}${w.key ? ' ★' : ''}`,
        };
      });
    }

    if (mode === 'compounds') {
      return ALL_COMPOUNDS.map((c) => ({
        key: c.id,
        displayJp: c.jp,
        ruby: c.ruby,
        targetText: compoundKanjiRequired ? c.jp : c.reading,
        reading: c.reading,
        romajiHint: c.romaji,
        vi: c.vi,
        imeMode: 'hiragana' as ImeMode,
        requireKanji: compoundKanjiRequired,
        badge: c.specialReading ? '⚡ Biến âm' : 'Cụm Kanji',
      }));
    }

    if (mode === 'sentences') {
      const src =
        sentenceFilter === 'cross'
          ? ALL_SENTENCES.filter((s) => s.crossLesson)
          : ALL_SENTENCES;
      return src.map((s) => ({
        key: s.id,
        displayJp: s.jp,
        ruby: s.ruby,
        targetText: s.reading,
        reading: s.reading,
        romajiHint: kanaToRomaji(s.reading),
        vi: s.vi,
        imeMode: 'hiragana' as ImeMode,
        badge: s.crossLesson
          ? `Liên bài ${s.lessons.join('+')}`
          : `Bài ${s.lessons[0]}`,
      }));
    }

    // Sprint 60s: mix of crisp Daichi key vocab + Kanji compounds
    const sprintVocab = ALL_VOCAB.filter((w) => {
      const rd = w.reading.split('／')[0].trim();
      return w.key && rd.length >= 2 && rd.length <= 7 && /^[\u3041-\u3096\u30A1-\u30F6ー]+$/.test(rd);
    }).map((w) => {
      const rd = w.reading.split('／')[0].trim();
      const isKata = /^[\u30A1-\u30F6ー]+$/.test(rd);
      return {
        key: w.id,
        displayJp: w.jp,
        ruby: w.ruby,
        targetText: rd,
        reading: rd,
        romajiHint: kanaToRomaji(rd),
        vi: w.vi,
        imeMode: isKata ? ('katakana' as ImeMode) : ('hiragana' as ImeMode),
        badge: `Bài ${w.lesson}`,
      };
    });
    return sprintVocab;
  }, [
    mode,
    kanaSub,
    vocabLesson,
    vocabKeyOnly,
    compoundKanjiRequired,
    sentenceFilter,
    practiceMistakesOnly,
    typingStats,
  ]);

  const current = deck[idx];

  const finishSession = useCallback(
    (finalCompletedChars: number, finalCompletedItems: number, finalWrong: number, finalScore: number) => {
      const elapsedMin = Math.max(0.08, (Date.now() - (startedAt || Date.now())) / 60000);
      const cpm = Math.round(finalCompletedChars / elapsedMin);
      const wpm = Math.round(cpm / 4);
      const totalAttempts = Math.max(1, finalCompletedChars + finalWrong);
      const accuracy = Math.max(0, Math.min(100, Math.round((finalCompletedChars / totalAttempts) * 100)));

      recordTypingSession({
        cpm,
        wpm,
        accuracy,
        charsTyped: finalCompletedChars,
        sprint60Count: mode === 'sprint' ? finalCompletedItems : 0,
        sprint60Score: mode === 'sprint' ? finalScore : 0,
      });

      setSessionFinished(true);
      setSessionActive(false);
    },
    [startedAt, recordTypingSession, mode]
  );

  // Start / restart a typing session
  const startSession = useCallback(
    (customPool?: TypingPromptItem[]) => {
      const src = customPool || modePool;
      if (src.length === 0) return;
      const limit = mode === 'sprint' ? Math.min(80, src.length) : Math.min(15, src.length);
      const picked = shuffleArray(src).slice(0, limit);
      setDeck(picked);
      setIdx(0);
      setInput('');
      setImeMode(picked[0]?.imeMode || 'hiragana');
      setStartedAt(Date.now());
      setTotalKeystrokes(0);
      setWrongAttempts(0);
      setCompletedChars(0);
      setCompletedItems(0);
      setCombo(0);
      setBestCombo(0);
      setSprintScore(0);
      setSprintTimeLeft(60);
      setWrongStreakOnItem(0);
      setSessionFinished(false);
      setSessionActive(true);
      window.setTimeout(() => inputRef.current?.focus(), 60);
    },
    [modePool, mode]
  );

  // Sprint 60s countdown timer
  useEffect(() => {
    if (!sessionActive || mode !== 'sprint' || sessionFinished) return;
    if (sprintTimeLeft <= 0) {
      finishSession(completedChars, completedItems, wrongAttempts, sprintScore);
      return;
    }
    const id = window.setTimeout(() => setSprintTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [
    sessionActive,
    mode,
    sessionFinished,
    sprintTimeLeft,
    finishSession,
    completedChars,
    completedItems,
    wrongAttempts,
    sprintScore,
  ]);

  // Keep IME mode aligned with current item (Hiragana vs Katakana)
  useEffect(() => {
    if (current) {
      setImeMode(current.imeMode);
    }
  }, [current]);

  const advanceToNext = useCallback(
    (item: TypingPromptItem) => {
      if (autoSpeakOnDone) {
        speakJapanese(item.reading || item.displayJp, progress.settings.speechRate);
      }
      const nextChars = completedChars + item.targetText.length;
      const nextItems = completedItems + 1;
      const nextCombo = combo + 1;
      const gained = 100 + Math.min(nextCombo * 10, 100);
      const nextScore = sprintScore + gained;

      setCompletedChars(nextChars);
      setCompletedItems(nextItems);
      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));
      setSprintScore(nextScore);
      setWrongStreakOnItem(0);
      setInput('');

      if (idx + 1 >= deck.length) {
        finishSession(nextChars, nextItems, wrongAttempts, nextScore);
      } else {
        setIdx((i) => i + 1);
        window.setTimeout(() => inputRef.current?.focus(), 30);
      }
    },
    [
      autoSpeakOnDone,
      progress.settings.speechRate,
      completedChars,
      completedItems,
      combo,
      sprintScore,
      idx,
      deck.length,
      finishSession,
      wrongAttempts,
    ]
  );

  const handleInputChange = (nextVal: string) => {
    setInput(nextVal);
    if (!current || !sessionActive) return;

    // Auto-advance immediately when exact target is matched!
    const normIn = normalizeCompare(nextVal, !!current.requireKanji);
    const normTarget = normalizeCompare(current.targetText, !!current.requireKanji);

    // For sentences mode, accept either matching Hiragana reading OR matching full Kanji jp!
    const normJp = normalizeCompare(current.displayJp, true);
    const matched =
      normIn === normTarget ||
      (mode === 'sentences' && normalizeCompare(nextVal, true) === normJp);

    if (matched) {
      advanceToNext(current);
    }
  };

  const handleManualSubmit = () => {
    if (!current || !sessionActive) return;
    // Finalize trailing 'n' -> 'ん' before checking
    const finalized =
      imeMode !== 'romaji' ? convertRomajiToKana(input, imeMode, true) : input;
    if (finalized !== input) setInput(finalized);

    const normIn = normalizeCompare(finalized, !!current.requireKanji);
    const normTarget = normalizeCompare(current.targetText, !!current.requireKanji);
    const normJp = normalizeCompare(current.displayJp, true);

    if (
      normIn === normTarget ||
      (mode === 'sentences' && normalizeCompare(finalized, true) === normJp)
    ) {
      advanceToNext(current);
    } else {
      setWrongAttempts((w) => w + 1);
      setWrongStreakOnItem((w) => w + 1);
      setCombo(0);
      setShakeError(true);
      window.setTimeout(() => setShakeError(false), 380);
      recordTypingMistake({
        key: current.key,
        jp: current.displayJp,
        reading: current.reading,
        vi: current.vi,
        reason: detectMistakeReason(current.reading),
      });
    }
  };

  // Compute live character-by-character comparison for visual feedback
  const charComparison = useMemo(() => {
    if (!current) return { chars: [] as { ch: string; state: 'ok' | 'err' | 'next' | 'todo' }[], nextChar: '', nextRomaji: '' };
    const targetChars = Array.from(current.targetText);
    const typedChars = Array.from(input);

    let firstDiff = -1;
    const chars = targetChars.map((ch, i) => {
      if (i < typedChars.length) {
        const t = current.requireKanji ? typedChars[i] : katakanaToHiraganaIme(typedChars[i]);
        const g = current.requireKanji ? ch : katakanaToHiraganaIme(ch);
        if (t === g && firstDiff === -1) {
          return { ch, state: 'ok' as const };
        }
        // Ignore incomplete pending ASCII romaji letter at the very last typed position (so typing 'g' before 'ga' doesn't flash red!)
        const isPendingAscii = i === typedChars.length - 1 && /^[a-zA-Z]$/.test(typedChars[i]);
        if (isPendingAscii && firstDiff === -1) {
          return { ch, state: 'next' as const };
        }
        if (firstDiff === -1) firstDiff = i;
        return { ch, state: 'err' as const };
      }
      if (i === typedChars.length && firstDiff === -1) {
        return { ch, state: 'next' as const };
      }
      return { ch, state: 'todo' as const };
    });

    const stuckIdx = firstDiff >= 0 ? firstDiff : Math.min(typedChars.length, targetChars.length - 1);
    const nextChar = targetChars[stuckIdx] || '';
    const nextRomaji = getTypingCharHint(nextChar, current.reading, stuckIdx);

    return { chars, nextChar, nextRomaji };
  }, [current, input]);

  // Live CPM / WPM / Accuracy display
  const liveMetrics = useMemo(() => {
    if (!startedAt) return { cpm: 0, wpm: 0, accuracy: 100 };
    const mins = Math.max(0.05, (Date.now() - startedAt) / 60000);
    const cpm = Math.round(completedChars / mins);
    const wpm = Math.round(cpm / 4);
    const denom = Math.max(1, completedChars + wrongAttempts);
    const accuracy = Math.max(0, Math.min(100, Math.round((completedChars / denom) * 100)));
    return { cpm, wpm, accuracy };
  }, [startedAt, completedChars, wrongAttempts, totalKeystrokes]);

  const shouldRevealRomaji = showRomajiHint || wrongStreakOnItem >= 2;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Luyện đánh máy tiếng Nhật (IME tích hợp)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Gõ Romaji tự chuyển <strong>Hiragana / Katakana / Kanji</strong> ngay trên web — không cần cài bộ gõ tiếng Nhật!
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="px-2.5 py-1 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-mono">
            Best: {typingStats?.bestCpm || 0} CPM
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-mono">
            Sprint 60s: {typingStats?.sprint60BestCount || 0} từ
          </span>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {[
          { id: 'kana' as const, label: 'Kana & âm khó', icon: Keyboard },
          { id: 'vocab' as const, label: 'Từ vựng B1–11', icon: BookOpen },
          { id: 'compounds' as const, label: 'Cụm Kanji', icon: Layers },
          { id: 'sentences' as const, label: 'Câu hoàn chỉnh', icon: MessageSquareText },
          { id: 'sprint' as const, label: 'Tốc độ 60s', icon: Zap },
          { id: 'notebook' as const, label: 'Sổ tay câu', icon: NotebookPen },
        ].map(({ id, label, icon: Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMode(id);
                setSessionActive(false);
                setSessionFinished(false);
                setPracticeMistakesOnly(false);
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                active
                  ? 'border-teal-600 bg-teal-700 text-white shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-teal-400'
              }`}
            >
              <Icon size={15} />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== MODE 6: SỔ TAY CÂU TỰ VIẾT (PROMPT BUILDER) ==================== */}
      {mode === 'notebook' && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
            <div>
              <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                Sổ tay câu tự viết (Prompt Builder)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tự đặt câu tiếng Nhật với bộ gõ tích hợp (bấm <code>Space</code> để đổi sang Kanji, mở bàn phím ảo nếu dùng điện thoại), nghe phát âm và lưu vào sổ tay cá nhân.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  Câu tiếng Nhật (tự chuyển Romaji → Kana + gợi ý Kanji)
                </label>
                <JapaneseInput
                  value={noteJp}
                  onChange={setNoteJp}
                  defaultMode="hiragana"
                  enableKanjiConvert={true}
                  showKanjiToggle={true}
                  showModeSwitch={true}
                  showVirtualKeyboardButton={true}
                  placeholder="Thử gõ: watashi ha gakkou he ikimasu (bấm Space sau gakkou để chọn 学校)"
                  onAudioShortcut={() => speakJapanese(noteJp, progress.settings.speechRate)}
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={noteVi}
                  onChange={(e) => setNoteVi(e.target.value)}
                  placeholder="Nghĩa tiếng Việt hoặc ghi chú ngữ pháp (tùy chọn)..."
                  className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:border-teal-500"
                />
                <div className="flex gap-2">
                  <SpeakButton text={noteJp} size="md" label="Nghe thử" />
                  <button
                    type="button"
                    disabled={!noteJp.trim()}
                    onClick={() => {
                      addCustomSentence(noteJp, noteVi);
                      setNoteJp('');
                      setNoteVi('');
                    }}
                    className="h-9 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} /> Lưu câu
                  </button>
                </div>
              </div>

              {/* Quick starters */}
              <div className="pt-1 space-y-1.5">
                <span className="text-[11px] font-bold text-slate-400">
                  Mẫu câu gợi ý (bấm để chèn nhanh):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {NOTEBOOK_STARTERS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setNoteJp(st)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 text-xs font-jp text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Saved custom sentences */}
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Các câu bạn đã tự viết ({customSentences.length})
            </h3>
            {customSentences.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Chưa có câu nào được lưu. Hãy thử gõ 1 câu giới thiệu bản thân ở khung phía trên!
              </p>
            ) : (
              <div className="space-y-2">
                {customSentences.map((cs) => (
                  <div
                    key={cs.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60"
                  >
                    <div className="min-w-0">
                      <div className="font-jp text-base font-bold text-slate-900 dark:text-white break-words">
                        <KanjiText text={cs.jp} />
                      </div>
                      {cs.vi && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {cs.vi}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <SpeakButton text={cs.jp} size="sm" />
                      <button
                        type="button"
                        onClick={() => deleteCustomSentence(cs.id)}
                        className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                        title="Xóa câu này"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== SETUP SCREEN FOR MODES 1-5 ==================== */}
      {mode !== 'notebook' && !sessionActive && !sessionFinished && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Mode Config */}
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                {mode === 'kana' && '1. Luyện Kana cơ bản & âm khó'}
                {mode === 'vocab' && '2. Luyện gõ Từ vựng Bài 1–11'}
                {mode === 'compounds' && '3. Gõ Cụm từ Kanji (007–054)'}
                {mode === 'sentences' && '4. Đánh máy Câu hoàn chỉnh & Dịch Việt → Nhật'}
                {mode === 'sprint' && '5. Thử thách tốc độ 60 giây (Sprint)'}
              </h2>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300">
                {modePool.length} mục
              </span>
            </div>

            {/* Mode-specific filters */}
            {mode === 'kana' && (
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all' as const, label: 'Tất cả (42)' },
                  { id: 'basic' as const, label: 'Âm đơn cơ bản' },
                  { id: 'dakuon' as const, label: '濁音 (が・ざ・だ・ば・ぱ)' },
                  { id: 'yoon' as const, label: 'Âm ghép (きゃ・しゅ・ちょ)' },
                  { id: 'sokuon' as const, label: 'Âm ngắt っ' },
                  { id: 'long' as const, label: 'Trường âm ー / ou' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setPracticeMistakesOnly(false);
                      setKanaSub(opt.id);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      !practiceMistakesOnly && kanaSub === opt.id
                        ? 'border-teal-600 bg-teal-700 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {mode === 'vocab' && (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPracticeMistakesOnly(false);
                      setVocabLesson('all');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      vocabLesson === 'all'
                        ? 'border-teal-600 bg-teal-700 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Tất cả bài
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPracticeMistakesOnly(false);
                      setVocabLesson('family');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      vocabLesson === 'family'
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Xưng hô gia đình
                  </button>
                  {ENABLED_LESSONS.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        setPracticeMistakesOnly(false);
                        setVocabLesson(l.id);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        vocabLesson === l.id
                          ? 'border-teal-600 bg-teal-700 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      B{l.id}
                    </button>
                  ))}
                </div>

                {vocabLesson !== 'family' && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vocabKeyOnly}
                      onChange={(e) => setVocabKeyOnly(e.target.checked)}
                      className="rounded border-slate-300 text-teal-700"
                    />
                    <span>Chỉ luyện từ ★ Trọng tâm</span>
                  </label>
                )}
              </div>
            )}

            {mode === 'compounds' && (
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <p>
                  Luyện gõ cách đọc rồi chuyển sang chữ Hán (ví dụ: gõ <code>gakkou</code> →{' '}
                  <code>がっこう</code> → bấm <code>Space</code> hoặc chạm chọn <strong>学校</strong>).
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCompoundKanjiRequired(true)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                      compoundKanjiRequired
                        ? 'border-teal-600 bg-teal-700 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800'
                    }`}
                  >
                    Chuyển đổi kèm Kanji (がっこう → 学校)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompoundKanjiRequired(false)}
                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                      !compoundKanjiRequired
                        ? 'border-teal-600 bg-teal-700 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800'
                    }`}
                  >
                    Chỉ gõ Hiragana (がっこう)
                  </button>
                </div>
              </div>
            )}

            {mode === 'sentences' && (
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all' as const, label: `Tất cả câu (${ALL_SENTENCES.length})` },
                  {
                    id: 'cross' as const,
                    label: `Câu ghép liên bài (${ALL_SENTENCES.filter((s) => s.crossLesson).length})`,
                  },
                  { id: 'translate' as const, label: 'Dịch Việt → Nhật (ẩn câu mẫu)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSentenceFilter(opt.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      sentenceFilter === opt.id
                        ? 'border-teal-600 bg-teal-700 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {mode === 'sprint' && (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Bạn có <strong>60 giây</strong> để gõ liên tiếp càng nhiều từ vựng trọng tâm Daichi 1 càng tốt. Gõ đúng tự động chuyển từ tiếp và tăng điểm <strong>Combo Streak</strong>!
              </p>
            )}

            {/* Shared Toggles */}
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setShowRomajiHint((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${
                  showRomajiHint
                    ? 'border-teal-500/40 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500'
                }`}
              >
                {showRomajiHint ? <Eye size={13} /> : <EyeOff size={13} />}
                <span>Gợi ý Romaji: {showRomajiHint ? 'Bật' : 'Tự nhớ'}</span>
              </button>

              <label className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSpeakOnDone}
                  onChange={(e) => setAutoSpeakOnDone(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700"
                />
                <span>Tự đọc phát âm (ja-JP) khi gõ xong</span>
              </label>
            </div>

            <button
              type="button"
              disabled={modePool.length === 0}
              onClick={() => startSession()}
              className="w-full h-12 rounded-2xl bg-teal-700 hover:bg-teal-600 disabled:opacity-40 text-white font-extrabold text-sm shadow-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Play size={16} />
              <span>
                {mode === 'sprint'
                  ? 'Bắt đầu thử thách 60 giây!'
                  : `Bắt đầu luyện gõ (${Math.min(15, modePool.length)} mục)`}
              </span>
            </button>
          </div>

          {/* Right: Mistyped Sounds / Words Review + Live Sandbox */}
          <div className="lg:col-span-5 space-y-4">
            {/* Quick Try IME Sandbox */}
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-teal-800 dark:text-teal-300">
                <Sparkles size={14} />
                <span>Thử nhanh bộ gõ tiếng Nhật tại đây</span>
              </div>
              <SandboxImeDemo />
            </div>

            {/* Frequently Mistyped List */}
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800 dark:text-amber-300">
                  <AlertCircle size={15} />
                  <span>Âm / Từ hay gõ nhầm ({typingStats?.mistakes.length || 0})</span>
                </div>
                {typingStats && typingStats.mistakes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPracticeMistakesOnly(true);
                      startSession(
                        typingStats.mistakes.map((m) => ({
                          key: m.key,
                          displayJp: m.jp,
                          targetText: m.reading,
                          reading: m.reading,
                          romajiHint: kanaToRomaji(m.reading),
                          vi: m.vi,
                          imeMode: /[\u30A1-\u30F6]/.test(m.reading) ? 'katakana' : 'hiragana',
                          badge: `Sai ${m.count} lần`,
                        }))
                      );
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-amber-950 text-[11px] font-extrabold cursor-pointer"
                  >
                    Ôn ngay
                  </button>
                )}
              </div>

              {!typingStats || typingStats.mistakes.length === 0 ? (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Chưa có âm/từ nào hay gõ nhầm. Khi bạn gõ sai (vd: quên <code>っ</code>, nhầm <code>ー</code> hoặc <code>じ/ぢ</code>), hệ thống sẽ tự ghi lại để bạn ôn riêng.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {typingStats.mistakes.slice(0, 8).map((m) => (
                    <div
                      key={m.key}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/25 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-jp font-bold text-slate-900 dark:text-white mr-1.5">
                          <KanjiText text={m.jp} />
                        </span>
                        <span className="font-jp text-teal-700 dark:text-teal-300 mr-1.5">
                          ({m.reading})
                        </span>
                        {m.reason && (
                          <div className="text-[10px] text-amber-800 dark:text-amber-300">
                            {m.reason}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => clearTypingMistake(m.key)}
                        className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer shrink-0"
                        title="Xóa khỏi danh sách"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== ACTIVE TYPING SESSION ==================== */}
      {mode !== 'notebook' && sessionActive && current && (
        <div className="max-w-2xl mx-auto space-y-3.5">
          {/* HUD Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => setSessionActive(false)}
              className="text-slate-500 hover:text-teal-700 cursor-pointer"
            >
              ← Thoát
            </button>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {mode === 'sprint' ? (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono ${
                    sprintTimeLeft <= 10
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 animate-pulse'
                      : 'bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                  }`}
                >
                  <Timer size={13} /> {sprintTimeLeft}s
                </span>
              ) : (
                <span className="text-slate-500">
                  Mục {idx + 1}/{deck.length}
                </span>
              )}

              <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-mono">
                <Gauge size={13} /> {liveMetrics.cpm} CPM
              </span>

              <span className="text-slate-500 font-mono">{liveMetrics.accuracy}%</span>

              <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
                <Flame size={13} /> {combo}
              </span>
            </div>
          </div>

          {/* Sticky-friendly Prompt Card (Stays visible above mobile keyboard!) */}
          <div
            className={`rounded-3xl border-2 bg-white dark:bg-slate-900 p-4 sm:p-6 text-center space-y-2.5 shadow-xs transition-colors ${
              shakeError
                ? 'border-rose-500 bg-rose-50/40 dark:bg-rose-950/20'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold">
                {current.badge || mode}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowRomajiHint((v) => !v)}
                  className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  {showRomajiHint ? 'Ẩn Romaji' : 'Hiện Romaji'}
                </button>
                <button
                  type="button"
                  onClick={() => speakJapanese(current.reading || current.displayJp, progress.settings.speechRate)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 text-[11px] font-bold cursor-pointer"
                  title="Nghe phát âm (phím tắt Tab)"
                >
                  <Volume2 size={13} />
                  <span>Tab</span>
                </button>
              </div>
            </div>

            {/* Vietnamese Meaning */}
            <div className="text-sm sm:text-base font-bold text-slate-700 dark:text-slate-200">
              {current.vi}
            </div>

            {/* Target Japanese Display with Real-Time Character Coloring */}
            {!(mode === 'sentences' && sentenceFilter === 'translate' && wrongStreakOnItem < 2) ? (
              <div className="space-y-1.5 py-1">
                {current.ruby && !current.requireKanji && current.displayJp !== current.targetText && (
                  <div className="text-xl sm:text-2xl font-bold text-slate-400 dark:text-slate-500 jp-line">
                    <RubyText html={current.ruby} forceFurigana={false} interactive={false} />
                  </div>
                )}

                <div
                  className="font-jp text-2xl sm:text-4xl font-extrabold tracking-wide leading-relaxed flex flex-wrap justify-center"
                  aria-label={`Chữ mẫu: ${current.targetText}`}
                >
                  {charComparison.chars.map((c, i) => (
                    <span
                      key={`${i}-${c.ch}`}
                      className={`px-0.5 rounded transition-colors ${
                        c.state === 'ok'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : c.state === 'err'
                            ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300'
                            : c.state === 'next'
                              ? 'text-slate-900 dark:text-white border-b-3 border-teal-600 dark:border-teal-400'
                              : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {c.ch}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-3">
                <span className="inline-block px-3 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 text-xs font-bold">
                  Chế độ Dịch Việt → Nhật: hãy tự gõ câu tiếng Nhật tương ứng! (Sai 2 lần sẽ tự hé đáp án)
                </span>
              </div>
            )}

            {/* Romaji Hint (always shown if enabled, OR auto-revealed after 2 consecutive mistakes!) */}
            {shouldRevealRomaji && (
              <div className="space-y-1">
                <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs font-mono font-bold">
                  <span>Romaji: {current.romajiHint}</span>
                  {current.requireKanji && (
                    <span className="font-sans text-[11px] text-teal-800 dark:text-teal-300">
                      → bấm Space / chạm chọn「{current.targetText}」
                    </span>
                  )}
                </div>
                {wrongStreakOnItem >= 2 && charComparison.nextChar && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-orange-300 dark:border-orange-800 bg-orange-50/90 dark:bg-orange-950/40 text-xs font-bold text-orange-900 dark:text-orange-200">
                    <span>
                      ⚠️ Kẹt ở「<span className="font-jp">{charComparison.nextChar}</span>」:{' '}
                      {charComparison.nextRomaji}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Built-in IME Input */}
          <JapaneseInput
            inputRef={inputRef}
            value={input}
            onChange={handleInputChange}
            mode={imeMode}
            onModeChange={setImeMode}
            enableKanjiConvert={Boolean(current.requireKanji || mode === 'sentences')}
            showKanjiToggle={mode === 'sentences' || mode === 'compounds'}
            showModeSwitch={true}
            showVirtualKeyboardButton={true}
            autoFocus={true}
            placeholder={
              current.requireKanji
                ? `Gõ ${current.romajiHint} → Space chọn ${current.targetText}`
                : 'Gõ Romaji hoặc mở phím ảo...'
            }
            onSubmit={handleManualSubmit}
            onAudioShortcut={() =>
              speakJapanese(current.reading || current.displayJp, progress.settings.speechRate)
            }
            onKeyStroke={() => setTotalKeystrokes((k) => k + 1)}
          />

          <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
            <span>Phím tắt: Tab = nghe lại · Space = chọn Kanji · Enter = kiểm tra · Esc = đóng gợi ý</span>
            <button
              type="button"
              onClick={() => {
                setWrongAttempts((w) => w + 1);
                setCombo(0);
                recordTypingMistake({
                  key: current.key,
                  jp: current.displayJp,
                  reading: current.reading,
                  vi: current.vi,
                  reason: detectMistakeReason(current.reading),
                });
                setInput('');
                setWrongStreakOnItem(0);
                if (idx + 1 >= deck.length) {
                  finishSession(completedChars, completedItems, wrongAttempts + 1, sprintScore);
                } else {
                  setIdx((i) => i + 1);
                }
              }}
              className="font-bold text-slate-500 hover:text-amber-600 cursor-pointer shrink-0 ml-2"
            >
              Bỏ qua →
            </button>
          </div>
        </div>
      )}

      {/* ==================== SESSION RESULTS ==================== */}
      {mode !== 'notebook' && sessionFinished && (
        <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5 shadow-sm">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center">
            <Trophy size={28} />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
              {mode === 'sprint' ? 'Hết giờ! Kết quả Sprint 60 giây' : 'Hoàn thành bài luyện đánh máy!'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Hoàn thành <strong>{completedItems}</strong> mục ({completedChars} ký tự tiếng Nhật)
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-2xl bg-teal-50 dark:bg-teal-950/50">
              <div className="text-xl font-extrabold text-teal-700 dark:text-teal-300 font-mono">
                {liveMetrics.cpm}
              </div>
              <div className="text-[11px] font-semibold text-slate-500">
                CPM ({liveMetrics.wpm} WPM)
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50">
              <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300 font-mono">
                {liveMetrics.accuracy}%
              </div>
              <div className="text-[11px] font-semibold text-slate-500">Chính xác</div>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50">
              <div className="text-xl font-extrabold text-amber-700 dark:text-amber-300 font-mono">
                {mode === 'sprint' ? sprintScore : bestCombo}
              </div>
              <div className="text-[11px] font-semibold text-slate-500">
                {mode === 'sprint' ? 'Điểm Sprint' : 'Combo cao nhất'}
              </div>
            </div>
          </div>

          {deck.length > 0 && (
            <div className="text-left space-y-2 pt-1">
              <div className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                Các từ / câu vừa luyện (bấm vào chữ Kanji để tập viết ngay):
              </div>
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {deck.slice(0, Math.max(1, completedItems)).map((item, i) => (
                  <div
                    key={`${item.key}-${i}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-jp text-sm font-bold text-slate-900 dark:text-white">
                        {item.ruby ? (
                          <KanjiText html={item.ruby} />
                        ) : (
                          <KanjiText text={item.displayJp} />
                        )}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 truncate">{item.vi}</div>
                    </div>
                    <SpeakButton text={item.reading || item.displayJp} size="sm" />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => startSession()}
              className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <RotateCcw size={15} /> Luyện tiếp vòng mới
            </button>
            <button
              type="button"
              onClick={() => {
                setSessionFinished(false);
                setSessionActive(false);
              }}
              className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm cursor-pointer"
            >
              Đổi chế độ
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// Small live IME test box on the Typing Hub
const SandboxImeDemo: React.FC = () => {
  const [val, setVal] = useState('');
  return (
    <div className="space-y-1.5">
      <JapaneseInput
        value={val}
        onChange={setVal}
        compact={true}
        defaultMode="hiragana"
        enableKanjiConvert={true}
        showKanjiToggle={true}
        showModeSwitch={true}
        showVirtualKeyboardButton={true}
        placeholder="Thử gõ: gakkou, kitte, nichiyoubi..."
      />
      <p className="text-[11px] text-slate-400">
        Gõ <code>gakkou</code> → <code>がっこう</code>, bấm <code>Space</code> → chọn <code>学校</code>!
      </p>
    </div>
  );
};
