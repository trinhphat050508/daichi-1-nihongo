import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  Flag,
  RotateCw,
  Shuffle,
  ArrowLeftRight,
  Trophy,
} from 'lucide-react';
import type { VocabItem } from '../../types';
import { useApp } from '../../context/AppContext';
import { RubyText } from '../RubyText';
import { SpeakButton } from '../SpeakButton';
import { HintPanel } from '../HintPanel';
import { buildVocabHints } from '../../utils/hints';
import { shuffleArray } from '../../utils/japanese';
import { speakJapanese } from '../../utils/speech';

interface FlashcardGameProps {
  words: VocabItem[];
  onExit: () => void;
}

export const FlashcardGame: React.FC<FlashcardGameProps> = ({ words, onExit }) => {
  const { progress, markMastered, markReview, recordUsedHint } = useApp();
  const [deck, setDeck] = useState<VocabItem[]>(() => shuffleArray(words));
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [localFurigana, setLocalFurigana] = useState<boolean>(progress.settings.showFurigana);
  const [viFirst, setViFirst] = useState(false);
  const [sessionMastered, setSessionMastered] = useState<string[]>([]);
  const [sessionReview, setSessionReview] = useState<string[]>([]);
  const [swipeDelta, setSwipeDelta] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const current = deck[index];
  const isFinished = index >= deck.length;

  const handleGrade = useCallback(
    (known: boolean) => {
      if (!current) return;
      if (known && hintLevel === 0) {
        markMastered(current.id, true);
        setSessionMastered((prev) => [...prev, current.id]);
      } else if (known && hintLevel > 0) {
        recordUsedHint(current.id, true);
        markReview(current.id, true);
        setSessionReview((prev) => [...prev, current.id]);
      } else {
        markReview(current.id, true);
        setSessionReview((prev) => [...prev, current.id]);
      }
      setFlipped(false);
      setHintLevel(0);
      setSwipeDelta(0);
      setIndex((i) => i + 1);
    },
    [current, hintLevel, markMastered, markReview, recordUsedHint]
  );

  // Keyboard shortcuts (Space = flip, ArrowRight = Known, ArrowLeft = Review, ArrowUp = Speak)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isFinished || !current) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleGrade(true);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleGrade(false);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        speakJapanese(current.reading || current.jp, progress.settings.speechRate);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFinished, current, handleGrade, progress.settings.speechRate]);

  const handleRestart = (onlyReviewIds?: string[]) => {
    const nextCards = onlyReviewIds
      ? words.filter((w) => onlyReviewIds.includes(w.id))
      : words;
    setDeck(shuffleArray(nextCards));
    setIndex(0);
    setFlipped(false);
    setSessionMastered([]);
    setSessionReview([]);
  };

  if (isFinished) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center">
          <Trophy size={28} />
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Hoàn thành bộ Flashcard!
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Bạn đã lật qua {deck.length} thẻ từ vựng
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
            <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
              {sessionMastered.length}
            </div>
            <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              Đã thuộc
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900">
            <div className="text-2xl font-extrabold text-amber-700 dark:text-amber-400">
              {sessionReview.length}
            </div>
            <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">
              Cần ôn lại
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
          {sessionReview.length > 0 && (
            <button
              type="button"
              onClick={() => handleRestart(sessionReview)}
              className="flex-1 h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-amber-950 font-bold text-sm cursor-pointer transition-colors"
            >
              Ôn lại {sessionReview.length} từ vừa đánh dấu
            </button>
          )}
          <button
            type="button"
            onClick={() => handleRestart()}
            className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer transition-colors"
          >
            Xáo trộn &amp; học lại
          </button>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
        >
          ← Quay lại chọn trò chơi
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-teal-700 cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Đổi phạm vi</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLocalFurigana((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
              localFurigana
                ? 'border-teal-500/40 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500'
            }`}
          >
            {localFurigana ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>Furigana</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setViFirst((v) => !v);
              setFlipped(false);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            title="Đảo chiều mặt trước / mặt sau"
          >
            <ArrowLeftRight size={13} />
            <span>{viFirst ? 'Việt → Nhật' : 'Nhật → Việt'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleRestart()}
            title="Xáo trộn lại bộ thẻ"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-teal-700 cursor-pointer"
          >
            <Shuffle size={14} />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs font-semibold text-slate-500">
          <span>
            Thẻ {index + 1} / {deck.length}
          </span>
          <span>
            <span className="text-emerald-600 dark:text-emerald-400">✓ {sessionMastered.length}</span>
            {' · '}
            <span className="text-amber-600 dark:text-amber-400">⚑ {sessionReview.length}</span>
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-teal-600 dark:bg-teal-400 transition-all duration-300"
            style={{ width: `${((index + 1) / deck.length) * 100}%` }}
          />
        </div>
      </div>

      {/* 3D Flip Card with Touch Swipe */}
      <div
        className="perspective-1000 select-none touch-pan-y"
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0].clientX;
        }}
        onTouchMove={(e) => {
          if (touchStartX.current === null) return;
          setSwipeDelta(e.touches[0].clientX - touchStartX.current);
        }}
        onTouchEnd={() => {
          if (swipeDelta > 85) {
            handleGrade(true);
          } else if (swipeDelta < -85) {
            handleGrade(false);
          } else {
            setSwipeDelta(0);
          }
          touchStartX.current = null;
        }}
      >
        <div
          onClick={() => setFlipped((f) => !f)}
          style={{
            transform: `translateX(${Math.max(-90, Math.min(90, swipeDelta * 0.55))}px) rotate(${swipeDelta * 0.03}deg)`,
          }}
          className="relative h-80 sm:h-88 w-full transition-transform duration-150 cursor-pointer"
        >
          <div
            className={`relative w-full h-full transition-transform duration-500 transform-style-3d ${
              flipped ? 'rotate-y-180' : ''
            }`}
          >
            {/* FRONT FACE */}
            <div className="absolute inset-0 backface-hidden rounded-3xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-md p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono font-bold text-slate-600 dark:text-slate-300">
                    Bài {current.lesson}
                  </span>
                  {current.key && (
                    <span className="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 text-xs font-bold">
                      ★ Trọng tâm
                    </span>
                  )}
                </div>
                {!viFirst && <SpeakButton text={current.reading || current.jp} size="md" label="Nghe" />}
              </div>

              <div className="text-center px-2 space-y-2">
                {!viFirst ? (
                  <>
                    <div className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white jp-line">
                      <RubyText html={current.ruby} forceFurigana={localFurigana} interactive={false} />
                    </div>
                    {!localFurigana && (
                      <p className="text-xs text-slate-400">
                        (Đang ẩn Furigana — lật thẻ để xem cách đọc)
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                      {current.vi}
                    </div>
                    <span className="inline-block px-2.5 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-mono text-xs font-bold">
                      {current.pos}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400 font-medium">
                <RotateCw size={13} />
                <span>Chạm vào thẻ (hoặc phím Space) để lật xem đáp án</span>
              </div>
            </div>

            {/* BACK FACE */}
            <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl border-2 border-teal-500/60 dark:border-teal-600 bg-gradient-to-br from-teal-50/70 via-white to-white dark:from-teal-950/50 dark:via-slate-900 dark:to-slate-900 shadow-md p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-lg bg-teal-100 dark:bg-teal-900/60 text-teal-900 dark:text-teal-200 font-mono text-xs font-bold">
                  {current.pos} · Bài {current.lesson}
                </span>
                <SpeakButton text={current.reading || current.jp} size="md" label="Nghe" />
              </div>

              <div className="text-center space-y-3 px-2">
                <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white jp-line">
                  <RubyText html={current.ruby} forceFurigana={true} />
                </div>
                <div className="text-lg sm:text-xl font-extrabold text-teal-800 dark:text-teal-300">
                  {current.vi}
                </div>
                {current.note && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 bg-white/80 dark:bg-slate-800/70 px-3 py-1.5 rounded-xl inline-block">
                    {current.note}
                  </p>
                )}
              </div>

              <div className="text-center text-xs text-slate-400">
                Vuốt trái / ← Cần ôn lại · Vuốt phải / → Đã thuộc
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Progressive 3-Level HintPanel */}
      {(() => {
        const hintData = buildVocabHints(current, viFirst ? 'vi-jp' : 'jp-vi');
        return (
          <HintPanel
            compact
            level={hintLevel}
            steps={hintData.steps}
            commonMistake={hintData.commonMistake}
            answered={flipped}
            onNextHint={() => {
              setHintLevel((h) => (h < 3 ? ((h + 1) as 1 | 2 | 3) : 3));
              recordUsedHint(current.id, true);
            }}
            onRevealAnswer={() => setFlipped(true)}
            revealLabel="Lật thẻ xem đáp án"
          />
        );
      })()}

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <button
          type="button"
          onClick={() => handleGrade(false)}
          className="h-12 rounded-2xl border-2 border-amber-300 dark:border-amber-800 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-950/70 text-amber-900 dark:text-amber-200 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <Flag size={16} />
          <span>Cần ôn lại</span>
          <kbd className="hidden sm:inline text-[11px] px-1.5 py-0.5 rounded bg-amber-200/70 dark:bg-amber-900 font-mono">
            ←
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => handleGrade(true)}
          className="h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
        >
          <Check size={17} />
          <span>Đã thuộc</span>
          <kbd className="hidden sm:inline text-[11px] px-1.5 py-0.5 rounded bg-emerald-700 font-mono">
            →
          </kbd>
        </button>
      </div>
    </div>
  );
};
