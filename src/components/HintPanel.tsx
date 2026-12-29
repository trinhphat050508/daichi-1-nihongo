import React from 'react';
import { AlertTriangle, Eye, Lightbulb } from 'lucide-react';

export interface HintStep {
  label: string;
  content: React.ReactNode;
}

export interface HintPanelProps {
  /** Current revealed hint level (0 = collapsed, 1..3 = progressive steps) */
  level: 0 | 1 | 2 | 3;
  /** Called when the learner clicks to reveal the next hint level */
  onNextHint: () => void;
  /** Up to 3 progressive hint steps (never spoil the exact answer at level 1–2) */
  steps: HintStep[];
  /** Optional "common mistake" warning (orange box). Shown only when isWrong or at final hint level. */
  commonMistake?: React.ReactNode;
  /** Set true after the learner submits a wrong answer */
  isWrong?: boolean;
  /** Optional separate "Xem đáp án" action (kept visually distinct from hint button) */
  onRevealAnswer?: () => void;
  revealLabel?: string;
  /** Hide the action buttons once answered/revealed while still allowing feedback boxes */
  answered?: boolean;
  /** Optional compact layout for tight game headers */
  compact?: boolean;
  className?: string;
}

export const HintPanel: React.FC<HintPanelProps> = ({
  level,
  onNextHint,
  steps,
  commonMistake,
  isWrong = false,
  onRevealAnswer,
  revealLabel = 'Xem đáp án',
  answered = false,
  compact = false,
  className = '',
}) => {
  const maxLevel = Math.min(3, steps.length) as 0 | 1 | 2 | 3;
  const clampedLevel = Math.min(level, maxLevel) as 0 | 1 | 2 | 3;
  const allShown = clampedLevel >= maxLevel;

  const nextButtonLabel = (() => {
    if (allShown) return `Đã mở hết (${maxLevel}/${maxLevel})`;
    if (clampedLevel === 0) return `Gợi ý (1/${maxLevel})`;
    if (clampedLevel === 1) return `Thêm gợi ý (2/${maxLevel})`;
    return `Gợi ý sát nhất (${maxLevel}/${maxLevel})`;
  })();

  const shouldShowMistake =
    Boolean(commonMistake) && (isWrong || (maxLevel > 0 && clampedLevel >= maxLevel));

  return (
    <div className={`w-full space-y-2 ${className}`}>
      {/* Control Row — fixed min-height to avoid CLS on mobile */}
      {!answered && maxLevel > 0 && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 ${
            compact ? 'min-h-[40px]' : 'min-h-[44px]'
          }`}
        >
          <button
            type="button"
            onClick={onNextHint}
            disabled={allShown}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border font-bold transition-colors touch-manipulation cursor-pointer disabled:cursor-default disabled:opacity-55 ${
              compact ? 'h-9 px-3 text-xs' : 'h-10 px-3.5 text-xs sm:text-sm'
            } ${
              clampedLevel > 0
                ? 'border-amber-400 bg-amber-100/80 text-amber-950 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-100'
                : 'border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:hover:bg-amber-950/70 dark:text-amber-200'
            }`}
          >
            <Lightbulb size={compact ? 14 : 15} className="shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{nextButtonLabel}</span>
          </button>

          {onRevealAnswer && (
            <button
              type="button"
              onClick={onRevealAnswer}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-500 text-slate-600 dark:text-slate-300 font-semibold transition-colors touch-manipulation cursor-pointer ${
                compact ? 'h-9 px-3 text-xs' : 'h-10 px-3.5 text-xs'
              }`}
            >
              <Eye size={compact ? 13 : 14} className="shrink-0" />
              <span>{revealLabel}</span>
            </button>
          )}
        </div>
      )}

      {/* Progressive Hint Box (Light Yellow / 💡) */}
      {clampedLevel > 0 && (
        <div
          role="region"
          aria-label="Gợi ý từng bước"
          className="rounded-2xl border border-amber-200/90 dark:border-amber-800/70 bg-amber-50/85 dark:bg-amber-950/35 px-3.5 py-2.5 text-left space-y-1.5 transition-opacity duration-150"
        >
          {steps.slice(0, clampedLevel).map((step, idx) => (
            <div
              key={`${step.label}-${idx}`}
              className="flex items-start gap-2 text-xs text-amber-950 dark:text-amber-100 leading-relaxed"
            >
              <Lightbulb
                size={13}
                className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
              />
              <div className="min-w-0">
                <span className="font-extrabold text-amber-900 dark:text-amber-300 mr-1">
                  {step.label}:
                </span>
                <span>{step.content}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Common Mistake Box (Light Orange / ⚠️) — shown only after wrong answer or at level 3 */}
      {shouldShowMistake && (
        <div
          role="alert"
          className="rounded-2xl border border-orange-300/90 dark:border-orange-800/80 bg-orange-50/90 dark:bg-orange-950/40 px-3.5 py-2.5 text-left flex items-start gap-2 text-xs text-orange-950 dark:text-orange-100 leading-relaxed"
        >
          <AlertTriangle
            size={14}
            className="text-orange-600 dark:text-orange-400 shrink-0 mt-0.5"
          />
          <div className="min-w-0">
            <span className="font-extrabold text-orange-900 dark:text-orange-300 mr-1">
              Lỗi hay sai:
            </span>
            <span>{commonMistake}</span>
          </div>
        </div>
      )}
    </div>
  );
};
