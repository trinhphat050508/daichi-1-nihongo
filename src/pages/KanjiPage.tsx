import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  Grid,
  HelpCircle,
  Layers,
  PenTool,
  Search,
  Sparkles,
  Trophy,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_KANJI, KANJI_STROKES, TOTAL_COMPOUNDS } from '../data/loader';
import type { KanjiItem } from '../types';
import {
  recognizeKanjiHybrid,
  recognizeKanjiOffline,
  type RecognitionCandidate,
  type Stroke,
} from '../utils/kanjiRecognizer';
import { KanjiCanvas } from '../components/kanji/KanjiCanvas';
import { KanjiDetailCard } from '../components/kanji/KanjiDetailCard';
import { KanjiCompoundsSection } from '../components/kanji/KanjiCompoundsSection';
import { SpeakButton } from '../components/SpeakButton';
import { HintPanel } from '../components/HintPanel';
import { buildKanjiWriteHints } from '../utils/hints';
import { katakanaToHiragana, shuffleArray, stripVietnameseDiacritics } from '../utils/japanese';

type KanjiMode = 'free' | 'compounds' | 'quiz' | 'list';
type ListFilter = 'all' | 'needs_practice' | 'practiced';
type QuizScope = 'all' | 'needs_practice' | 'part1' | 'part2';

