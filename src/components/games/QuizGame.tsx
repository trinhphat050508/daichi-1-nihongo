import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Flame, Timer, Trophy, XCircle, ArrowRight } from 'lucide-react';
import type { VocabItem } from '../../types';
import { ALL_VOCAB } from '../../data/loader';
import { useApp } from '../../context/AppContext';
import { RubyText } from '../RubyText';
import { SpeakButton } from '../SpeakButton';
import { HintPanel } from '../HintPanel';
import { buildVocabHints } from '../../utils/hints';
import { shuffleArray } from '../../utils/japanese';

interface QuizGameProps {
  words: VocabItem[];
  onExit: () => void;
}

type Direction = 'jp-vi' | 'vi-jp';
type TimerOption = 0 | 10 | 15;

interface QuizQuestion {
  target: VocabItem;
  options: VocabItem[];
}

function buildQuestions(pool: VocabItem[], count: number): QuizQuestion[] {
  const picked = shuffleArray(pool).slice(0, Math.min(count, pool.length));
  const distractorPool = pool.length >= 8 ? pool : ALL_VOCAB;

  return picked.map((target) => {
    const distractors = shuffleArray(
      distractorPool.filter((w) => w.id !== target.id && w.vi !== target.vi && w.jp !== target.jp)
    ).slice(0, 3);
    return {
      target,
      options: shuffleArray([target, ...distractors]),
    };
  });
}

