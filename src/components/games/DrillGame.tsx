import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Library,
  Sparkles,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import { FAMILY_DRILLS, PARTICLE_DRILLS } from '../../data/loader';
import { useApp } from '../../context/AppContext';
import { RubyText } from '../RubyText';
import { SpeakButton } from '../SpeakButton';
import { HintPanel } from '../HintPanel';
import { buildFamilyDrillHints, buildParticleDrillHints } from '../../utils/hints';
import { shuffleArray } from '../../utils/japanese';

interface DrillGameProps {
  selectedLessons: number[];
  onExit: () => void;
}

type DrillMode = 'mixed' | 'particles' | 'family';

interface UnifiedDrillItem {
  id: string;
  kind: 'particle' | 'family';
  lesson: number;
  context?: string;
  promptRuby: string;
  vi: string;
  options: { text: string; ruby?: string }[];
  answer: string;
  explanation: string;
}

export const DrillGame: React.FC<DrillGameProps> = ({ selectedLessons, onExit }) => {
  const { updateGameRecords, recordStudyActivity, recordUsedHint, setShowQuickRef } = useApp();
  const [mode, setMode] = useState<DrillMode>('mixed');
  const [started, setStarted] = useState(false);
  const [items, setItems] = useState<UnifiedDrillItem[]>([]);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [correctCount, setCorrectCount] = useState(0);

  const availablePool = useMemo(() => {
    const lessonSet = new Set(selectedLessons);
    const pAll: UnifiedDrillItem[] = PARTICLE_DRILLS.map((d) => ({
      id: d.id,
      kind: 'particle',
      lesson: d.lesson,
      promptRuby: d.promptRuby,
      vi: d.vi,
      options: d.options.map((o) => ({ text: o })),
      answer: d.answer,
      explanation: d.explanation,
    }));
    const fAll: UnifiedDrillItem[] = FAMILY_DRILLS.map((d) => ({
      id: d.id,
      kind: 'family',
      lesson: d.lesson,
      context: d.context,
      promptRuby: d.promptRuby,
      vi: d.vi,
      options: d.options.map((o) => ({ text: o.text, ruby: o.ruby })),
      answer: d.answer,
      explanation: d.explanation,
    }));

    const pFiltered = pAll.filter((x) => lessonSet.has(x.lesson));
    const pUse = pFiltered.length >= 4 ? pFiltered : pAll;

    if (mode === 'particles') return pUse;
    if (mode === 'family') return fAll;
    return [...pUse, ...fAll];
  }, [mode, selectedLessons]);

  const current = items[index];
  const finished = started && index >= items.length;

  const startDrill = () => {
    const shuffled = shuffleArray(availablePool)
      .slice(0, Math.min(12, availablePool.length))
      .map((item) => ({ ...item, options: shuffleArray(item.options) }));
    setItems(shuffled);
    setIndex(0);
    setChosen(null);
    setHintLevel(0);
    setCorrectCount(0);
    setStarted(true);
    recordStudyActivity();
  };

  const handleSelect = (val: string) => {
    if (chosen !== null || !current) return;
    setChosen(val);
    const isRight = val === current.answer;
    if (isRight && hintLevel > 0) {
      recordUsedHint(current.id, true);
    }
    const nextCorrect = isRight ? correctCount + 1 : correctCount;
    if (isRight) setCorrectCount(nextCorrect);

    if (index + 1 === items.length) {
      const accuracy = Math.round((nextCorrect / items.length) * 100);
      updateGameRecords((r) => ({
        ...r,
        drillBestAccuracy: Math.max(r.drillBestAccuracy, accuracy),
      }));
    }
  };

  const handleNext = () => {
    setIndex((i) => i + 1);
    setChosen(null);
    setHintLevel(0);
  };

  if (!started) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Luyện Trợ từ &amp; Xưng hô Gia đình
          </h2>
          <button
            type="button"
            onClick={onExit}
            className="text-xs font-bold text-slate-500 hover:text-teal-700 cursor-pointer"
          >
            ← Quay lại
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Rèn phản xạ chọn đúng trợ từ (<code>は, が, を, で, に, へ, と, や, から, まで, より, の, も</code>)
          và tránh nhầm lẫn <strong>Gia đình tôi vs. Gia đình người khác</strong> (
          <span className="font-jp">夫/ご主人, 妻/奥さん, 父/お父さん</span>…). Mỗi câu đều có giải thích ngắn!
        </p>

        <div className="space-y-2">
          {[
            {
              id: 'mixed' as const,
              title: 'Tổng hợp Trợ từ + Gia đình',
              desc: 'Xen kẽ cả điền trợ từ và tình huống xưng hô gia đình',
              icon: Sparkles,
            },
            {
              id: 'particles' as const,
              title: 'Chỉ điền Trợ từ (Bài 1–11)',
              desc: 'Tập trung 13 trợ từ hay nhầm nhất trong đề kiểm tra',
              icon: Sparkles,
            },
            {
              id: 'family' as const,
              title: 'Chỉ Xưng hô Gia đình (内 vs 外)',
              desc: '12 tình huống thực tế phân biệt nhà mình và nhà người khác',
              icon: Users,
            },
          ].map(({ id, title, desc, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`w-full p-3.5 rounded-2xl border-2 text-left flex items-start gap-3 transition-all cursor-pointer ${
                mode === id
                  ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50'
                  : 'border-slate-200 dark:border-slate-800 hover:border-teal-400'
              }`}
            >
              <Icon size={18} className="text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-white">{title}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">{desc}</div>
              </div>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={startDrill}
          className="w-full h-12 rounded-2xl bg-teal-700 hover:bg-teal-600 text-white font-extrabold text-sm cursor-pointer transition-colors"
        >
          Bắt đầu luyện ({Math.min(12, availablePool.length)} câu)
        </button>
      </div>
    );
  }

  if (finished) {
    const accuracy = items.length ? Math.round((correctCount / items.length) * 100) : 0;
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
          <Trophy size={28} />
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Hoàn thành bài luyện tập!
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Bạn trả lời đúng <strong>{correctCount}/{items.length}</strong> câu ({accuracy}%)
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={startDrill}
            className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer"
          >
            Luyện bộ câu mới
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

  const filledRuby = current.promptRuby.replace(
    '[ ___ ]',
    chosen
      ? `<span class="inline-block px-2 py-0.5 mx-0.5 rounded-lg font-bold ${
          chosen === current.answer
            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-200'
            : 'bg-amber-100 text-amber-900 dark:bg-amber-900/70 dark:text-amber-200'
        }">${current.answer}</span>`
      : '<span class="inline-block min-w-12 px-2 py-0.5 mx-1 rounded-lg border-2 border-dashed border-teal-500 text-teal-600 font-bold text-center">？</span>'
  );

  const spokenFullSentence = current.promptRuby.replace('[ ___ ]', current.answer);

  return (
    <div className="max-w-xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 text-slate-500 hover:text-teal-700 cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Thoát</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="text-slate-500">
            Câu {index + 1}/{items.length} · Đúng {correctCount}
          </span>
          <button
            type="button"
            onClick={() => setShowQuickRef(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-teal-700 cursor-pointer"
          >
            <Library size={13} />
            <span>Tra bảng</span>
          </button>
        </div>
      </div>

      {/* Question Card */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`px-2.5 py-0.5 rounded-lg text-xs font-bold ${
              current.kind === 'family'
                ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200'
                : 'bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
            }`}
          >
            {current.kind === 'family' ? 'Xưng hô gia đình' : `Điền trợ từ · Bài ${current.lesson}`}
          </span>
          {chosen && <SpeakButton text={spokenFullSentence} size="sm" />}
        </div>

        {current.context && (
          <div className="px-3 py-2 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/60 text-xs font-bold text-amber-900 dark:text-amber-200">
            Tình huống: {current.context}
          </div>
        )}

        <div className="py-3 text-center">
          <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white jp-line">
            <RubyText html={filledRuby} interactive={chosen !== null} />
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">{current.vi}</p>
        </div>
      </div>

      {/* Progressive 3-Level HintPanel */}
      {(() => {
        const hintData =
          current.kind === 'family'
            ? buildFamilyDrillHints({
                context: current.context,
                answer: current.answer,
                vi: current.vi,
                explanation: current.explanation,
              })
            : buildParticleDrillHints({
                lesson: current.lesson,
                promptRuby: current.promptRuby,
                vi: current.vi,
                options: current.options.map((o) => o.text),
                answer: current.answer,
                explanation: current.explanation,
              });
        return (
          <HintPanel
            compact
            level={hintLevel}
            steps={hintData.steps}
            commonMistake={chosen !== null && chosen !== current.answer ? hintData.commonMistake : undefined}
            isWrong={chosen !== null && chosen !== current.answer}
            answered={chosen !== null}
            onNextHint={() => {
              setHintLevel((h) => (h < 3 ? ((h + 1) as 1 | 2 | 3) : 3));
              recordUsedHint(current.id, true);
            }}
            onRevealAnswer={() => {
              recordUsedHint(current.id, true);
              setChosen('__revealed__');
            }}
          />
        );
      })()}

      {/* 4 Options */}
      <div className="grid grid-cols-2 gap-2.5">
        {current.options.map((opt) => {
          const isAnswer = opt.text === current.answer;
          const isChosen = chosen === opt.text;
          let cls =
            'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-400';
          if (chosen !== null) {
            if (isAnswer) {
              cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60';
            } else if (isChosen) {
              cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/60';
            } else {
              cls = 'border-slate-200 dark:border-slate-800 opacity-50';
            }
          }

          return (
            <button
              key={opt.text}
              type="button"
              disabled={chosen !== null}
              onClick={() => handleSelect(opt.text)}
              className={`h-16 px-4 rounded-2xl border-2 flex items-center justify-center gap-2 text-lg font-bold transition-all ${
                chosen ? 'cursor-default' : 'cursor-pointer'
              } ${cls}`}
            >
              {opt.ruby ? (
                <RubyText html={opt.ruby} interactive={chosen !== null} className="jp-line" />
              ) : (
                <span className="font-jp text-xl">{opt.text}</span>
              )}
              {chosen && isAnswer && <CheckCircle2 size={18} className="text-emerald-600" />}
              {chosen && isChosen && !isAnswer && <XCircle size={18} className="text-rose-600" />}
            </button>
          );
        })}
      </div>

      {/* Explanation Box */}
      {chosen !== null && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-3">
          <div className="flex items-start gap-2.5 text-sm">
            {chosen === current.answer ? (
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">
                {chosen === current.answer
                  ? 'Chính xác!'
                  : `Chưa đúng — Đáp án đúng là「${current.answer}」`}
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {current.explanation}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="w-full h-10 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{index + 1 === items.length ? 'Xem kết quả' : 'Câu tiếp theo'}</span>
            <ArrowRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
};
