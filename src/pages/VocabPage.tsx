import React, { useMemo, useState } from 'react';
import {
  Check,
  Flag,
  Layers,
  Search,
  Star,
  X,
  HelpCircle,
  BookOpen,
  FolderKanban,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ALL_VOCAB,
  ENABLED_LESSONS,
  VOCAB_GROUPS,
  TOTAL_KEY_VOCAB,
  TOTAL_VOCAB,
} from '../data/loader';
import type { VocabGroupId } from '../types';
import { RubyText } from '../components/RubyText';
import { SpeakButton } from '../components/SpeakButton';
import { JapaneseInput } from '../components/JapaneseInput';
import { convertRomajiToKana } from '../utils/ime';
import { katakanaToHiragana, stripVietnameseDiacritics } from '../utils/japanese';

type ViewMode = 'lesson' | 'group';
type StatusFilter = 'all' | 'unlearned' | 'review' | 'mastered';

export const VocabPage: React.FC = () => {
  const {
    selectedVocabLesson,
    setSelectedVocabLesson,
    setLastLessonId,
    masteredSet,
    reviewSet,
    markMastered,
    markReview,
    launchGame,
  } = useApp();

  const [viewMode, setViewMode] = useState<ViewMode>('lesson');
  const [selectedGroup, setSelectedGroup] = useState<VocabGroupId>('verbs');
  const [selectedSubPos, setSelectedSubPos] = useState<string>('all');
  const [keyOnly, setKeyOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');

  const activeGroupMeta = useMemo(
    () => VOCAB_GROUPS.find((g) => g.id === selectedGroup)!,
    [selectedGroup]
  );

  const handleSelectLesson = (id: number) => {
    setSelectedVocabLesson(id);
    setLastLessonId(id);
  };

  const handleSelectGroup = (gid: VocabGroupId) => {
    setSelectedGroup(gid);
    setSelectedSubPos('all');
  };

  // Base pool before text search (unless user is typing a global search)
  const filteredWords = useMemo(() => {
    const q = query.trim();
    const qVi = stripVietnameseDiacritics(q);
    const qKana = katakanaToHiragana(q.toLowerCase());
    const qRomajiToKana =
      /^[a-zA-Z\-']+$/.test(q) ? convertRomajiToKana(q, 'hiragana', true) : '';

    // When user types a search query, search across ALL 714 words if they want, or within scope?
    // Searching across current scope when query is empty, and across ALL lessons if user types >= 1 char while keeping keyOnly/statusFilter!
    const pool = q
      ? ALL_VOCAB
      : viewMode === 'lesson'
        ? ALL_VOCAB.filter((w) => w.lesson === selectedVocabLesson)
        : ALL_VOCAB.filter((w) => {
            if (w.group !== selectedGroup) return false;
            if (selectedSubPos !== 'all' && w.pos !== selectedSubPos) return false;
            return true;
          });

    return pool.filter((w) => {
      if (keyOnly && !w.key) return false;
      if (statusFilter === 'mastered' && !masteredSet.has(w.id)) return false;
      if (statusFilter === 'review' && !reviewSet.has(w.id)) return false;
      if (statusFilter === 'unlearned' && masteredSet.has(w.id)) return false;

      if (!q) return true;
      const matchJp = w.jp.toLowerCase().includes(q.toLowerCase());
      const wordHira = katakanaToHiragana(w.reading.toLowerCase());
      const matchReading =
        wordHira.includes(qKana) || (qRomajiToKana.length > 0 && wordHira.includes(qRomajiToKana));
      const matchVi = stripVietnameseDiacritics(w.vi).includes(qVi);
      const matchPos = stripVietnameseDiacritics(w.pos).includes(qVi);
      return matchJp || matchReading || matchVi || matchPos;
    });
  }, [
    query,
    viewMode,
    selectedVocabLesson,
    selectedGroup,
    selectedSubPos,
    keyOnly,
    statusFilter,
    masteredSet,
    reviewSet,
  ]);

  // Count per group for badges
  const groupCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const w of ALL_VOCAB) {
      if (keyOnly && !w.key) continue;
      map[w.group] = (map[w.group] || 0) + 1;
    }
    return map;
  }, [keyOnly]);

  const activeLessonMeta = ENABLED_LESSONS.find((l) => l.id === selectedVocabLesson);

  return (
    <div className="space-y-5">
      {/* Header & Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Kho từ vựng Daichi 1
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Tổng cộng <strong>{TOTAL_VOCAB} từ</strong> ({TOTAL_KEY_VOCAB} từ{' '}
            <span className="text-amber-600 dark:text-amber-400 font-semibold">★ Trọng tâm</span>) ·
            Bấm loa để nghe phát âm <code className="text-xs">ja-JP</code>
          </p>
        </div>

        <div className="inline-flex rounded-xl p-1 bg-slate-200/70 dark:bg-slate-800 self-start">
          <button
            type="button"
            onClick={() => setViewMode('lesson')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'lesson'
                ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen size={14} />
            <span>Theo từng bài</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('group')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'group'
                ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FolderKanban size={14} />
            <span>Theo nhóm / loại từ</span>
          </button>
        </div>
      </div>

      {/* Search + Key Only + Status Filter Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          {/* Search input with Built-in IME (gõ gakkou, がっこう, 学校 hoặc tiếng Việt) */}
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
              placeholder="Tìm nhanh 714 từ (gakkou, がっこう, 学校 hoặc tiếng Việt)..."
            />
          </div>

          {/* Key Only Filter */}
          <button
            type="button"
            onClick={() => setKeyOnly((v) => !v)}
            aria-pressed={keyOnly}
            className={`inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl text-xs font-bold border transition-all cursor-pointer shrink-0 ${
              keyOnly
                ? 'border-amber-500 bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200 dark:border-amber-500/60'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-amber-400'
            }`}
          >
            <Star size={14} className={keyOnly ? 'fill-amber-500 text-amber-600' : ''} />
            <span>Chỉ hiện ★ Trọng tâm</span>
          </button>
        </div>

        {/* Status pills */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all' as const, label: 'Tất cả' },
              { id: 'unlearned' as const, label: 'Chưa thuộc' },
              { id: 'review' as const, label: `Cần ôn lại (${reviewSet.size})` },
              { id: 'mastered' as const, label: `Đã thuộc (${masteredSet.size})` },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === st.id
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {query.trim() && (
            <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
              Tìm thấy {filteredWords.length} kết quả toàn bộ giáo trình
            </span>
          )}
        </div>
      </div>

      {/* Selector: Lesson pills OR Thematic Group cards */}
      {!query.trim() && viewMode === 'lesson' && (
        <div className="space-y-3">
          <div className="flex gap-1.5 overflow-x-auto pb-1.5">
            {ENABLED_LESSONS.map((l) => {
              const active = selectedVocabLesson === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => handleSelectLesson(l.id)}
                  className={`shrink-0 px-3.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'border-teal-600 bg-teal-700 text-white shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-teal-400'
                  }`}
                >
                  <div className="text-xs font-extrabold">{l.title}</div>
                  <div
                    className={`text-[11px] font-mono ${
                      active ? 'text-teal-100' : 'text-slate-400'
                    }`}
                  >
                    {l.vocabCount} từ
                  </div>
                </button>
              );
            })}
          </div>

          {activeLessonMeta && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-900/60">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm text-teal-900 dark:text-teal-200">
                    {activeLessonMeta.title} ({activeLessonMeta.jpTitle})
                  </span>
                  <span className="text-xs font-mono text-teal-700 dark:text-teal-400">
                    · Đang hiện {filteredWords.length}/{activeLessonMeta.vocabCount} từ
                  </span>
                </div>
                <p className="text-xs text-teal-800/80 dark:text-teal-300/80">
                  {activeLessonMeta.subtitle}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    launchGame({
                      gameId: 'flashcard',
                      scopeMode: 'lessons',
                      lessons: [activeLessonMeta.id],
                      keyOnly,
                    })
                  }
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  <Layers size={13} />
                  <span>Flashcard bài này</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    launchGame({
                      gameId: 'quiz',
                      scopeMode: 'lessons',
                      lessons: [activeLessonMeta.id],
                      keyOnly,
                    })
                  }
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white dark:bg-slate-800 border border-teal-300 dark:border-teal-700 text-teal-800 dark:text-teal-200 hover:bg-teal-50 text-xs font-bold cursor-pointer transition-colors"
                >
                  <HelpCircle size={13} />
                  <span>Quiz</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {!query.trim() && viewMode === 'group' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {VOCAB_GROUPS.map((g) => {
              const active = selectedGroup === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSelectGroup(g.id)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'border-teal-600 bg-teal-700 text-white shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-teal-400'
                  }`}
                >
                  <div className="text-xs font-bold leading-snug">{g.shortLabel}</div>
                  <div
                    className={`text-[11px] mt-1 font-mono ${
                      active ? 'text-teal-100' : 'text-slate-400'
                    }`}
                  >
                    {groupCounts[g.id] || 0} từ
                  </div>
                </button>
              );
            })}
          </div>

          {/* Sub-filter for Verbs (Nhóm I, II, III) & Adjectives (いA, なA) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-900/60">
            <div className="space-y-1.5">
              <div className="font-extrabold text-sm text-teal-900 dark:text-teal-200">
                {activeGroupMeta.label}{' '}
                <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">
                  ({filteredWords.length} từ)
                </span>
              </div>
              {activeGroupMeta.subPos ? (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedSubPos('all')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      selectedSubPos === 'all'
                        ? 'bg-teal-700 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-teal-200 dark:border-slate-700'
                    }`}
                  >
                    Tất cả
                  </button>
                  {activeGroupMeta.subPos.map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setSelectedSubPos(sp.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                        selectedSubPos === sp.id
                          ? 'bg-teal-700 text-white'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-teal-200 dark:border-slate-700'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-teal-800/80 dark:text-teal-300/80">
                  {activeGroupMeta.description}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  launchGame({
                    gameId: 'flashcard',
                    scopeMode: 'group',
                    group: selectedGroup,
                    keyOnly,
                  })
                }
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                <Layers size={13} />
                <span>Flashcard nhóm này</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Vocabulary List */}
      {filteredWords.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
          <p className="font-bold text-slate-700 dark:text-slate-200">
            Không có từ vựng nào khớp với bộ lọc hiện tại
          </p>
          <p className="text-xs text-slate-500">
            Hãy thử xóa từ khóa tìm kiếm hoặc tắt bộ lọc "Chỉ hiện ★ Trọng tâm".
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {filteredWords.map((word) => {
            const isMastered = masteredSet.has(word.id);
            const isReview = reviewSet.has(word.id);

            return (
              <div
                key={word.id}
                className={`rounded-2xl border p-3.5 transition-all flex items-start justify-between gap-3 ${
                  isMastered
                    ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/15'
                    : isReview
                      ? 'border-amber-300 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/20'
                      : word.key
                        ? 'border-amber-200/80 dark:border-slate-800 bg-amber-50/25 dark:bg-slate-900'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  {/* Top meta tags */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[11px] font-semibold text-slate-400">
                      B{word.lesson}.{word.order}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/80 text-teal-800 dark:text-teal-300 font-mono text-[11px] font-semibold">
                      {word.pos}
                    </span>
                    {word.key && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 text-[11px] font-bold">
                        ★ Trọng tâm
                      </span>
                    )}
                  </div>

                  {/* Japanese word with Ruby Furigana */}
                  <div className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-white jp-line break-words">
                    <RubyText html={word.ruby} />
                  </div>

                  {/* Vietnamese meaning */}
                  <p className="text-sm text-slate-700 dark:text-slate-300 font-medium leading-snug">
                    {word.vi}
                  </p>

                  {word.note && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                      {word.note}
                    </p>
                  )}
                </div>

                {/* Right action buttons: Speak, Mastered, Review */}
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <SpeakButton text={word.reading || word.jp} size="sm" />
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => markMastered(word.id)}
                      title={isMastered ? 'Bỏ đánh dấu đã thuộc' : 'Đánh dấu đã thuộc'}
                      aria-label="Đánh dấu đã thuộc"
                      className={`h-8 w-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                        isMastered
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-emerald-600 hover:border-emerald-400'
                      }`}
                    >
                      <Check size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => markReview(word.id)}
                      title={isReview ? 'Bỏ khỏi danh sách cần ôn' : 'Thêm vào từ khó / cần ôn'}
                      aria-label="Đánh dấu cần ôn lại"
                      className={`h-8 w-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                        isReview
                          ? 'border-amber-500 bg-amber-500 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-amber-600 hover:border-amber-400'
                      }`}
                    >
                      <Flag size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
