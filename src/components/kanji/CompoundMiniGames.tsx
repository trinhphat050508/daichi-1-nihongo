import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flame,
  HelpCircle,
  Keyboard,
  Lightbulb,
  Puzzle,
  RotateCcw,
  SkipForward,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { KanjiCompoundItem } from '../../types';
import { ALL_COMPOUNDS } from '../../data/loader';
import { useApp } from '../../context/AppContext';
import { RubyText } from '../RubyText';
import { SpeakButton } from '../SpeakButton';
import { JapaneseInput } from '../JapaneseInput';
import { HintPanel } from '../HintPanel';
import { buildCompoundHints } from '../../utils/hints';
import { convertRomajiToKana } from '../../utils/ime';
import { normalizeKanaInput, shuffleArray } from '../../utils/japanese';
import { speakJapanese } from '../../utils/speech';

export type CompoundGameType = 'match' | 'quiz' | 'typing';

interface CompoundMiniGamesProps {
  gameType: CompoundGameType;
  pool: KanjiCompoundItem[];
  onExit: () => void;
}

function normalizeRomajiInput(str: string): string {
  return str
    .trim()
    .toLowerCase()
    .replace(/[\s\-_']/g, '')
    .replace(/ō/g, 'ou')
    .replace(/ū/g, 'uu')
    .replace(/si/g, 'shi')
    .replace(/ti/g, 'chi')
    .replace(/tu/g, 'tsu')
    .replace(/zi/g, 'ji');
}

function isReadingOrRomajiMatch(input: string, item: KanjiCompoundItem): boolean {
  const kanaNorm = normalizeKanaInput(input);
  if (kanaNorm && kanaNorm === normalizeKanaInput(item.reading)) return true;

  const romNorm = normalizeRomajiInput(input);
  if (!romNorm) return false;
  const targetRom = normalizeRomajiInput(item.romaji);
  if (romNorm === targetRom) return true;
  // Also accept simplified long-vowel forms (ou -> o, uu -> u, oo -> o) for beginner-friendliness
  const simpInput = romNorm.replace(/ou/g, 'o').replace(/uu/g, 'u').replace(/oo/g, 'o');
  const simpTarget = targetRom.replace(/ou/g, 'o').replace(/uu/g, 'u').replace(/oo/g, 'o');
  return simpInput === simpTarget;
}

// ==================== GAME 1: GHÉP 2 CHỮ HÁN ====================
const KanjiMatchGame: React.FC<{ pool: KanjiCompoundItem[]; onExit: () => void }> = ({
  pool,
  onExit,
}) => {
  const { progress, updateGameRecords, markCompoundReview, recordStudyActivity } = useApp();

  // Strictly 2-Kanji compounds (exactly 2 distinct Kanji components)
  const twoKanjiPool = useMemo(() => {
    const filterTwo = (arr: KanjiCompoundItem[]) =>
      arr.filter(
        (c) =>
          c.components.length === 2 &&
          c.jp.length === 2 &&
          c.components[0].char !== '々' &&
          c.components[1].char !== '々'
      );
    const local = filterTwo(pool);
    return local.length >= 4 ? local : filterTwo(ALL_COMPOUNDS);
  }, [pool]);

  const allKanjiChars = useMemo(() => {
    const s = new Set<string>();
    for (const c of ALL_COMPOUNDS) {
      for (const comp of c.components) {
        if (comp.char !== '々' && /[\u4E00-\u9FAF]/.test(comp.char)) s.add(comp.char);
      }
    }
    return Array.from(s);
  }, []);

  const buildDeck = () => {
    const picked = shuffleArray(twoKanjiPool).slice(0, Math.min(10, twoKanjiPool.length));
    return picked.map((item) => {
      const c1 = item.components[0].char;
      const c2 = item.components[1].char;
      const distractors = shuffleArray(allKanjiChars.filter((ch) => ch !== c1 && ch !== c2)).slice(0, 6);
      // Keep tiles unique (if c1 === c2 like 々 wouldn't happen here; handle anyway)
      const tiles = shuffleArray(Array.from(new Set([c1, c2, ...distractors])));
      return { item, tiles };
    });
  };

  const [deck, setDeck] = useState(buildDeck);
  const [idx, setIdx] = useState(0);
  const [slots, setSlots] = useState<string[]>([]);
  const [checked, setChecked] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const cur = deck[idx];
  const finished = idx >= deck.length;

  const restart = () => {
    setDeck(buildDeck());
    setIdx(0);
    setSlots([]);
    setChecked('idle');
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    recordStudyActivity();
  };

  const handlePickTile = (ch: string) => {
    if (checked !== 'idle' || slots.length >= 2 || !cur) return;
    const nextSlots = [...slots, ch];
    setSlots(nextSlots);

    if (nextSlots.length === 2) {
      const target = cur.item.components[0].char + cur.item.components[1].char;
      const formed = nextSlots[0] + nextSlots[1];
      recordStudyActivity();
      if (formed === target) {
        const nextStreak = streak + 1;
        const nextScore = score + 100 + Math.min(nextStreak * 15, 75);
        setChecked('correct');
        setScore(nextScore);
        setStreak(nextStreak);
        setCorrectCount((c) => c + 1);
        speakJapanese(cur.item.reading, progress.settings.speechRate);
        updateGameRecords((r) => ({
          ...r,
          compoundMatchBestScore: Math.max(r.compoundMatchBestScore || 0, nextScore),
        }));
      } else {
        setChecked('wrong');
        setStreak(0);
        markCompoundReview(cur.item.id, true);
      }
    }
  };

  const handleNext = () => {
    setIdx((i) => i + 1);
    setSlots([]);
    setChecked('idle');
  };

  if (finished) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center">
          <Trophy size={28} />
        </div>
        <div>
          <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Hoàn thành Ghép 2 chữ Hán!
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Ghép đúng <strong>{correctCount}/{deck.length}</strong> cụm từ · <strong>{score} điểm</strong>
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={restart}
            className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <RotateCcw size={15} /> Chơi vòng mới
          </button>
          <button
            type="button"
            onClick={onExit}
            className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm cursor-pointer"
          >
            Quay lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between text-xs font-bold">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 text-slate-500 hover:text-teal-700 cursor-pointer"
        >
          <ArrowLeft size={15} /> Quay lại danh sách
        </button>
        <div className="flex items-center gap-3">
          <span className="text-slate-500">
            Câu {idx + 1}/{deck.length}
          </span>
          <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
            <Flame size={14} /> {streak}
          </span>
          <span className="px-2.5 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-mono">
            {score} đ
          </span>
        </div>
      </div>

      {/* Prompt */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 text-xs font-bold">
            <Puzzle size={13} /> Ghép 2 chữ Hán
          </span>
          <SpeakButton text={cur.item.reading} size="sm" label="Nghe gợi ý" />
        </div>

        <div className="py-1 space-y-1">
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {cur.item.vi}
          </div>
          <div className="font-jp text-base font-bold text-teal-700 dark:text-teal-300">
            {cur.item.reading}{' '}
            <span className="font-mono text-xs text-slate-400 font-normal">({cur.item.romaji})</span>
          </div>
        </div>

        {/* 2 Slots */}
        <div className="flex items-center justify-center gap-3 pt-2">
          {[0, 1].map((slotIdx) => (
            <button
              key={slotIdx}
              type="button"
              disabled={checked !== 'idle' || !slots[slotIdx]}
              onClick={() => setSlots((prev) => prev.filter((_, i) => i !== slotIdx))}
              className={`w-20 h-20 rounded-2xl border-2 flex items-center justify-center font-jp text-4xl font-bold transition-all ${
                checked === 'correct'
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : checked === 'wrong'
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                    : slots[slotIdx]
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-slate-900 dark:text-white cursor-pointer'
                      : 'border-dashed border-slate-300 dark:border-slate-700 text-slate-300 dark:text-slate-600'
              }`}
              title={slots[slotIdx] ? 'Bấm để bỏ chữ này' : 'Ô trống'}
            >
              {slots[slotIdx] || '?'}
            </button>
          ))}
        </div>
      </div>

      {/* 8 Kanji Candidate Tiles */}
      <div className="grid grid-cols-4 gap-2.5">
        {cur.tiles.map((ch) => {
          const used = slots.includes(ch);
          return (
            <button
              key={ch}
              type="button"
              disabled={checked !== 'idle' || used}
              onClick={() => handlePickTile(ch)}
              className={`h-16 rounded-2xl border-2 font-jp text-3xl font-bold transition-all ${
                used
                  ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/40 text-slate-300 dark:text-slate-600 cursor-not-allowed'
                  : checked !== 'idle'
                    ? 'border-slate-200 dark:border-slate-800 opacity-50 cursor-default'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-500 hover:bg-teal-50/50 dark:hover:bg-teal-950/40 text-slate-900 dark:text-white cursor-pointer'
              }`}
            >
              {ch}
            </button>
          );
        })}
      </div>

      {checked !== 'idle' && (
        <div className="rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-4 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm">
            {checked === 'correct' ? (
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{checked === 'correct' ? 'Chính xác!' : 'Chưa đúng — Đáp án:'}</span>
                <RubyText html={cur.item.ruby} forceFurigana={true} className="text-lg jp-line" />
              </div>
              {cur.item.specialNote && (
                <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                  ⚡ {cur.item.specialNote}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <span>{idx + 1 === deck.length ? 'Kết quả' : 'Câu tiếp'}</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
};

// ==================== GAME 2: TRẮC NGHIỆM CÁCH ĐỌC CHUẨN (BẪY BIẾN ÂM) ====================
const CompoundReadingQuiz: React.FC<{ pool: KanjiCompoundItem[]; onExit: () => void }> = ({
  pool,
  onExit,
}) => {
  const { progress, updateGameRecords, markCompoundReview, recordUsedHint, recordStudyActivity } = useApp();

  const buildQuestions = () => {
    const src = pool.length >= 4 ? pool : ALL_COMPOUNDS;
    const picked = shuffleArray(src).slice(0, Math.min(12, src.length));
    return picked.map((item) => {
      const traps = item.trapReadings.filter((t) => t !== item.reading).slice(0, 3);
      return {
        item,
        options: shuffleArray([item.reading, ...traps]),
      };
    });
  };

  const [questions, setQuestions] = useState(buildQuestions);
  const [idx, setIdx] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const cur = questions[idx];
  const finished = idx >= questions.length;

  const restart = () => {
    setQuestions(buildQuestions());
    setIdx(0);
    setChosen(null);
    setHintLevel(0);
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    recordStudyActivity();
  };

  const handleChoose = (opt: string) => {
    if (chosen !== null || !cur) return;
    setChosen(opt);
    recordStudyActivity();
    if (opt === cur.item.reading) {
      const usedHint = hintLevel > 0;
      const nextStreak = streak + 1;
      const nextScore = score + (usedHint ? 60 : 100) + Math.min(nextStreak * 15, 75);
      setScore(nextScore);
      setStreak(nextStreak);
      setCorrectCount((c) => c + 1);
      if (usedHint) {
        recordUsedHint(cur.item.id, true);
        markCompoundReview(cur.item.id, true);
      }
      speakJapanese(cur.item.reading, progress.settings.speechRate);
      updateGameRecords((r) => ({
        ...r,
        compoundQuizBestScore: Math.max(r.compoundQuizBestScore || 0, nextScore),
      }));
    } else {
      setStreak(0);
      markCompoundReview(cur.item.id, true);
    }
  };

  if (finished) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
          <Trophy size={28} />
        </div>
        <div>
          <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Hoàn thành Trắc nghiệm cách đọc!
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Đúng <strong>{correctCount}/{questions.length}</strong> câu · <strong>{score} điểm</strong>
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={restart}
            className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <RotateCcw size={15} /> Chơi vòng mới
          </button>
          <button
            type="button"
            onClick={onExit}
            className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm cursor-pointer"
          >
            Quay lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between text-xs font-bold">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 text-slate-500 hover:text-teal-700 cursor-pointer"
        >
          <ArrowLeft size={15} /> Quay lại danh sách
        </button>
        <div className="flex items-center gap-3">
          <span className="text-slate-500">
            Câu {idx + 1}/{questions.length}
          </span>
          <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
            <Flame size={14} /> {streak}
          </span>
          <span className="px-2.5 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-mono">
            {score} đ
          </span>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-2.5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 text-xs font-bold">
            <HelpCircle size={13} /> Chọn cách đọc đúng
          </span>
          {chosen && <SpeakButton text={cur.item.reading} size="sm" />}
        </div>

        <div className="py-3 space-y-1.5">
          <div className="text-4xl sm:text-5xl font-bold text-slate-900 dark:text-white jp-line">
            <RubyText
              html={cur.item.ruby}
              forceFurigana={chosen !== null}
              interactive={chosen !== null}
            />
          </div>
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">{cur.item.vi}</p>
        </div>
      </div>

      {/* Progressive 3-Level HintPanel */}
      {(() => {
        const hintData = buildCompoundHints(cur.item);
        return (
          <HintPanel
            compact
            level={hintLevel}
            steps={hintData.steps}
            commonMistake={chosen !== null && chosen !== cur.item.reading ? hintData.commonMistake : undefined}
            isWrong={chosen !== null && chosen !== cur.item.reading}
            answered={chosen !== null}
            onNextHint={() => {
              setHintLevel((h) => (h < 3 ? ((h + 1) as 1 | 2 | 3) : 3));
              recordUsedHint(cur.item.id, true);
            }}
            onRevealAnswer={() => {
              recordUsedHint(cur.item.id, true);
              markCompoundReview(cur.item.id, true);
              setChosen('__revealed__');
              setStreak(0);
              speakJapanese(cur.item.reading, progress.settings.speechRate);
            }}
          />
        );
      })()}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {cur.options.map((opt) => {
          const isAnswer = opt === cur.item.reading;
          const isChosen = chosen === opt;
          let cls =
            'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-400';
          if (chosen !== null) {
            if (isAnswer) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60';
            else if (isChosen) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/60';
            else cls = 'border-slate-200 dark:border-slate-800 opacity-50';
          }
          return (
            <button
              key={opt}
              type="button"
              disabled={chosen !== null}
              onClick={() => handleChoose(opt)}
              className={`h-14 px-4 rounded-2xl border-2 font-jp text-lg font-bold flex items-center justify-between gap-2 transition-all ${
                chosen ? 'cursor-default' : 'cursor-pointer'
              } ${cls}`}
            >
              <span>{opt}</span>
              {chosen && isAnswer && <CheckCircle2 size={18} className="text-emerald-600" />}
              {chosen && isChosen && !isAnswer && <XCircle size={18} className="text-rose-600" />}
            </button>
          );
        })}
      </div>

      {chosen !== null && (
        <div className="rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-4 flex items-center justify-between gap-3">
          <div className="text-xs sm:text-sm space-y-0.5">
            <div className="font-bold text-slate-900 dark:text-white">
              {chosen === cur.item.reading
                ? hintLevel > 0
                  ? `Đúng (có gợi ý): ${cur.item.reading} (${cur.item.romaji})`
                  : `Chính xác! ${cur.item.reading} (${cur.item.romaji})`
                : `Đáp án đúng là「${cur.item.reading}」(${cur.item.romaji})`}
            </div>
            {cur.item.specialNote && (
              <p className="text-xs text-amber-700 dark:text-amber-300">⚡ {cur.item.specialNote}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setIdx((i) => i + 1);
              setChosen(null);
              setHintLevel(0);
            }}
            className="h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <span>{idx + 1 === questions.length ? 'Kết quả' : 'Câu tiếp'}</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
};

// ==================== GAME 3: GÕ CÁCH ĐỌC (HIRAGANA / ROMAJI) ====================
const CompoundTypingGame: React.FC<{ pool: KanjiCompoundItem[]; onExit: () => void }> = ({
  pool,
  onExit,
}) => {
  const { progress, updateGameRecords, markCompoundReview, recordUsedHint, recordStudyActivity } = useApp();

  const buildDeck = () => {
    const src = pool.length >= 1 ? pool : ALL_COMPOUNDS;
    return shuffleArray(src).slice(0, Math.min(12, src.length));
  };

  const [deck, setDeck] = useState(buildDeck);
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'correct' | 'wrong' | 'revealed'>('idle');
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const cur = deck[idx];
  const finished = idx >= deck.length;

  const restart = () => {
    setDeck(buildDeck());
    setIdx(0);
    setInput('');
    setStatus('idle');
    setHintLevel(0);
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    recordStudyActivity();
  };

  const handleNext = () => {
    setIdx((i) => i + 1);
    setInput('');
    setStatus('idle');
    setHintLevel(0);
    window.setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cur) return;
    if (status === 'correct' || status === 'revealed') {
      handleNext();
      return;
    }
    if (!input.trim()) return;
    recordStudyActivity();

    const finalized = convertRomajiToKana(input, 'hiragana', true);
    if (isReadingOrRomajiMatch(finalized, cur) || isReadingOrRomajiMatch(input, cur)) {
      const usedHint = hintLevel > 0;
      const nextStreak = streak + 1;
      const nextScore = score + (usedHint ? 60 : 100) + Math.min(nextStreak * 10, 60);
      setScore(nextScore);
      setStreak(nextStreak);
      setCorrectCount((c) => c + 1);
      setStatus('correct');
      if (usedHint) {
        recordUsedHint(cur.id, true);
        markCompoundReview(cur.id, true);
      }
      speakJapanese(cur.reading, progress.settings.speechRate);
      updateGameRecords((r) => ({
        ...r,
        compoundTypingBestScore: Math.max(r.compoundTypingBestScore || 0, nextScore),
      }));
    } else {
      setStatus('wrong');
      setStreak(0);
    }
  };

  if (finished) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center">
          <Trophy size={28} />
        </div>
        <div>
          <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Hoàn thành Gõ cách đọc cụm Kanji!
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Gõ đúng <strong>{correctCount}/{deck.length}</strong> cụm từ · <strong>{score} điểm</strong>
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={restart}
            className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <RotateCcw size={15} /> Chơi vòng mới
          </button>
          <button
            type="button"
            onClick={onExit}
            className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm cursor-pointer"
          >
            Quay lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between text-xs font-bold">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 text-slate-500 hover:text-teal-700 cursor-pointer"
        >
          <ArrowLeft size={15} /> Quay lại danh sách
        </button>
        <div className="flex items-center gap-3">
          <span className="text-slate-500">
            Từ {idx + 1}/{deck.length}
          </span>
          <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
            <Flame size={14} /> {streak}
          </span>
          <span className="px-2.5 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-mono">
            {score} đ
          </span>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-2.5 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-xs font-bold">
            <Keyboard size={13} /> Gõ Hiragana hoặc Romaji
          </span>
          {(status === 'correct' || status === 'revealed') && (
            <SpeakButton text={cur.reading} size="sm" />
          )}
        </div>

        <div className="py-3 space-y-1.5">
          <div className="text-4xl sm:text-5xl font-bold text-slate-900 dark:text-white jp-line">
            <RubyText
              html={cur.ruby}
              forceFurigana={status === 'correct' || status === 'revealed'}
              interactive={status === 'correct' || status === 'revealed'}
            />
          </div>
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">{cur.vi}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <JapaneseInput
          inputRef={inputRef}
          value={input}
          onChange={(val) => {
            setInput(val);
            if (status === 'wrong') setStatus('idle');
          }}
          disabled={status === 'correct' || status === 'revealed'}
          defaultMode="hiragana"
          enableKanjiConvert={false}
          showModeSwitch={true}
          showVirtualKeyboardButton={true}
          placeholder="Gõ gakkou → がっこう (hoặc chuyển A để gõ Romaji)..."
          onAudioShortcut={() => speakJapanese(cur.reading, progress.settings.speechRate)}
          inputClassName={`text-center text-xl font-bold h-14 ${
            status === 'correct'
              ? '!border-emerald-500 !text-emerald-700 dark:!text-emerald-300'
              : status === 'wrong'
                ? '!border-rose-500 !text-rose-700 dark:!text-rose-300'
                : ''
          }`}
        />

        {status === 'wrong' && (
          <p className="text-center text-xs font-bold text-rose-600 dark:text-rose-400">
            Chưa khớp! Kiểm tra trường âm/xúc âm hoặc mở gợi ý bên dưới.
          </p>
        )}

        {status === 'correct' || status === 'revealed' ? (
          <div className="rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-3.5 flex items-center justify-between gap-3">
            <div className="text-xs sm:text-sm space-y-0.5">
              <div className="font-bold text-slate-900 dark:text-white">
                {status === 'correct' ? 'Chính xác! ' : 'Đáp án: '}
                <span className="font-jp text-teal-700 dark:text-teal-300">{cur.reading}</span>{' '}
                <span className="font-mono text-xs text-slate-500">({cur.romaji})</span>
              </div>
              {cur.specialNote && (
                <p className="text-xs text-amber-700 dark:text-amber-300">⚡ {cur.specialNote}</p>
              )}
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <span>{idx + 1 === deck.length ? 'Kết quả' : 'Từ tiếp'}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer"
            >
              Kiểm tra (Enter)
            </button>
            {(() => {
              const hintData = buildCompoundHints(cur);
              return (
                <HintPanel
                  compact
                  level={hintLevel}
                  steps={hintData.steps}
                  commonMistake={hintData.commonMistake}
                  isWrong={status === 'wrong'}
                  answered={false}
                  onNextHint={() => {
                    setHintLevel((h) => (h < 3 ? ((h + 1) as 1 | 2 | 3) : 3));
                    recordUsedHint(cur.id, true);
                  }}
                  onRevealAnswer={() => {
                    setStatus('revealed');
                    setStreak(0);
                    recordUsedHint(cur.id, true);
                    markCompoundReview(cur.id, true);
                    speakJapanese(cur.reading, progress.settings.speechRate);
                  }}
                />
              );
            })()}
          </div>
        )}
      </form>
    </div>
  );
};

export const CompoundMiniGames: React.FC<CompoundMiniGamesProps> = ({
  gameType,
  pool,
  onExit,
}) => {
  if (gameType === 'match') return <KanjiMatchGame pool={pool} onExit={onExit} />;
  if (gameType === 'quiz') return <CompoundReadingQuiz pool={pool} onExit={onExit} />;
  return <CompoundTypingGame pool={pool} onExit={onExit} />;
};