export const KanjiPage: React.FC = () => {
  const {
    progress,
    kanjiMasteredSet,
    setKanjiStatus,
    recordUsedHint,
    updateGameRecords,
    recordStudyActivity,
  } = useApp();

  const [mode, setMode] = useState<KanjiMode>('free');

  // --- FREE PRACTICE STATE ---
  const [freeStrokes, setFreeStrokes] = useState<Stroke[]>([]);
  const [candidates, setCandidates] = useState<RecognitionCandidate[]>([]);
  const [selectedKanji, setSelectedKanji] = useState<KanjiItem>(ALL_KANJI[6] || ALL_KANJI[0]); // Default: 日 (013)
  const [guideKanji, setGuideKanji] = useState<KanjiItem | null>(ALL_KANJI[6] || ALL_KANJI[0]);
  const [showTrace, setShowTrace] = useState(false);
  const [showStrokeOrder, setShowStrokeOrder] = useState(false);
  const [onlineAssist, setOnlineAssist] = useState(false); // Offline KanjiVG default (fast & reliable)
  const [recognizing, setRecognizing] = useState(false);

  // --- QUIZ STATE ---
  const [quizScope, setQuizScope] = useState<QuizScope>('all');
  const [quizTopRule, setQuizTopRule] = useState<1 | 3>(3);
  const [quizStarted, setQuizStarted] = useState(false);
  const [quizDeck, setQuizDeck] = useState<KanjiItem[]>([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizStrokes, setQuizStrokes] = useState<Stroke[]>([]);
  const [quizResult, setQuizResult] = useState<{
    passed: boolean;
    rank: number | null;
    top5: RecognitionCandidate[];
  } | null>(null);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizHintLevel, setQuizHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [quizRevealGuide, setQuizRevealGuide] = useState(false);

  // --- LIST STATE ---
  const [listFilter, setListFilter] = useState<ListFilter>('all');
  const [listQuery, setListQuery] = useState('');

  const masteredCount = kanjiMasteredSet.size;
  const needsPracticeCount = ALL_KANJI.length - masteredCount;

  // Handle Free Mode stroke update (live offline preview + manual hybrid recognize)
  const handleFreeStrokesChange = (next: Stroke[]) => {
    setFreeStrokes(next);
    if (next.length === 0) {
      setCandidates([]);
      return;
    }
    // Instant lightweight offline preview on every completed stroke!
    const top5 = recognizeKanjiOffline(next, ALL_KANJI, KANJI_STROKES, 5);
    setCandidates(top5);
    if (top5[0]) {
      setSelectedKanji(top5[0].kanji);
    }
  };

  const handleFreeRecognize = async () => {
    if (freeStrokes.length === 0) return;
    setRecognizing(true);
    recordStudyActivity();
    try {
      const top5 = await recognizeKanjiHybrid(
        freeStrokes,
        300,
        ALL_KANJI,
        KANJI_STROKES,
        onlineAssist
      );
      setCandidates(top5);
      if (top5[0]) {
        setSelectedKanji(top5[0].kanji);
      }
    } finally {
      setRecognizing(false);
    }
  };

  const loadKanjiForTracing = (k: KanjiItem) => {
    setGuideKanji(k);
    setSelectedKanji(k);
    setFreeStrokes([]);
    setCandidates([]);
    setShowTrace(true);
    setShowStrokeOrder(true);
    setMode('free');
  };

  // --- QUIZ LOGIC ---
  const quizPool = useMemo(() => {
    if (quizScope === 'needs_practice') {
      const filtered = ALL_KANJI.filter((k) => !kanjiMasteredSet.has(k.id));
      return filtered.length > 0 ? filtered : ALL_KANJI;
    }
    if (quizScope === 'part1') {
      return ALL_KANJI.filter((k) => Number(k.id) <= 24);
    }
    if (quizScope === 'part2') {
      return ALL_KANJI.filter((k) => Number(k.id) >= 25);
    }
    return ALL_KANJI;
  }, [quizScope, kanjiMasteredSet]);

  const startQuiz = () => {
    const picked = shuffleArray(quizPool).slice(0, Math.min(10, quizPool.length));
    setQuizDeck(picked);
    setQuizIdx(0);
    setQuizStrokes([]);
    setQuizResult(null);
    setQuizStreak(0);
    setQuizCorrect(0);
    setQuizHintLevel(0);
    setQuizRevealGuide(false);
    setQuizStarted(true);
    recordStudyActivity();
  };

  const currentQuizKanji = quizDeck[quizIdx];
  const quizFinished = quizStarted && quizIdx >= quizDeck.length;

  const handleQuizCheck = async () => {
    if (!currentQuizKanji || quizStrokes.length === 0) return;
    setRecognizing(true);
    try {
      const top5 = await recognizeKanjiHybrid(
        quizStrokes,
        300,
        ALL_KANJI,
        KANJI_STROKES,
        onlineAssist
      );
      const foundIdx = top5.findIndex((c) => c.kanji.id === currentQuizKanji.id);
      const rank = foundIdx >= 0 ? foundIdx + 1 : null;
      const passed = rank !== null && rank <= quizTopRule;
      const usedHint = quizHintLevel > 0 || quizRevealGuide;

      setQuizResult({ passed, rank, top5 });
      setQuizRevealGuide(true);

      if (passed) {
        const nextStreak = quizStreak + 1;
        setQuizStreak(nextStreak);
        setQuizCorrect((c) => c + 1);
        if (usedHint) {
          recordUsedHint(`kanji-${currentQuizKanji.id}`, true);
          setKanjiStatus(currentQuizKanji.id, 'needs_practice');
        } else {
          setKanjiStatus(currentQuizKanji.id, 'practiced');
        }
        updateGameRecords((r) => ({
          ...r,
          kanjiQuizBestStreak: Math.max(r.kanjiQuizBestStreak || 0, nextStreak),
        }));
      } else {
        setQuizStreak(0);
        setKanjiStatus(currentQuizKanji.id, 'needs_practice');
      }
    } finally {
      setRecognizing(false);
    }
  };

  const handleQuizNext = () => {
    setQuizIdx((i) => i + 1);
    setQuizStrokes([]);
    setQuizResult(null);
    setQuizHintLevel(0);
    setQuizRevealGuide(false);
  };

  // --- LIST FILTERING ---
  const filteredList = useMemo(() => {
    const q = listQuery.trim();
    const qVi = stripVietnameseDiacritics(q);
    const qKana = katakanaToHiragana(q.toLowerCase());

    return ALL_KANJI.filter((k) => {
      const isMastered = kanjiMasteredSet.has(k.id);
      if (listFilter === 'practiced' && !isMastered) return false;
      if (listFilter === 'needs_practice' && isMastered) return false;
      if (!q) return true;

      const matchId = k.id.includes(q);
      const matchChar = k.char.includes(q);
      const matchMeaning = stripVietnameseDiacritics(k.meaning).includes(qVi);
      const matchKun = k.kun.some((r) => katakanaToHiragana(r).includes(qKana));
      const matchOn = k.on.some((r) => katakanaToHiragana(r).includes(qKana));
      const matchWords = k.words.some(
        (w) =>
          w.jp.includes(q) ||
          katakanaToHiragana(w.reading).includes(qKana) ||
          stripVietnameseDiacritics(w.vi).includes(qVi)
      );
      return matchId || matchChar || matchMeaning || matchKun || matchOn || matchWords;
    });
  }, [listFilter, listQuery, kanjiMasteredSet]);

  return (
    <div className="space-y-5">
      {/* Page Header + Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Luyện viết Kanji (007 – 054)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            <strong>{ALL_KANJI.length} chữ Hán</strong> · Đã thuộc viết{' '}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {masteredCount}/{ALL_KANJI.length}
            </strong>{' '}
            · Cần luyện thêm{' '}
            <strong className="text-amber-600 dark:text-amber-400">{needsPracticeCount}</strong>
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-xl p-1 bg-slate-200/70 dark:bg-slate-800 self-start gap-0.5">
          {[
            { id: 'free' as const, label: 'Viết tự do', icon: PenTool },
            { id: 'compounds' as const, label: `Cụm từ (${TOTAL_COMPOUNDS})`, icon: Layers },
            { id: 'quiz' as const, label: 'Thử thách viết', icon: HelpCircle },
            { id: 'list' as const, label: `48 Chữ`, icon: Grid },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === id
                  ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ==================== MODE 1: FREE PRACTICE & INSTANT LOOKUP ==================== */}
      {mode === 'free' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Drawing Pad + Top 5 Matches */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-extrabold text-sm text-slate-900 dark:text-white">
                    Bảng tập viết từng nét
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Vẽ chữ bất kỳ trong 48 chữ (007–054) để nhận diện tức thì
                  </p>
                </div>

                {/* Offline / Hybrid toggle */}
                <button
                  type="button"
                  onClick={() => setOnlineAssist((v) => !v)}
                  title={
                    onlineAssist
                      ? 'Đang bật hỗ trợ nhận diện online (Google Handwriting + KanjiVG)'
                      : 'Đang dùng nhận diện 100% offline (KanjiVG — siêu nhanh)'
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                    onlineAssist
                      ? 'border-indigo-400 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  {onlineAssist ? <Wifi size={12} /> : <WifiOff size={12} />}
                  <span>{onlineAssist ? 'Online+' : 'Offline'}</span>
                </button>
              </div>

              <KanjiCanvas
                strokes={freeStrokes}
                onChangeStrokes={handleFreeStrokesChange}
                guideTemplate={guideKanji ? KANJI_STROKES[guideKanji.char] : null}
                guideChar={guideKanji?.char}
                showTrace={showTrace}
                onToggleTrace={() => setShowTrace((v) => !v)}
                showStrokeOrder={showStrokeOrder}
                onToggleStrokeOrder={() => setShowStrokeOrder((v) => !v)}
                onRecognize={handleFreeRecognize}
                recognizing={recognizing}
                allowTraceAndHint={true}
              />

              {/* Top 5 Recognition Candidates */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                    <Sparkles size={13} className="text-teal-600 dark:text-teal-400" />
                    Top 5 chữ giống nhất (trong 48 chữ)
                  </span>
                  {candidates.length > 0 && (
                    <span className="text-[11px] text-slate-400">Bấm để đổi chữ</span>
                  )}
                </div>

                {candidates.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-3 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                    Vẽ ít nhất 1 nét lên khung ô vuông — kết quả Top 5 sẽ hiện ngay tại đây.
                  </p>
                ) : (
                  <div className="grid grid-cols-5 gap-1.5">
                    {candidates.map((cand, idx) => {
                      const active = selectedKanji.id === cand.kanji.id;
                      return (
                        <button
                          key={cand.kanji.id}
                          type="button"
                          onClick={() => {
                            setSelectedKanji(cand.kanji);
                            setGuideKanji(cand.kanji);
                          }}
                          className={`relative py-2 px-1 rounded-2xl border-2 flex flex-col items-center justify-center transition-all cursor-pointer ${
                            active
                              ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/80 shadow-xs'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 hover:border-teal-400'
                          }`}
                        >
                          {idx === 0 && (
                            <span className="absolute -top-2 px-1.5 rounded-full bg-teal-700 text-white text-[9px] font-extrabold">
                              #1
                            </span>
                          )}
                          <span className="font-jp text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-tight">
                            {cand.kanji.char}
                          </span>
                          <span className="font-mono text-[10px] font-bold text-teal-700 dark:text-teal-400 mt-0.5">
                            {cand.score}%
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Pick Strip to Practice/Trace Any Kanji */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Chọn nhanh chữ để xem bóng mờ / thứ tự nét:</span>
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  Xem cả 48 →
                </button>
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {ALL_KANJI.map((k) => {
                  const isGuide = guideKanji?.id === k.id;
                  const mastered = kanjiMasteredSet.has(k.id);
                  return (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => {
                        setGuideKanji(k);
                        setSelectedKanji(k);
                      }}
                      className={`shrink-0 w-10 h-11 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer ${
                        isGuide
                          ? 'border-teal-600 bg-teal-700 text-white'
                          : mastered
                            ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/25 text-slate-900 dark:text-white'
                            : 'border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 text-slate-900 dark:text-white'
                      }`}
                      title={`#${k.id} ${k.char} (${k.meaning})`}
                    >
                      <span className="font-jp text-base font-bold leading-none">{k.char}</span>
                      <span
                        className={`text-[9px] font-mono mt-0.5 ${
                          isGuide ? 'text-teal-100' : 'text-slate-400'
                        }`}
                      >
                        {k.id}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Recognized / Selected Kanji Detail + Kun/On + Vocab with Ruby */}
          <div className="lg:col-span-7">
            <KanjiDetailCard
              kanji={selectedKanji}
              onPracticeThis={(k) => loadKanjiForTracing(k)}
            />
          </div>
        </div>
      )}

      {/* ==================== MODE 1B: KANJI COMPOUNDS (79 TỪ GHÉP) ==================== */}
      {mode === 'compounds' && (
        <KanjiCompoundsSection onOpenKanjiPractice={(k) => loadKanjiForTracing(k)} />
      )}

      {/* ==================== MODE 2: HANDWRITING QUIZ ==================== */}
      {mode === 'quiz' && !quizStarted && (
        <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-sm">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Thử thách viết tay (Kanji Writing Quiz)
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Hệ thống ẩn mặt chữ Hán, chỉ gợi ý <strong>âm Kun/On</strong> và{' '}
              <strong>từ vựng tiếng Việt</strong>. Bạn vẽ chữ Hán vào khung để ghi điểm streak!
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">
                Phạm vi chữ Hán
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'all' as const, label: `Tất cả (${ALL_KANJI.length} chữ)` },
                  { id: 'needs_practice' as const, label: `Cần luyện thêm (${needsPracticeCount})` },
                  { id: 'part1' as const, label: 'Mục 007 – 024 (18 chữ)' },
                  { id: 'part2' as const, label: 'Mục 025 – 054 (30 chữ)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setQuizScope(opt.id)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                      quizScope === opt.id
                        ? 'border-teal-600 bg-teal-700 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">
                Độ khắt khe khi chấm nhận diện
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setQuizTopRule(3)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                    quizTopRule === 3
                      ? 'border-teal-600 bg-teal-700 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Dễ thở (Nằm trong Top 3)
                </button>
                <button
                  type="button"
                  onClick={() => setQuizTopRule(1)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                    quizTopRule === 1
                      ? 'border-teal-600 bg-teal-700 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Khó (Phải đứng Top #1)
                </button>
              </div>
            </div>
          </div>

          {progress.records.kanjiQuizBestStreak ? (
            <div className="text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 rounded-xl flex items-center gap-1.5">
              <Trophy size={14} />
              <span>Kỷ lục chuỗi viết đúng của bạn: {progress.records.kanjiQuizBestStreak} chữ liên tiếp</span>
            </div>
          ) : null}

          <button
            type="button"
            onClick={startQuiz}
            className="w-full h-12 rounded-2xl bg-teal-700 hover:bg-teal-600 text-white font-extrabold text-sm cursor-pointer transition-colors"
          >
            Bắt đầu thử thách ({Math.min(10, quizPool.length)} chữ)
          </button>
        </div>
      )}

      {mode === 'quiz' && quizStarted && quizFinished && (
        <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5 shadow-sm">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center">
            <Trophy size={28} />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Hoàn thành Thử thách viết Kanji!
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Bạn viết đúng <strong>{quizCorrect}/{quizDeck.length}</strong> chữ (
              {Math.round((quizCorrect / quizDeck.length) * 100)}%)
            </p>
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={startQuiz}
              className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer"
            >
              Chơi vòng mới
            </button>
            <button
              type="button"
              onClick={() => setQuizStarted(false)}
              className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm cursor-pointer"
            >
              Đổi cài đặt
            </button>
          </div>
        </div>
      )}

      {mode === 'quiz' && quizStarted && !quizFinished && currentQuizKanji && (
        <div className="max-w-2xl mx-auto space-y-4">
          {/* HUD */}
          <div className="flex items-center justify-between text-xs font-bold">
            <button
              type="button"
              onClick={() => setQuizStarted(false)}
              className="text-slate-500 hover:text-teal-700 cursor-pointer"
            >
              ← Thoát quiz
            </button>
            <div className="flex items-center gap-3">
              <span className="text-slate-500">
                Chữ {quizIdx + 1}/{quizDeck.length}
              </span>
              <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
                <Flame size={14} /> Streak: {quizStreak}
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300">
                Đúng: {quizCorrect}
              </span>
            </div>
          </div>

          {/* Prompt Card (Kanji Hidden!) */}
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 text-xs font-bold">
                Mã #{currentQuizKanji.id} · {currentQuizKanji.strokes} nét
              </span>
              <SpeakButton
                text={currentQuizKanji.words[0]?.reading || currentQuizKanji.kun[0] || currentQuizKanji.on[0]}
                size="sm"
                label="Nghe gợi ý"
              />
            </div>

            <div className="text-center space-y-1.5 py-1">
              <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                {currentQuizKanji.meaning}
              </div>
              {currentQuizKanji.words[0] && (
                <div className="text-sm text-teal-700 dark:text-teal-300 font-semibold">
                  Ví dụ: <span className="font-jp">{currentQuizKanji.words[0].reading}</span> (
                  {currentQuizKanji.words[0].vi})
                </div>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs">
                {currentQuizKanji.kun.length > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-jp font-bold">
                    Kun: {currentQuizKanji.kun.join('、')}
                  </span>
                )}
                {currentQuizKanji.on.length > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 font-jp font-bold">
                    On: {currentQuizKanji.on.join('、')}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Drawing Canvas */}
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            {(() => {
              const hintData = buildKanjiWriteHints(currentQuizKanji);
              return (
                <HintPanel
                  compact
                  level={quizHintLevel}
                  steps={hintData.steps}
                  commonMistake={quizResult && !quizResult.passed ? hintData.commonMistake : undefined}
                  isWrong={Boolean(quizResult && !quizResult.passed)}
                  answered={Boolean(quizResult)}
                  onNextHint={() => {
                    const next = (quizHintLevel < 3 ? quizHintLevel + 1 : 3) as 0 | 1 | 2 | 3;
                    setQuizHintLevel(next);
                    recordUsedHint(`kanji-${currentQuizKanji.id}`, true);
                    if (next === 3) {
                      setQuizRevealGuide(true);
                      setQuizStreak(0);
                    }
                  }}
                  onRevealAnswer={() => {
                    setQuizHintLevel(3);
                    setQuizRevealGuide(true);
                    setQuizStreak(0);
                    recordUsedHint(`kanji-${currentQuizKanji.id}`, true);
                  }}
                  revealLabel="Hiện chữ mẫu mờ"
                />
              );
            })()}

            <KanjiCanvas
              strokes={quizStrokes}
              onChangeStrokes={(s) => {
                if (!quizResult) setQuizStrokes(s);
              }}
              guideTemplate={
                quizRevealGuide || quizHintLevel >= 2
                  ? KANJI_STROKES[currentQuizKanji.char]
                  : null
              }
              guideChar={quizRevealGuide || quizHintLevel >= 3 ? currentQuizKanji.char : null}
              showTrace={quizRevealGuide || quizHintLevel >= 3}
              onToggleTrace={() => setQuizRevealGuide((v) => !v)}
              showStrokeOrder={quizRevealGuide || quizHintLevel >= 3}
              onToggleStrokeOrder={() => setQuizRevealGuide((v) => !v)}
              showNextStrokeOnly={!quizRevealGuide && quizHintLevel === 2}
              onRecognize={handleQuizCheck}
              recognizing={recognizing}
              allowTraceAndHint={quizRevealGuide || quizHintLevel >= 3}
            />

            {/* Quiz Evaluation Banner */}
            {quizResult && (
              <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div
                  className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
                    quizResult.passed
                      ? 'border-emerald-300 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/40'
                      : 'border-rose-300 bg-rose-50/80 dark:border-rose-800 dark:bg-rose-950/40'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {quizResult.passed ? (
                      <CheckCircle2 size={20} className="text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle size={20} className="text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div className="text-xs sm:text-sm space-y-1">
                      <div className="font-extrabold text-slate-900 dark:text-white">
                        {quizResult.passed
                          ? `Chính xác! Chữ「${currentQuizKanji.char}」đứng Top #${quizResult.rank}`
                          : `Chưa khớp lắm — Đáp án đúng là「${currentQuizKanji.char}」`}
                      </div>
                      <div className="text-slate-600 dark:text-slate-300">
                        Top nhận diện:{' '}
                        {quizResult.top5
                          .slice(0, 3)
                          .map((c) => `${c.kanji.char} (${c.score}%)`)
                          .join(' · ')}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleQuizNext}
                    className="h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <span>{quizIdx + 1 === quizDeck.length ? 'Xem kết quả' : 'Chữ tiếp'}</span>
                    <ArrowRight size={14} />
                  </button>
                </div>

                <KanjiDetailCard kanji={currentQuizKanji} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODE 3: 48 KANJI LIST & STATUS ==================== */}
      {mode === 'list' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={listQuery}
                onChange={(e) => setListQuery(e.target.value)}
                placeholder="Tìm Kanji, mã 007–054, âm Kun/On hoặc nghĩa tiếng Việt..."
                className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:border-teal-500"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all' as const, label: `Tất cả (${ALL_KANJI.length})` },
                { id: 'needs_practice' as const, label: `Cần luyện (${needsPracticeCount})` },
                { id: 'practiced' as const, label: `Đã thuộc (${masteredCount})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setListFilter(f.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    listFilter === f.id
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {filteredList.map((k) => {
              const mastered = kanjiMasteredSet.has(k.id);
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => loadKanjiForTracing(k)}
                  className={`group text-left rounded-2xl border p-3.5 transition-all hover:shadow-md hover:border-teal-500 cursor-pointer flex flex-col justify-between gap-2 ${
                    mastered
                      ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/35 dark:bg-emerald-950/20'
                      : 'border-amber-200 dark:border-amber-900/50 bg-amber-50/35 dark:bg-amber-950/15'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="font-bold text-slate-500">#{k.id}</span>
                    <span className="text-slate-400">{k.strokes} nét</span>
                  </div>

                  <div className="text-center font-jp text-4xl font-bold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors">
                    {k.char}
                  </div>

                  <div className="space-y-0.5 text-center">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {k.meaning}
                    </div>
                    <div className="font-jp text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {k.kun[0] || k.on[0]}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
