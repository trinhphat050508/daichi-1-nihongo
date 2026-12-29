import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  PenTool,
  Sparkles,
  X,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ALL_COMPOUNDS,
  ALL_KANJI,
  ALL_VOCAB,
  KANJI_BY_CHAR,
  KANJI_STROKES,
} from '../../data/loader';
import { KanjiCanvas } from './KanjiCanvas';
import { SpeakButton } from '../SpeakButton';
import { KanjiText } from '../KanjiText';
import { HintPanel } from '../HintPanel';
import { buildKanjiWriteHints } from '../../utils/hints';
import {
  checkGlyphSimilarity,
  recognizeKanjiOffline,
  type Stroke,
} from '../../utils/kanjiRecognizer';

interface CheckFeedback {
  passed: boolean;
  score: number;
  title: string;
  detail: string;
  topMatchChar?: string;
}

export const KanjiWriteModal: React.FC = () => {
  const {
    progress,
    kanjiModal,
    closeKanjiModal,
    kanjiMasteredSet,
    setKanjiStatus,
    incrementKanjiPractice,
  } = useApp();

  const [activeChar, setActiveChar] = useState<string>('');
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [showTrace, setShowTrace] = useState<boolean>(false);
  const [showStrokeOrder, setShowStrokeOrder] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<CheckFeedback | null>(null);

  const contextChars = useMemo(() => {
    if (!kanjiModal) return [];
    const list = kanjiModal.contextChars && kanjiModal.contextChars.length > 0
      ? kanjiModal.contextChars
      : [kanjiModal.char];
    return list.includes(kanjiModal.char) ? list : [kanjiModal.char, ...list];
  }, [kanjiModal]);

  // Sync active character whenever modal opens with a new request
  useEffect(() => {
    if (!kanjiModal) return;
    setActiveChar(kanjiModal.char);
    setStrokes([]);
    setHintLevel(0);
    setShowTrace(false);
    setShowStrokeOrder(false);
    setFeedback(null);
  }, [kanjiModal]);

  const switchChar = useCallback((nextChar: string) => {
    setActiveChar(nextChar);
    setStrokes([]);
    setHintLevel(0);
    setShowTrace(false);
    setShowStrokeOrder(false);
    setFeedback(null);
  }, []);

  // Keyboard navigation: Esc closes modal; Left/Right switches chars when multiple
  useEffect(() => {
    if (!kanjiModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeKanjiModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [kanjiModal, closeKanjiModal]);

  // Prevent background page scroll while modal is open
  useEffect(() => {
    if (!kanjiModal) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [kanjiModal]);

  const kanjiItem = useMemo(
    () => (activeChar ? KANJI_BY_CHAR.get(activeChar) || null : null),
    [activeChar]
  );
  const strokeTemplate = activeChar ? KANJI_STROKES[activeChar] || null : null;
  const practiceCount = (progress.kanjiPracticeCounts || {})[activeChar] || 0;
  const isMastered = kanjiItem ? kanjiMasteredSet.has(kanjiItem.id) : false;
  const spoilerSafe = Boolean(kanjiModal?.spoilerSafe);

  // Compounds containing this Kanji from kanji-compounds.json
  const relatedCompounds = useMemo(() => {
    if (!activeChar) return [];
    return ALL_COMPOUNDS.filter((c) => c.jp.includes(activeChar));
  }, [activeChar]);

  // Fallback vocabulary lookup from 714 vocab (especially helpful for Kanji outside 007-054!)
  const relatedVocab = useMemo(() => {
    if (!activeChar) return [];
    return ALL_VOCAB.filter((v) => v.jp.includes(activeChar)).slice(0, 6);
  }, [activeChar]);

  if (!kanjiModal || !activeChar) return null;

  const activeIdx = contextChars.indexOf(activeChar);
  const hasPrev = activeIdx > 0;
  const hasNext = activeIdx >= 0 && activeIdx < contextChars.length - 1;

  const handleCheckDrawing = () => {
    if (strokes.length === 0) return;

    // Increment practice counter in localStorage whenever learner checks a written attempt
    incrementKanjiPractice(activeChar);

    if (kanjiItem && strokeTemplate) {
      const top5 = recognizeKanjiOffline(strokes, ALL_KANJI, KANJI_STROKES, 5);
      const exactRank = top5.findIndex((c) => c.kanji.char === kanjiItem.char);
      const matchedEntry = exactRank >= 0 ? top5[exactRank] : null;
      const top1 = top5[0];

      // Also compute direct score against target even if not in top 5
      const directList = recognizeKanjiOffline(strokes, [kanjiItem], KANJI_STROKES, 1);
      const targetScore = matchedEntry?.score ?? directList[0]?.score ?? 0;

      if (exactRank === 0) {
        setFeedback({
          passed: true,
          score: targetScore,
          title: `Xuất sắc! Khớp Top #1 (${targetScore}%)`,
          detail: `Số nét: ${strokes.length}/${kanjiItem.strokes} nét. Hình dáng và hướng nét rất chuẩn!`,
        });
      } else if (exactRank >= 1 && exactRank <= 2) {
        setFeedback({
          passed: true,
          score: targetScore,
          title: `Khá tốt! Nằm trong Top ${exactRank + 1} (${targetScore}%)`,
          detail: `Gần giống nhất hệ thống thấy là「${top1?.kanji.char}」(${top1?.score}%). Hãy bật "Gợi ý nét" để viết chuẩn thứ tự hơn.`,
          topMatchChar: top1?.kanji.char,
        });
      } else {
        setFeedback({
          passed: false,
          score: targetScore,
          title: `Độ khớp với「${kanjiItem.char}」: ${targetScore}% — Cần luyện thêm`,
          detail: `Bạn đã vẽ ${strokes.length} nét (mẫu: ${kanjiItem.strokes} nét).${
            top1 ? ` Hệ thống nhận diện gần nhất là「${top1.kanji.char}」(${top1.score}%).` : ''
          } Bật "Bóng mờ" hoặc "Chạy thứ tự nét" để tô lại nhé!`,
          topMatchChar: top1?.kanji.char,
        });
      }
      return;
    }

    // Outside 007-054: visual pixel similarity check against Noto Sans JP glyph + offline top lookalike
    const visualScore = checkGlyphSimilarity(strokes, activeChar);
    const passed = visualScore >= 52;
    setFeedback({
      passed,
      score: visualScore,
      title: passed
        ? `Viết tốt! Độ khớp hình dạng ${visualScore}%`
        : `Độ khớp hình dạng ${visualScore}% — Hãy tô theo bóng mờ`,
      detail: `Chữ「${activeChar}」chưa có dữ liệu thứ tự nét trong bộ 007–054; hệ thống đối chiếu hình dáng tổng thể và đã ghi nhận +1 lần luyện viết.`,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Luyện viết chữ Kanji ${activeChar}`}
      onClick={closeKanjiModal}
    >
      <div
        className="w-full sm:max-w-xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border-t sm:border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile bottom-sheet drag handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Sticky Top Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <PenTool size={15} />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                Luyện viết Kanji「<span className="font-jp">{activeChar}</span>」
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Đã luyện: <strong className="text-teal-700 dark:text-teal-300">{practiceCount} lần</strong></span>
                {kanjiItem ? (
                  <>
                    <span>·</span>
                    <span className="font-mono">#{kanjiItem.id} · {kanjiItem.strokes} nét</span>
                  </>
                ) : (
                  <>
                    <span>·</span>
                    <span className="text-indigo-600 dark:text-indigo-300 font-semibold">
                      Chưa nằm trong bộ 007–054
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={closeKanjiModal}
            aria-label="Đóng bảng luyện viết"
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Context Switcher Bar when opened from a multi-Kanji word/sentence (e.g. 学 → 校) */}
        {contextChars.length > 1 && (
          <div className="px-4 sm:px-5 py-2 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={() => hasPrev && switchChar(contextChars[activeIdx - 1])}
              className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              <ChevronLeft size={14} />
              <span className="hidden xs:inline sm:inline">Chữ trước</span>
            </button>

            <div className="flex items-center gap-1 overflow-x-auto py-0.5">
              {contextChars.map((ch, i) => {
                const isCur = ch === activeChar;
                const isInSet = KANJI_BY_CHAR.has(ch);
                return (
                  <React.Fragment key={`${ch}-${i}`}>
                    {i > 0 && <span className="text-[10px] text-slate-400">→</span>}
                    <button
                      type="button"
                      onClick={() => switchChar(ch)}
                      className={`min-w-8 h-8 px-2 rounded-lg font-jp text-base font-extrabold border transition-all cursor-pointer shrink-0 ${
                        isCur
                          ? 'border-teal-600 bg-teal-700 text-white shadow-xs'
                          : isInSet
                            ? 'border-teal-200 dark:border-teal-800 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-teal-500'
                            : 'border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                      title={
                        isInSet
                          ? `Chữ ${ch} (#${KANJI_BY_CHAR.get(ch)!.id})`
                          : `Chữ ${ch} (chưa nằm trong bộ 007–054)`
                      }
                    >
                      {ch}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!hasNext}
              onClick={() => hasNext && switchChar(contextChars[activeIdx + 1])}
              className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              <span className="hidden xs:inline sm:inline">Chữ tiếp</span>
              <ChevronRight size={14} />
            </button>
          </div>
        )}

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Kanji Overview Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 sm:p-4 flex items-start gap-3.5">
            <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl border-2 border-teal-200 dark:border-teal-800 bg-white dark:bg-slate-900 flex items-center justify-center font-jp text-5xl font-bold text-slate-900 dark:text-white shrink-0">
              {activeChar}
            </div>

            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {kanjiItem ? (
                    <>
                      <span className="px-2 py-0.5 rounded-md bg-teal-700 text-white font-mono text-[11px] font-bold">
                        #{kanjiItem.id}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-mono text-[11px] font-bold">
                        {kanjiItem.strokes} nét
                      </span>
                      {!spoilerSafe && (
                        <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {kanjiItem.meaning}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200 text-[11px] font-bold">
                      <Info size={12} /> Chưa nằm trong bộ 007–054
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!spoilerSafe && (
                    <SpeakButton
                      text={
                        kanjiItem
                          ? kanjiItem.words[0]?.reading || kanjiItem.kun[0]?.replace(/[-*()]/g, '') || activeChar
                          : relatedVocab[0]?.reading || activeChar
                      }
                      size="sm"
                      label="Nghe"
                    />
                  )}
                  {kanjiItem && (
                    <button
                      type="button"
                      onClick={() =>
                        setKanjiStatus(kanjiItem.id, isMastered ? 'needs_practice' : 'practiced')
                      }
                      className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        isMastered
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
                      }`}
                    >
                      <CheckCircle2 size={13} />
                      <span>{isMastered ? 'Đã thuộc' : 'Thuộc viết'}</span>
                    </button>
                  )}
                </div>
              </div>

              {spoilerSafe ? (
                <p className="text-xs text-amber-700 dark:text-amber-300 font-semibold">
                  Chế độ chống lộ đề: tạm ẩn nghĩa và cách đọc cho đến khi bạn trả lời xong.
                </p>
              ) : kanjiItem ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs pt-0.5">
                  <div className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80">
                    <span className="text-[10px] font-extrabold uppercase text-teal-700 dark:text-teal-400 mr-1.5">
                      Kun
                    </span>
                    <span className="font-jp font-semibold text-slate-800 dark:text-slate-100">
                      {kanjiItem.kun.length > 0 ? kanjiItem.kun.join('、') : '—'}
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80">
                    <span className="text-[10px] font-extrabold uppercase text-indigo-700 dark:text-indigo-400 mr-1.5">
                      On
                    </span>
                    <span className="font-jp font-semibold text-slate-800 dark:text-slate-100">
                      {kanjiItem.on.length > 0 ? kanjiItem.on.join('、') : '—'}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Bảng vẽ tự do cho chữ <strong className="font-jp">{activeChar}</strong>. Bạn có thể bật{' '}
                  <strong>Bóng mờ</strong> để tô theo chuẩn font Nhật Bản và bấm kiểm tra độ khớp hình dáng.
                  {relatedVocab.length > 0 && (
                    <>
                      {' '}
                      Xuất hiện trong:{' '}
                      <span className="font-jp font-bold text-teal-700 dark:text-teal-300">
                        {relatedVocab[0].jp}
                      </span>{' '}
                      ({relatedVocab[0].reading} — {relatedVocab[0].vi}).
                    </>
                  )}
                </p>
              )}
            </div>
          </div>

          {/* Progressive 3-Level HintPanel (Level 1: stroke/meaning, Level 2: next stroke only, Level 3: full trace) */}
          {kanjiItem && (() => {
            const hintData = buildKanjiWriteHints(kanjiItem);
            return (
              <HintPanel
                compact
                level={hintLevel}
                steps={hintData.steps}
                commonMistake={feedback && !feedback.passed ? hintData.commonMistake : undefined}
                isWrong={Boolean(feedback && !feedback.passed)}
                answered={Boolean(feedback && feedback.passed)}
                onNextHint={() => {
                  const next = (hintLevel < 3 ? hintLevel + 1 : 3) as 0 | 1 | 2 | 3;
                  setHintLevel(next);
                  if (next === 3) {
                    setShowTrace(true);
                    setShowStrokeOrder(true);
                  }
                }}
                onRevealAnswer={() => {
                  setHintLevel(3);
                  setShowTrace(true);
                  setShowStrokeOrder(true);
                }}
                revealLabel="Hiện chữ mẫu mờ"
              />
            );
          })()}

          {/* Drawing Canvas */}
          <KanjiCanvas
            strokes={strokes}
            onChangeStrokes={(next) => {
              setStrokes(next);
              if (next.length === 0) setFeedback(null);
            }}
            guideTemplate={strokeTemplate}
            guideChar={activeChar}
            showTrace={showTrace}
            onToggleTrace={() => setShowTrace((v) => !v)}
            showStrokeOrder={showStrokeOrder}
            onToggleStrokeOrder={() => setShowStrokeOrder((v) => !v)}
            showNextStrokeOnly={hintLevel === 2}
            onRecognize={handleCheckDrawing}
            recognizeLabel="Kiểm tra chữ đã vẽ"
            allowTraceAndHint={true}
            canvasPx={280}
          />

          {/* Check Feedback Banner */}
          {feedback && (
            <div
              className={`rounded-2xl border p-3.5 flex items-start gap-2.5 text-xs sm:text-sm ${
                feedback.passed
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                  : 'border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
              }`}
            >
              {feedback.passed ? (
                <Sparkles size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle size={18} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5 min-w-0 flex-1">
                <div className="font-extrabold">{feedback.title}</div>
                <p className="text-xs opacity-90 leading-relaxed">{feedback.detail}</p>
              </div>
            </div>
          )}

          {/* Related Compounds Section (from kanji-compounds.json, fallback to vocab) */}
          {!spoilerSafe && (relatedCompounds.length > 0 || relatedVocab.length > 0) && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-200">
                <BookOpen size={14} className="text-teal-600 dark:text-teal-400" />
                <span>
                  {relatedCompounds.length > 0
                    ? `Cụm từ chứa chữ「${activeChar}」(${relatedCompounds.length})`
                    : `Từ vựng chứa chữ「${activeChar}」(${relatedVocab.length})`}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {relatedCompounds.length > 0
                  ? relatedCompounds.slice(0, 8).map((cmp) => (
                      <div
                        key={cmp.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60"
                      >
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <KanjiText
                              html={cmp.ruby}
                              interactive={false}
                              className="text-base font-bold text-slate-900 dark:text-white jp-line"
                            />
                            <span className="font-jp text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                              {cmp.reading}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {cmp.vi}
                          </div>
                        </div>
                        <SpeakButton text={cmp.reading} size="sm" />
                      </div>
                    ))
                  : relatedVocab.map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60"
                      >
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <KanjiText
                              html={v.ruby}
                              interactive={false}
                              className="text-base font-bold text-slate-900 dark:text-white jp-line"
                            />
                            <span className="font-jp text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                              {v.reading}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {v.vi}
                          </div>
                        </div>
                        <SpeakButton text={v.reading || v.jp} size="sm" />
                      </div>
                    ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