export const QuizGame: React.FC<QuizGameProps> = ({ words, onExit }) => {
  const { updateGameRecords, markReview, recordUsedHint, recordStudyActivity } = useApp();

  const [direction, setDirection] = useState<Direction>('jp-vi');
  const [timerSec, setTimerSec] = useState<TimerOption>(15);
  const [roundSize, setRoundSize] = useState<number>(15);
  const [started, setStarted] = useState(false);

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number>(15);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedWords, setMissedWords] = useState<VocabItem[]>([]);

  const current = questions[qIndex];
  const answered = selectedId !== null || timedOut;
  const finished = started && qIndex >= questions.length;

  const startQuiz = () => {
    const built = buildQuestions(words, roundSize);
    setQuestions(built);
    setQIndex(0);
    setSelectedId(null);
    setTimedOut(false);
    setTimeLeft(timerSec);
    setHintLevel(0);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setCorrectCount(0);
    setMissedWords([]);
    setStarted(true);
    recordStudyActivity();
  };

  const handleAnswer = useCallback(
    (optionId: string | null) => {
      if (answered || !current) return;
      if (optionId === null) {
        setTimedOut(true);
      } else {
        setSelectedId(optionId);
      }

      const isCorrect = optionId === current.target.id;
      const usedHint = hintLevel > 0;
      if (isCorrect) {
        const nextStreak = streak + 1;
        const speedBonus = timerSec > 0 ? Math.ceil(timeLeft * 2) : 0;
        const base = 100 + Math.min(nextStreak * 15, 90) + speedBonus;
        const gained = usedHint ? Math.round(base * 0.6) : base;
        const nextScore = score + gained;
        setScore(nextScore);
        setStreak(nextStreak);
        setCorrectCount((c) => c + 1);
        const nextBest = Math.max(bestStreak, nextStreak);
        setBestStreak(nextBest);
        if (usedHint) {
          recordUsedHint(current.target.id, true);
          markReview(current.target.id, true);
        }
        updateGameRecords((r) => ({
          ...r,
          quizBestScore: Math.max(r.quizBestScore, nextScore),
          quizBestStreak: Math.max(r.quizBestStreak, nextBest),
        }));
      } else {
        setStreak(0);
        setMissedWords((prev) => [...prev, current.target]);
        markReview(current.target.id, true);
      }
    },
    [answered, current, hintLevel, streak, timerSec, timeLeft, score, bestStreak, updateGameRecords, markReview, recordUsedHint]
  );

  // Countdown timer
  useEffect(() => {
    if (!started || finished || answered || timerSec === 0) return;
    if (timeLeft <= 0) {
      handleAnswer(null);
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [started, finished, answered, timerSec, timeLeft, handleAnswer]);

  const handleNext = useCallback(() => {
    setQIndex((i) => i + 1);
    setSelectedId(null);
    setTimedOut(false);
    setHintLevel(0);
    setTimeLeft(timerSec);
  }, [timerSec]);

  // Keyboard shortcuts 1-4 and Enter
  useEffect(() => {
    if (!started || finished || !current) return;
    const onKey = (e: KeyboardEvent) => {
      if (!answered && ['1', '2', '3', '4'].includes(e.key)) {
        const opt = current.options[Number(e.key) - 1];
        if (opt) handleAnswer(opt.id);
      } else if (answered && (e.key === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started, finished, current, answered, handleAnswer, handleNext]);

  // Config Screen before start
  if (!started) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Cài đặt Trắc nghiệm phản xạ
          </h2>
          <button
            type="button"
            onClick={onExit}
            className="text-xs font-bold text-slate-500 hover:text-teal-700 cursor-pointer"
          >
            ← Quay lại
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1.5">Chiều hỏi đáp</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'jp-vi' as const, label: 'Tiếng Nhật → Việt' },
                { id: 'vi-jp' as const, label: 'Tiếng Việt → Nhật' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDirection(opt.id)}
                  className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                    direction === opt.id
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
              Đồng hồ đếm ngược mỗi câu
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { val: 0 as const, label: 'Tắt' },
                { val: 10 as const, label: '10 giây' },
                { val: 15 as const, label: '15 giây' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setTimerSec(opt.val)}
                  className={`py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                    timerSec === opt.val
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
              Số câu hỏi (tối đa {words.length} từ trong phạm vi)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[10, 15, 25].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setRoundSize(cnt)}
                  className={`py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                    roundSize === cnt
                      ? 'border-teal-600 bg-teal-700 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {Math.min(cnt, words.length)} câu
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={startQuiz}
          className="w-full h-12 rounded-2xl bg-teal-700 hover:bg-teal-600 text-white font-extrabold text-sm shadow-sm cursor-pointer transition-colors"
        >
          Bắt đầu thi ngay
        </button>
      </div>
    );
  }

  // Results Screen
  if (finished) {
    const accuracy = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5 shadow-sm">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
            <Trophy size={28} />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Kết quả Trắc nghiệm
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Đúng {correctCount}/{questions.length} câu ({accuracy}%)
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="p-3 rounded-2xl bg-teal-50 dark:bg-teal-950/50">
            <div className="text-xl font-extrabold text-teal-700 dark:text-teal-300">{score}</div>
            <div className="text-[11px] font-semibold text-slate-500">Điểm số</div>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50">
            <div className="text-xl font-extrabold text-amber-700 dark:text-amber-300">
              {bestStreak}
            </div>
            <div className="text-[11px] font-semibold text-slate-500">Chuỗi đúng</div>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50">
            <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
              {accuracy}%
            </div>
            <div className="text-[11px] font-semibold text-slate-500">Chính xác</div>
          </div>
        </div>

        {missedWords.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-amber-700 dark:text-amber-400">
              Đã tự động lưu {missedWords.length} từ sai vào danh sách "Cần ôn lại":
            </div>
            <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
              {missedWords.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 text-xs"
                >
                  <div>
                    <RubyText html={w.ruby} forceFurigana={true} className="text-sm font-bold mr-2" />
                    <span className="text-slate-600 dark:text-slate-300">{w.vi}</span>
                  </div>
                  <SpeakButton text={w.reading || w.jp} size="sm" />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={startQuiz}
            className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer"
          >
            Chơi ván mới
          </button>
          <button
            type="button"
            onClick={onExit}
            className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm cursor-pointer"
          >
            Thoát
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-4">
      {/* HUD */}
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 text-slate-500 hover:text-teal-700 cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Thoát</span>
        </button>

        <div className="flex items-center gap-3">
          <span className="text-slate-500">
            Câu {qIndex + 1}/{questions.length}
          </span>
          <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
            <Flame size={14} /> {streak}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-mono">
            {score} đ
          </span>
        </div>
      </div>

      {/* Timer Bar */}
      {timerSec > 0 && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Timer size={12} /> Thời gian
            </span>
            <span className={timeLeft <= 4 ? 'text-rose-600 font-bold' : 'text-slate-500'}>
              {timeLeft}s
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                timeLeft <= 4 ? 'bg-rose-500' : 'bg-teal-600 dark:bg-teal-400'
              }`}
              style={{ width: `${(timeLeft / timerSec) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Prompt Card */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-3 shadow-xs">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-mono">
            Bài {current.target.lesson} · {current.target.pos}
          </span>
          {direction === 'jp-vi' && (
            <SpeakButton text={current.target.reading || current.target.jp} size="sm" />
          )}
        </div>

        <div className="py-3">
          {direction === 'jp-vi' ? (
            <div className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white jp-line">
              <RubyText html={current.target.ruby} interactive={answered} />
            </div>
          ) : (
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {current.target.vi}
            </div>
          )}
        </div>
      </div>

      {/* Progressive 3-Level HintPanel */}
      {(() => {
        const hintData = buildVocabHints(current.target, direction);
        return (
          <HintPanel
            compact
            level={hintLevel}
            steps={hintData.steps}
            commonMistake={hintData.commonMistake}
            isWrong={answered && selectedId !== current.target.id}
            answered={answered}
            onNextHint={() => {
              setHintLevel((h) => (h < 3 ? ((h + 1) as 1 | 2 | 3) : 3));
              recordUsedHint(current.target.id, true);
            }}
            onRevealAnswer={() => {
              recordUsedHint(current.target.id, true);
              handleAnswer(null);
            }}
          />
        );
      })()}

      {/* 4 Options */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {current.options.map((opt, idx) => {
          const isTarget = opt.id === current.target.id;
          const isChosen = selectedId === opt.id;
          let style =
            'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-400 text-slate-800 dark:text-slate-100';

          if (answered) {
            if (isTarget) {
              style =
                'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200';
            } else if (isChosen) {
              style =
                'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-200';
            } else {
              style =
                'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 opacity-55';
            }
          }

          return (
            <button
              key={opt.id}
              type="button"
              disabled={answered}
              onClick={() => handleAnswer(opt.id)}
              className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-2 ${
                answered ? 'cursor-default' : 'cursor-pointer'
              } ${style}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                  {idx + 1}
                </span>
                <div className="min-w-0 font-semibold text-sm sm:text-base">
                  {direction === 'jp-vi' ? (
                    <span className="leading-snug block">{opt.vi}</span>
                  ) : (
                    <RubyText html={opt.ruby} interactive={answered} className="text-lg jp-line" />
                  )}
                </div>
              </div>
              {answered && isTarget && <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />}
              {answered && isChosen && !isTarget && (
                <XCircle size={18} className="text-rose-600 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Feedback & Next */}
      {answered && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80">
          <div className="text-xs sm:text-sm font-semibold">
            {selectedId === current.target.id ? (
              hintLevel > 0 ? (
                <span className="text-amber-700 dark:text-amber-300">
                  Đúng (có gợi ý) — Đã đưa vào "Nên ôn lại".
                </span>
              ) : (
                <span className="text-emerald-700 dark:text-emerald-400">Chính xác! Điểm tối đa.</span>
              )
            ) : timedOut ? (
              <span className="text-rose-600 dark:text-rose-400">
                Hết giờ! Đã thêm vào danh sách Cần ôn lại.
              </span>
            ) : (
              <span className="text-rose-600 dark:text-rose-400">
                Chưa đúng — Đã thêm vào danh sách Cần ôn lại.
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold cursor-pointer shrink-0"
          >
            <span>{qIndex + 1 === questions.length ? 'Xem kết quả' : 'Câu tiếp'}</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
};
