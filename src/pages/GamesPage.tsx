import React, { useEffect, useMemo, useState } from 'react';
import {
  HelpCircle,
  Keyboard,
  Layers,
  Play,
  Shuffle,
  Sparkles,
  Trophy,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_VOCAB, ENABLED_LESSONS } from '../data/loader';
import type { GameId } from '../types';
import { ScopeSelector, type ScopeConfig } from '../components/games/ScopeSelector';
import { FlashcardGame } from '../components/games/FlashcardGame';
import { QuizGame } from '../components/games/QuizGame';
import { MatchingGame } from '../components/games/MatchingGame';
import { DrillGame } from '../components/games/DrillGame';
import { TypingGame } from '../components/games/TypingGame';

const GAME_CARDS: {
  id: GameId;
  title: string;
  subtitle: string;
  minWords: number;
  icon: LucideIcon;
  badgeColor: string;
}[] = [
  {
    id: 'flashcard',
    title: 'Flashcard 3D lật thẻ',
    subtitle: 'Lật Nhật ↔ Việt, nghe phát âm ja-JP, vuốt hoặc dùng phím mũi tên để lọc Đã thuộc / Cần ôn.',
    minWords: 1,
    icon: Layers,
    badgeColor: 'bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300',
  },
  {
    id: 'quiz',
    title: 'Trắc nghiệm phản xạ (4 đáp án)',
    subtitle: 'Đổi chiều Nhật ↔ Việt, đồng hồ đếm ngược tùy chọn (Tắt / 10s / 15s), tính điểm & chuỗi streak.',
    minWords: 4,
    icon: HelpCircle,
    badgeColor: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
  },
  {
    id: 'matching',
    title: 'Ghép thẻ tốc độ (6 cặp)',
    subtitle: 'Ghép nhanh 6 cặp từ Nhật – Việt ngẫu nhiên, bấm giờ từng giây và lưu kỷ lục cá nhân.',
    minWords: 4,
    icon: Shuffle,
    badgeColor: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  {
    id: 'drill',
    title: 'Luyện Trợ từ & Gia đình',
    subtitle: 'Điền trợ từ (は/が/を/で/に/へ/と/や/から/まで/より/の/も) & phân biệt 夫/ご主人, 妻/奥さん có giải thích.',
    minWords: 0,
    icon: Sparkles,
    badgeColor: 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
  },
  {
    id: 'typing',
    title: 'Gõ nhanh cách đọc (Typing)',
    subtitle: 'Nhìn mặt chữ Kanji (ẩn Furigana) hoặc nghĩa tiếng Việt rồi gõ cách đọc Hiragana chuẩn.',
    minWords: 1,
    icon: Keyboard,
    badgeColor: 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
  },
];

export const GamesPage: React.FC = () => {
  const { progress, reviewSet, gamePreset, clearGamePreset } = useApp();

  const [scope, setScope] = useState<ScopeConfig>({
    mode: 'lessons',
    lessons: [progress.lastLessonId || 1],
    group: 'verbs',
    keyOnly: false,
  });

  const [activeGame, setActiveGame] = useState<GameId | null>(null);

  // Consume deep-link preset (e.g. clicking "Flashcard bài này" or "Ôn từ hay sai")
  useEffect(() => {
    if (!gamePreset) return;
    setScope((prev) => ({
      mode: gamePreset.scopeMode || prev.mode,
      lessons: gamePreset.lessons || prev.lessons,
      group: gamePreset.group || prev.group,
      keyOnly: gamePreset.keyOnly ?? prev.keyOnly,
    }));
    if (gamePreset.gameId) {
      setActiveGame(gamePreset.gameId);
    }
    clearGamePreset();
  }, [gamePreset, clearGamePreset]);

  const selectedWords = useMemo(() => {
    if (scope.mode === 'key') {
      return ALL_VOCAB.filter((w) => w.key);
    }
    if (scope.mode === 'review') {
      return ALL_VOCAB.filter((w) => reviewSet.has(w.id));
    }
    if (scope.mode === 'group') {
      return ALL_VOCAB.filter((w) => w.group === scope.group && (!scope.keyOnly || w.key));
    }
    const lessonSet = new Set(scope.lessons);
    return ALL_VOCAB.filter((w) => lessonSet.has(w.lesson) && (!scope.keyOnly || w.key));
  }, [scope, reviewSet]);

  // If user launched a game with empty review pool, gracefully stay on hub with message
  const effectiveActiveGame =
    activeGame && activeGame !== 'drill' && selectedWords.length === 0 ? null : activeGame;

  if (effectiveActiveGame === 'flashcard') {
    return <FlashcardGame words={selectedWords} onExit={() => setActiveGame(null)} />;
  }
  if (effectiveActiveGame === 'quiz') {
    return <QuizGame words={selectedWords} onExit={() => setActiveGame(null)} />;
  }
  if (effectiveActiveGame === 'matching') {
    return <MatchingGame words={selectedWords} onExit={() => setActiveGame(null)} />;
  }
  if (effectiveActiveGame === 'drill') {
    const drillLessons =
      scope.mode === 'lessons' ? scope.lessons : ENABLED_LESSONS.map((l) => l.id);
    return <DrillGame selectedLessons={drillLessons} onExit={() => setActiveGame(null)} />;
  }
  if (effectiveActiveGame === 'typing') {
    return <TypingGame words={selectedWords} onExit={() => setActiveGame(null)} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Trò chơi luyện tập phản xạ
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Chọn phạm vi bài học, nhóm từ hoặc danh sách từ hay sai, rồi bấm vào 1 trong 5 trò chơi bên dưới.
        </p>
      </div>

      {/* Unified Scope Selector */}
      <ScopeSelector
        config={scope}
        onChange={setScope}
        poolCount={selectedWords.length}
        reviewCount={reviewSet.size}
      />

      {scope.mode === 'review' && selectedWords.length === 0 && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
          Danh sách <strong>Từ hay sai</strong> hiện đang trống. Hãy chọn phạm vi <strong>Theo bài</strong> hoặc{' '}
          <strong>★ Trọng tâm</strong> để bắt đầu chơi; các từ bạn đánh dấu cờ hoặc làm sai sẽ tự động được gom vào đây!
        </div>
      )}

      {/* 5 Mini-game Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {GAME_CARDS.map(({ id, title, subtitle, minWords, icon: Icon, badgeColor }) => {
          const disabled = id !== 'drill' && selectedWords.length < minWords;
          const recordLabel =
            id === 'quiz' && progress.records.quizBestScore > 0
              ? `Kỷ lục: ${progress.records.quizBestScore}đ (streak ${progress.records.quizBestStreak})`
              : id === 'matching' && progress.records.matchingBestSeconds !== null
                ? `Kỷ lục: ${progress.records.matchingBestSeconds.toFixed(1)}s`
                : id === 'drill' && progress.records.drillBestAccuracy > 0
                  ? `Chính xác cao nhất: ${progress.records.drillBestAccuracy}%`
                  : id === 'typing' && progress.records.typingBestScore > 0
                    ? `Kỷ lục: ${progress.records.typingBestScore}đ`
                    : null;

          return (
            <div
              key={id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 hover:border-teal-400 dark:hover:border-teal-600 transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${badgeColor}`}>
                    <Icon size={22} />
                  </div>
                  {recordLabel && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                      <Trophy size={11} />
                      <span>{recordLabel}</span>
                    </span>
                  )}
                </div>
                <div>
                  <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                    {title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                    {subtitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={disabled}
                onClick={() => setActiveGame(id)}
                className={`w-full h-10 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors ${
                  disabled
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                    : 'bg-teal-700 hover:bg-teal-600 text-white cursor-pointer'
                }`}
              >
                <Play size={14} />
                <span>
                  {disabled
                    ? `Cần tối thiểu ${minWords} từ trong phạm vi`
                    : id === 'drill'
                      ? 'Vào luyện Trợ từ & Gia đình'
                      : `Bắt đầu (${selectedWords.length} từ)`}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
