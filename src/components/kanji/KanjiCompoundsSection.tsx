import React, { useMemo, useState } from 'react';
import {
  Check,
  Flag,
  HelpCircle,
  Keyboard,
  PenTool,
  Puzzle,
  Search,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ALL_COMPOUNDS,
  ALL_KANJI,
  COMPOUND_CATEGORIES,
  TOTAL_COMPOUNDS,
} from '../../data/loader';
import type { CompoundCategoryId, KanjiItem } from '../../types';
import { RubyText } from '../RubyText';
import { extractUniqueKanji } from '../KanjiText';
import { SpeakButton } from '../SpeakButton';
import { JapaneseInput } from '../JapaneseInput';
import { convertRomajiToKana } from '../../utils/ime';
import { katakanaToHiragana, stripVietnameseDiacritics } from '../../utils/japanese';
import { CompoundMiniGames, type CompoundGameType } from './CompoundMiniGames';

interface KanjiCompoundsSectionProps {
  onOpenKanjiPractice: (kanji: KanjiItem) => void;
}

type CompoundStatusFilter = 'all' | 'special' | 'review' | 'mastered';

export const KanjiCompoundsSection: React.FC<KanjiCompoundsSectionProps> = ({
  onOpenKanjiPractice,
}) => {
  const {
    progress,
    compoundMasteredSet,
    compoundReviewSet,
    toggleRomaji,
    markCompoundMastered,
    markCompoundReview,
    openKanjiModal,
  } = useApp();

  const [category, setCategory] = useState<'all' | CompoundCategoryId>('all');
  const [statusFilter, setStatusFilter] = useState<CompoundStatusFilter>('all');
  const [query, setQuery] = useState('');
  const [activeGame, setActiveGame] = useState<CompoundGameType | null>(null);

  const showRomaji = progress.settings.showRomaji ?? true;

  const kanjiById = useMemo(() => {
    const map = new Map<string, KanjiItem>();
    for (const k of ALL_KANJI) map.set(k.id, k);
    return map;
  }, []);

  const specialCount = useMemo(
    () => ALL_COMPOUNDS.filter((c) => c.specialReading).length,
    []
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: ALL_COMPOUNDS.length };
    for (const c of ALL_COMPOUNDS) {
      counts[c.category] = (counts[c.category] || 0) + 1;
    }
    return counts;
  }, []);

  const filteredCompounds = useMemo(() => {
    const q = query.trim();
    const qLower = q.toLowerCase();
    const qVi = stripVietnameseDiacritics(q);
    const qKana = katakanaToHiragana(qLower);
    const qRomajiToKana =
      /^[a-zA-Z\-']+$/.test(q) ? convertRomajiToKana(q, 'hiragana', true) : '';

    return ALL_COMPOUNDS.filter((c) => {
      if (!q && category !== 'all' && c.category !== category) return false;
      if (statusFilter === 'special' && !c.specialReading) return false;
      if (statusFilter === 'review' && !compoundReviewSet.has(c.id)) return false;
      if (statusFilter === 'mastered' && !compoundMasteredSet.has(c.id)) return false;

      if (!q) return true;
      const cmpHira = katakanaToHiragana(c.reading);
      return (
        c.jp.includes(q) ||
        cmpHira.includes(qKana) ||
        (qRomajiToKana.length > 0 && cmpHira.includes(qRomajiToKana)) ||
        c.romaji.toLowerCase().includes(qLower) ||
        stripVietnameseDiacritics(c.vi).includes(qVi)
      );
    });
  }, [category, statusFilter, query, compoundMasteredSet, compoundReviewSet]);

  if (activeGame) {
    const gamePool = filteredCompounds.length >= 4 ? filteredCompounds : ALL_COMPOUNDS;
    return (
      <CompoundMiniGames
        gameType={activeGame}
        pool={gamePool}
        onExit={() => setActiveGame(null)}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* 3 Mini-games Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          {
            id: 'match' as const,
            title: 'Ghép 2 chữ Hán',
            desc: 'Nhìn nghĩa & cách đọc → chọn đúng 2 Kanji ghép lại (学 + 校)',
            icon: Puzzle,
            color: 'bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300',
            best: progress.records.compoundMatchBestScore || 0,
          },
          {
            id: 'quiz' as const,
            title: 'Trắc nghiệm cách đọc',
            desc: 'Ẩn Furigana → vượt bẫy biến âm (がっこう vs がくこう)',
            icon: HelpCircle,
            color: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
            best: progress.records.compoundQuizBestScore || 0,
          },
          {
            id: 'typing' as const,
            title: 'Gõ Hiragana / Romaji',
            desc: 'Nhìn cụm Kanji → gõ がっこう hoặc gakkou để qua câu',
            icon: Keyboard,
            color: 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
            best: progress.records.compoundTypingBestScore || 0,
          },
        ].map(({ id, title, desc, icon: Icon, color, best }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveGame(id)}
            className="group text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-teal-500 hover:shadow-sm transition-all cursor-pointer flex items-start gap-3"
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
              <Icon size={20} />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-sm text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-300">
                  {title}
                </span>
                {best > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 shrink-0">
                    <Trophy size={10} /> {best}đ
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">{desc}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Search + Romaji Toggle + Filters */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 min-w-0">
            <JapaneseInput
              value={query}
              onChange={setQuery}
              compact={true}
              defaultMode="romaji"
              enableKanjiConvert={true}
              showModeSwitch={true}
              showVirtualKeyboardButton={true}
              leftIcon={<Search size={16} />}
              placeholder="Tìm cụm từ (学校, がっこう, gakkou, trường học)..."
            />
          </div>

          <button
            type="button"
            onClick={toggleRomaji}
            aria-pressed={showRomaji}
            className={`h-10 px-3.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors ${
              showRomaji
                ? 'border-teal-500/40 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500'
            }`}
          >
            <span className="font-mono">ABC</span>
            <span>Romaji: {showRomaji ? 'Bật' : 'Tắt'}</span>
          </button>
        </div>

        {/* Category Pills */}
        {!query.trim() && (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                category === 'all'
                  ? 'border-teal-600 bg-teal-700 text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              Tất cả ({TOTAL_COMPOUNDS})
            </button>
            {COMPOUND_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  category === cat.id
                    ? 'border-teal-600 bg-teal-700 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cat.shortLabel} ({categoryCounts[cat.id] || 0})
              </button>
            ))}
          </div>
        )}

        {/* Status Quick Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all' as const, label: 'Tất cả' },
              { id: 'special' as const, label: `⚡ Biến âm đặc biệt (${specialCount})` },
              { id: 'review' as const, label: `Cần ôn lại (${compoundReviewSet.size})` },
              { id: 'mastered' as const, label: `Đã thuộc (${compoundMasteredSet.size})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  statusFilter === f.id
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <span className="text-xs text-slate-400 font-semibold">
            Đang hiện {filteredCompounds.length}/{TOTAL_COMPOUNDS} cụm từ
          </span>
        </div>
      </div>

      {/* Compounds Grid */}
      {filteredCompounds.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
          Không tìm thấy cụm từ Kanji nào khớp bộ lọc hiện tại.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredCompounds.map((cmp) => {
            const isMastered = compoundMasteredSet.has(cmp.id);
            const isReview = compoundReviewSet.has(cmp.id);

            return (
              <article
                key={cmp.id}
                className={`rounded-2xl border p-4 space-y-3 transition-all flex flex-col justify-between ${
                  isMastered
                    ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/15'
                    : isReview
                      ? 'border-amber-300 dark:border-amber-800/70 bg-amber-50/45 dark:bg-amber-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                {/* Header Row: Kanji + Reading + Romaji + Meaning + Actions */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {cmp.specialReading && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 text-[10px] font-extrabold">
                          <Sparkles size={10} /> Biến âm / Đặc biệt
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <RubyText
                        html={cmp.ruby}
                        className="text-2xl font-bold text-slate-900 dark:text-white jp-line"
                      />
                      <span className="font-jp text-xs font-bold px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300">
                        {cmp.reading}
                      </span>
                      {showRomaji && (
                        <span className="font-mono text-xs text-slate-400">{cmp.romaji}</span>
                      )}
                    </div>

                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {cmp.vi}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <SpeakButton text={cmp.reading} size="sm" />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => markCompoundMastered(cmp.id)}
                        title={isMastered ? 'Bỏ đã thuộc' : 'Đánh dấu đã thuộc'}
                        aria-label="Đánh dấu đã thuộc"
                        className={`h-7 w-7 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                          isMastered
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-emerald-600'
                        }`}
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => markCompoundReview(cmp.id)}
                        title={isReview ? 'Bỏ cần ôn' : 'Thêm vào cần ôn lại'}
                        aria-label="Đánh dấu cần ôn lại"
                        className={`h-7 w-7 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                          isReview
                            ? 'border-amber-500 bg-amber-500 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-amber-600'
                        }`}
                      >
                        <Flag size={13} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Constituent Kanji Breakdown (Clickable to Open Writing Practice!) */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {cmp.components.map((comp, idx) => {
                      const targetKanji = comp.id ? kanjiById.get(comp.id) : null;
                      const contextChars = extractUniqueKanji(cmp.jp);
                      return (
                        <React.Fragment key={`${cmp.id}-c-${idx}`}>
                          {idx > 0 && (
                            <span className="text-xs font-bold text-slate-400 select-none">+</span>
                          )}
                          {targetKanji ? (
                            <button
                              type="button"
                              onClick={() =>
                                openKanjiModal({ char: targetKanji.char, contextChars })
                              }
                              onDoubleClick={() => onOpenKanjiPractice(targetKanji)}
                              title={`Bấm để luyện viết chữ ${targetKanji.char} (#${targetKanji.id}) — ${comp.note}`}
                              className="group/chip inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-teal-200 dark:border-teal-800/70 bg-teal-50/60 hover:bg-teal-700 dark:bg-teal-950/40 dark:hover:bg-teal-700 text-slate-900 hover:text-white dark:text-slate-100 transition-colors cursor-pointer"
                            >
                              <span className="font-jp text-base font-extrabold leading-none">
                                {comp.char}
                              </span>
                              <span className="text-[11px] font-mono opacity-80">
                                {comp.id} · {comp.readingUsed}
                              </span>
                              <PenTool size={11} className="opacity-60 group-hover/chip:opacity-100" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                openKanjiModal({ char: comp.char, contextChars })
                              }
                              title={`${comp.note} — Bấm để mở bảng vẽ tự do`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 hover:border-indigo-500 hover:bg-indigo-50/60 dark:bg-slate-800/70 dark:hover:bg-indigo-950/50 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                            >
                              <span className="font-jp text-base font-bold leading-none">
                                {comp.char}
                              </span>
                              <span className="text-[11px] font-jp">{comp.readingUsed}</span>
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-500 dark:text-slate-400 font-semibold">
                                Chưa mở bài viết
                              </span>
                            </button>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>

                  {cmp.specialNote && (
                    <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 px-2.5 py-1.5 rounded-lg leading-snug">
                      ⚡ {cmp.specialNote}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
