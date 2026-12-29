import React from 'react';
import { Star, AlertCircle, BookOpen, FolderKanban } from 'lucide-react';
import { ENABLED_LESSONS, VOCAB_GROUPS } from '../../data/loader';
import type { VocabGroupId } from '../../types';

export type ScopeMode = 'lessons' | 'group' | 'key' | 'review';

export interface ScopeConfig {
  mode: ScopeMode;
  lessons: number[];
  group: VocabGroupId;
  keyOnly: boolean;
}

interface ScopeSelectorProps {
  config: ScopeConfig;
  onChange: (next: ScopeConfig) => void;
  poolCount: number;
  reviewCount: number;
}

export const ScopeSelector: React.FC<ScopeSelectorProps> = ({
  config,
  onChange,
  poolCount,
  reviewCount,
}) => {
  const toggleLesson = (id: number) => {
    const exists = config.lessons.includes(id);
    const nextLessons = exists
      ? config.lessons.filter((x) => x !== id)
      : [...config.lessons, id].sort((a, b) => a - b);
    onChange({
      ...config,
      mode: 'lessons',
      lessons: nextLessons.length ? nextLessons : [id],
    });
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Chọn phạm vi luyện tập
        </span>
        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300">
          Đang chọn: {poolCount} từ
        </span>
      </div>

      {/* 4 Scope Mode Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { id: 'lessons' as const, label: 'Theo bài (1–11)', icon: BookOpen },
          { id: 'group' as const, label: 'Theo nhóm từ', icon: FolderKanban },
          { id: 'key' as const, label: 'Chỉ ★ Trọng tâm', icon: Star },
          {
            id: 'review' as const,
            label: `Từ hay sai (${reviewCount})`,
            icon: AlertCircle,
          },
        ].map(({ id, label, icon: Icon }) => {
          const active = config.mode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange({ ...config, mode: id })}
              className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                active
                  ? 'border-teal-600 bg-teal-700 text-white shadow-xs'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-teal-400'
              }`}
            >
              <Icon size={14} />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Multi-lesson selector */}
      {config.mode === 'lessons' && (
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Bấm chọn 1 hoặc nhiều bài cùng lúc:
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onChange({ ...config, lessons: ENABLED_LESSONS.map((l) => l.id) })
                }
                className="text-teal-700 dark:text-teal-400 font-semibold hover:underline cursor-pointer"
              >
                Chọn tất cả
              </button>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <button
                type="button"
                onClick={() => onChange({ ...config, lessons: [ENABLED_LESSONS[0].id] })}
                className="text-slate-500 hover:underline cursor-pointer"
              >
                Chỉ Bài 1
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ENABLED_LESSONS.map((l) => {
              const selected = config.lessons.includes(l.id);
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => toggleLesson(l.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                    selected
                      ? 'border-teal-600 bg-teal-50 text-teal-900 dark:bg-teal-950/80 dark:text-teal-200 dark:border-teal-500'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:border-teal-400'
                  }`}
                >
                  {l.title}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Group selector */}
      {config.mode === 'group' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
          {VOCAB_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onChange({ ...config, group: g.id })}
              className={`px-3 py-2 rounded-xl text-xs font-bold border text-left transition-all cursor-pointer ${
                config.group === g.id
                  ? 'border-teal-600 bg-teal-50 text-teal-900 dark:bg-teal-950/80 dark:text-teal-200 dark:border-teal-500'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:border-teal-400'
              }`}
            >
              {g.shortLabel}
            </button>
          ))}
        </div>
      )}

      {/* Optional extra keyOnly toggle for lessons / group */}
      {(config.mode === 'lessons' || config.mode === 'group') && (
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={config.keyOnly}
            onChange={(e) => onChange({ ...config, keyOnly: e.target.checked })}
            className="rounded border-slate-300 text-teal-700 focus:ring-teal-500"
          />
          <span>Chỉ lọc các từ ★ Trọng tâm trong phạm vi này</span>
        </label>
      )}
    </div>
  );
};
