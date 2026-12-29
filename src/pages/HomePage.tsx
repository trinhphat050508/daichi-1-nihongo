import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Flame,
  Gamepad2,
  GraduationCap,
  Layers,
  AlertCircle,
  Star,
  CheckCircle2,
  Sparkles,
  Keyboard,
  Languages,
  Shuffle,
  HelpCircle,
  PenTool,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ALL_VOCAB,
  ENABLED_LESSONS,
  GRAMMAR_BY_LESSON,
  MANIFEST,
  TOTAL_GRAMMAR,
  TOTAL_KANJI,
  TOTAL_KEY_VOCAB,
  TOTAL_SENTENCES,
  TOTAL_VOCAB,
  VOCAB_BY_LESSON,
} from '../data/loader';
import { RubyText } from '../components/RubyText';
import type { GameId } from '../types';

const QUICK_GAMES: {
  id: GameId;
  title: string;
  desc: string;
  icon: LucideIcon;
  accent: string;
}[] = [
  {
    id: 'flashcard',
    title: 'Flashcard 3D',
    desc: 'Lật thẻ, nghe phát âm & lọc từ khó',
    icon: Layers,
    accent: 'text-teal-700 bg-teal-50 dark:text-teal-300 dark:bg-teal-950/60',
  },
  {
    id: 'quiz',
    title: 'Trắc nghiệm 4 đáp án',
    desc: 'Phản xạ Nhật ↔ Việt có hẹn giờ',
    icon: HelpCircle,
    accent: 'text-indigo-700 bg-indigo-50 dark:text-indigo-300 dark:bg-indigo-950/60',
  },
  {
    id: 'matching',
    title: 'Ghép thẻ tốc độ',
    desc: 'Ghép nhanh 6 cặp từ lập kỷ lục',
    icon: Shuffle,
    accent: 'text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950/60',
  },
  {
    id: 'drill',
    title: 'Trợ từ & Gia đình',
    desc: 'Điền trợ từ & tránh nhầm 夫/ご主人',
    icon: Sparkles,
    accent: 'text-amber-700 bg-amber-50 dark:text-amber-300 dark:bg-amber-950/60',
  },
  {
    id: 'typing',
    title: 'Gõ nhanh Hiragana',
    desc: 'Luyện gõ cách đọc & nhớ mặt Kanji',
    icon: Keyboard,
    accent: 'text-rose-700 bg-rose-50 dark:text-rose-300 dark:bg-rose-950/60',
  },
];

