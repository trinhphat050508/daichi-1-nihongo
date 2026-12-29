import React, { useState } from 'react';
import { Check, Eye, EyeOff, Flag, PenTool } from 'lucide-react';
import type { KanjiItem } from '../../types';
import { useApp } from '../../context/AppContext';
import { RubyText } from '../RubyText';
import { SpeakButton } from '../SpeakButton';

interface KanjiDetailCardProps {
  kanji: KanjiItem;
  onPracticeThis?: (kanji: KanjiItem) => void;
  compact?: boolean;
}

export const KanjiDetailCard: React.FC<KanjiDetailCardProps> = ({
  kanji,
  onPracticeThis,
  compact = false,
}) => {
  const { progress, kanjiMasteredSet, setKanjiStatus } = useApp();
  const [localFurigana, setLocalFurigana] = useState<boolean>(progress.settings.showFurigana);

  const isMastered = kanjiMasteredSet.has(kanji.id);

  // Pick best natural Japanese reading for the Kanji's own SpeakButton
  const primarySpeakText =
    (kanji.kun[0] || kanji.on[0] || kanji.char)
      .replace(/[()*]/g, '')
      .replace(/-/g, '')
      .trim() || kanji.char;

  return (
    <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-xs">
      {/* Top Hero Row: Big Kanji + Meta + Audio + Status Toggle */}
      <div className="flex items-start gap-4">
        <div className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-2xl border-2 border-teal-200 dark:border-teal-800/80 bg-teal-50/70 dark:bg-teal-950/50 flex items-center justify-center">
          <span className="font-jp text-5xl sm:text-6xl font-bold text-slate-900 dark:text-white leading-none">
            {kanji.char}
          </span>
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-mono text-xs font-extrabold">
                #{kanji.id}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-mono text-xs font-bold">
                {kanji.strokes} nét
              </span>
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                  isMastered
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                }`}
              >
                {isMastered ? 'Đã thuộc viết' : 'Cần luyện thêm'}
              </span>
            </div>

            <SpeakButton text={primarySpeakText} size="md" label="Nghe chữ" />
          </div>

          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
            Nghĩa chính: <span className="text-teal-700 dark:text-teal-400">{kanji.meaning}</span>
          </p>

          {/* Kun & On Readings Separated Clearly */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
            <div className="px-3 py-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                Âm Kun (Hiragana)
              </div>
              <div className="font-jp text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {kanji.kun.length > 0 ? kanji.kun.join('、') : '—'}
              </div>
            </div>

            <div className="px-3 py-2 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/50">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
                Âm On (Katakana)
              </div>
              <div className="font-jp text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                {kanji.on.length > 0 ? kanji.on.join('、') : '—'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons: Mastery Toggle & Load to Trace */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setKanjiStatus(kanji.id, isMastered ? 'needs_practice' : 'practiced')}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              isMastered
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-500'
            }`}
          >
            {isMastered ? <Check size={14} /> : <Flag size={13} />}
            <span>{isMastered ? 'Đã thuộc viết' : 'Đánh dấu đã thuộc'}</span>
          </button>

          {onPracticeThis && (
            <button
              type="button"
              onClick={() => onPracticeThis(kanji)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/70 dark:hover:bg-teal-900/70 text-teal-800 dark:text-teal-200 text-xs font-bold cursor-pointer transition-colors"
            >
              <PenTool size={13} />
              <span>Đồ theo chữ này</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setLocalFurigana((v) => !v)}
          className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
            localFurigana
              ? 'border-teal-500/40 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
              : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500'
          }`}
          title="Bật / tắt Furigana cho các từ vựng bên dưới để tự kiểm tra cách đọc"
        >
          {localFurigana ? <Eye size={13} /> : <EyeOff size={13} />}
          <span>{localFurigana ? 'Ẩn Furigana' : 'Hiện Furigana'}</span>
        </button>
      </div>

      {/* Vocabulary List with Mandatory <ruby> + Full Hiragana Reading + Vietnamese Meaning + Audio */}
      {!compact && (
        <div className="space-y-2">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Từ vựng tiêu biểu ({kanji.words.length} từ)
          </div>

          <div className="space-y-2">
            {kanji.words.map((w, idx) => (
              <div
                key={`${kanji.id}-w-${idx}`}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <RubyText
                      html={w.ruby}
                      forceFurigana={localFurigana}
                      className="text-lg font-bold text-slate-900 dark:text-white jp-line"
                    />
                    {localFurigana && (
                      <span className="font-jp text-xs font-semibold px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-teal-700 dark:text-teal-300">
                        {w.reading}
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium">
                    {w.vi}
                  </p>
                </div>

                <SpeakButton text={w.reading || w.jp} size="sm" className="shrink-0" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