export const HomePage: React.FC = () => {
  const {
    progress,
    masteredSet,
    reviewSet,
    understoodGrammarSet,
    setActiveTab,
    setSelectedVocabLesson,
    setSelectedGrammarLesson,
    launchGame,
  } = useApp();

  const masteredCount = progress.masteredVocabIds.length;
  const masteredKeyCount = ALL_VOCAB.filter((v) => v.key && masteredSet.has(v.id)).length;
  const reviewCount = progress.reviewVocabIds.length;
  const understoodGrammarCount = progress.understoodGrammarIds.length;
  const vocabPercent = TOTAL_VOCAB ? Math.round((masteredCount / TOTAL_VOCAB) * 100) : 0;
  const lastLesson = ENABLED_LESSONS.find((l) => l.id === progress.lastLessonId) || ENABLED_LESSONS[0];

  return (
    <div className="space-y-7">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-teal-200/70 dark:border-teal-900/60 bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 text-white p-6 sm:p-8 shadow-sm">
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-semibold">
            <span className="font-jp">
              <RubyText html="<ruby>大<rt>だい</rt></ruby><ruby>地<rt>ち</rt></ruby>①" forceFurigana={true} className="text-white [&_rt]:text-teal-100" />
            </span>
            <span className="opacity-60">·</span>
            <span>{MANIFEST.rangeLabel}</span>
            <span className="opacity-60">·</span>
            <span>Mở link học ngay</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            Học tiếng Nhật sơ cấp{' '}
            <span className="text-amber-300">chắc nền tảng, nhớ lâu</span>
          </h1>

          <p className="text-sm sm:text-base text-teal-50/90 leading-relaxed max-w-2xl">
            Trọn bộ <strong>{TOTAL_VOCAB} từ vựng</strong> có Furigana bật/tắt linh hoạt,{' '}
            <strong>{TOTAL_GRAMMAR} mẫu ngữ pháp</strong>, <strong>{TOTAL_SENTENCES} câu dịch Nhật ↔ Việt</strong>,{' '}
            <strong>{TOTAL_KANJI} chữ Kanji</strong> (bấm bất kỳ chữ Hán nào để tập viết ngay!) và bộ gõ tiếng Nhật tích hợp sẵn.
          </p>

          {/* Primary CTAs */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setSelectedVocabLesson(lastLesson.id);
                setActiveTab('vocab');
              }}
              className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white text-teal-900 hover:bg-teal-50 font-bold text-sm shadow-sm cursor-pointer transition-colors"
            >
              <BookOpen size={17} />
              <span>Học tiếp {lastLesson.title}</span>
              <ArrowRight size={15} />
            </button>

            {reviewCount > 0 ? (
              <button
                type="button"
                onClick={() => launchGame({ gameId: 'flashcard', scopeMode: 'review' })}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-bold text-sm shadow-sm cursor-pointer transition-colors"
              >
                <AlertCircle size={17} />
                <span>Ôn {reviewCount} từ hay sai</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => launchGame({ gameId: 'flashcard', scopeMode: 'key' })}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-amber-950 font-bold text-sm shadow-sm cursor-pointer transition-colors"
              >
                <Star size={17} />
                <span>Luyện {TOTAL_KEY_VOCAB} từ ★ Trọng tâm</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('sentences')}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold text-sm cursor-pointer transition-colors"
            >
              <Languages size={16} />
              <span>Viết {TOTAL_SENTENCES} câu Nhật ↔ Việt</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('kanji')}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold text-sm cursor-pointer transition-colors"
            >
              <PenTool size={16} />
              <span>Luyện viết {TOTAL_KANJI} Kanji</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('typing')}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold text-sm cursor-pointer transition-colors"
            >
              <Keyboard size={16} />
              <span>Đánh máy tiếng Nhật</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('games')}
              className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/20 font-semibold text-sm cursor-pointer transition-colors"
            >
              <Gamepad2 size={17} />
              <span>5 Trò chơi</span>
            </button>
          </div>
        </div>
      </section>

      {/* Live Stats Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
            <span>Từ vựng đã thuộc</span>
            <CheckCircle2 size={16} className="text-teal-600 dark:text-teal-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {masteredCount}
            </span>
            <span className="text-sm font-semibold text-slate-400">/ {TOTAL_VOCAB}</span>
          </div>
          <div className="mt-2.5 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-teal-600 dark:bg-teal-400 transition-all duration-300"
              style={{ width: `${vocabPercent}%` }}
            />
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            ★ Trọng tâm: {masteredKeyCount}/{TOTAL_KEY_VOCAB}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
            <span>Ngữ pháp đã hiểu</span>
            <GraduationCap size={16} className="text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {understoodGrammarCount}
            </span>
            <span className="text-sm font-semibold text-slate-400">/ {TOTAL_GRAMMAR}</span>
          </div>
          <div className="mt-2.5 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-300"
              style={{
                width: `${TOTAL_GRAMMAR ? Math.round((understoodGrammarCount / TOTAL_GRAMMAR) * 100) : 0}%`,
              }}
            />
          </div>
          <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {ENABLED_LESSONS.length} bài đang mở
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('progress')}
          className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-amber-400 dark:hover:border-amber-600 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
            <span>Từ cần ôn lại</span>
            <AlertCircle size={16} className="text-amber-500" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-amber-600 dark:text-amber-400">
              {reviewCount}
            </span>
            <span className="text-xs font-medium text-slate-400">từ khó</span>
          </div>
          <div className="mt-3 text-[11px] font-semibold text-teal-700 dark:text-teal-400">
            {reviewCount > 0 ? 'Bấm để xem & ôn ngay →' : 'Chưa có từ bị đánh dấu sai'}
          </div>
        </button>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
            <span>Chuỗi ngày học</span>
            <Flame size={16} className="text-orange-500" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {progress.streakDays}
            </span>
            <span className="text-xs font-semibold text-slate-400">ngày liên tiếp</span>
          </div>
          <div className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
            {progress.lastStudyDate
              ? `Học gần nhất: ${progress.lastStudyDate}`
              : 'Đánh dấu 1 từ để bắt đầu streak!'}
          </div>
        </div>
      </section>

      {/* Quick Launch Mini-Games */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Luyện tập nhanh với 5 trò chơi
          </h2>
          <button
            type="button"
            onClick={() => setActiveTab('games')}
            className="text-xs font-bold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
          >
            Xem tất cả →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {QUICK_GAMES.map(({ id, title, desc, icon: Icon, accent }) => (
            <button
              key={id}
              type="button"
              onClick={() => launchGame({ gameId: id })}
              className="group text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-teal-400 dark:hover:border-teal-600 hover:shadow-md transition-all cursor-pointer flex flex-col gap-2.5"
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${accent}`}>
                <Icon size={20} />
              </div>
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors">
                  {title}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                  {desc}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Lesson Roadmap (Dynamically generated from manifest.json) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Lộ trình học theo từng bài ({MANIFEST.rangeLabel})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chọn bài để học từ vựng, xem ngữ pháp hoặc lật Flashcard ngay
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {ENABLED_LESSONS.map((lesson) => {
            const words = VOCAB_BY_LESSON[lesson.id] || [];
            const grams = GRAMMAR_BY_LESSON[lesson.id] || [];
            const doneWords = words.filter((w) => masteredSet.has(w.id)).length;
            const doneGrams = grams.filter((g) => understoodGrammarSet.has(g.id)).length;
            const pct = words.length ? Math.round((doneWords / words.length) * 100) : 0;

            return (
              <div
                key={lesson.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3 hover:border-teal-300 dark:hover:border-teal-700 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 text-xs font-extrabold">
                        {lesson.title}
                      </span>
                      <span className="font-jp text-xs text-slate-400">{lesson.jpTitle}</span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">
                      {lesson.vocabCount} từ · {lesson.grammarCount} mẫu
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white leading-snug">
                    {lesson.subtitle}
                  </h3>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      <span>Từ vựng: {doneWords}/{words.length}</span>
                      <span>Ngữ pháp: {doneGrams}/{grams.length}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-teal-600 dark:bg-teal-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedVocabLesson(lesson.id);
                        setActiveTab('vocab');
                      }}
                      className="py-1.5 rounded-lg bg-slate-100 hover:bg-teal-50 hover:text-teal-800 dark:bg-slate-800 dark:hover:bg-teal-950/70 dark:hover:text-teal-300 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                    >
                      Từ vựng
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGrammarLesson(lesson.id);
                        setActiveTab('grammar');
                      }}
                      className="py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-800 dark:bg-slate-800 dark:hover:bg-indigo-950/70 dark:hover:text-indigo-300 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                    >
                      Ngữ pháp
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        launchGame({
                          gameId: 'flashcard',
                          scopeMode: 'lessons',
                          lessons: [lesson.id],
                        })
                      }
                      className="py-1.5 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Flashcard
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
