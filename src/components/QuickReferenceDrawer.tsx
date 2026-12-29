import React, { useState } from 'react';
import { X, Users, Sparkles, GraduationCap } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ALL_GRAMMAR, ENABLED_LESSONS, FAMILY_PAIRS, PARTICLES } from '../data/loader';
import { RubyText } from './RubyText';
import { SpeakButton } from './SpeakButton';

export const QuickReferenceDrawer: React.FC = () => {
  const { showQuickRef, setShowQuickRef } = useApp();
  const [subTab, setSubTab] = useState<'particles' | 'family' | 'grammar'>('particles');
  const [grammarLesson, setGrammarLesson] = useState<number>(1);

  if (!showQuickRef) return null;

  const filteredGrammar = ALL_GRAMMAR.filter((g) => g.lesson === grammarLesson);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-xs"
      onClick={() => setShowQuickRef(false)}
    >
      <div
        className="w-full max-w-xl h-full bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-base text-slate-900 dark:text-white">
              Bảng tra cứu nhanh
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Xem nhanh trợ từ, gia đình &amp; ngữ pháp ngay khi đang luyện tập
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowQuickRef(false)}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Đóng bảng tra cứu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-4 pt-3 pb-2 border-b border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-1.5">
          {[
            { id: 'particles' as const, label: 'Trợ từ (15)', icon: Sparkles },
            { id: 'family' as const, label: 'Gia đình (13)', icon: Users },
            { id: 'grammar' as const, label: 'Ngữ pháp', icon: GraduationCap },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                subTab === id
                  ? 'bg-teal-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {subTab === 'particles' &&
            PARTICLES.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-jp font-bold text-lg text-teal-700 dark:text-teal-400">
                      {p.particle}
                    </span>
                    <span className="text-xs font-mono text-slate-500">({p.reading})</span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Bài {p.lessons.join(', ')}
                  </span>
                </div>
                <ul className="text-xs text-slate-700 dark:text-slate-300 list-disc pl-4 space-y-0.5 mb-2">
                  {p.functions.map((fn, i) => (
                    <li key={i}>{fn}</li>
                  ))}
                </ul>
                {p.examples[0] && (
                  <div className="text-xs bg-white dark:bg-slate-900/80 px-2.5 py-1.5 rounded-lg border border-slate-200/70 dark:border-slate-700/70">
                    <RubyText html={p.examples[0].ruby} className="text-sm jp-line block" />
                    <span className="text-slate-500 dark:text-slate-400">{p.examples[0].vi}</span>
                  </div>
                )}
              </div>
            ))}

          {subTab === 'family' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                  <tr>
                    <th className="text-left px-3 py-2">Quan hệ</th>
                    <th className="text-left px-3 py-2">Gia đình tôi</th>
                    <th className="text-left px-3 py-2">Gia đình người khác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {FAMILY_PAIRS.map((f) => (
                    <tr
                      key={f.id}
                      className={f.key ? 'bg-amber-50/40 dark:bg-amber-950/15' : ''}
                    >
                      <td className="px-3 py-2 font-semibold text-slate-800 dark:text-slate-200">
                        {f.relation}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          <RubyText html={f.ownRuby} className="text-sm jp-line" />
                          <SpeakButton text={f.ownReading} size="sm" className="h-6 w-6" />
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          <RubyText html={f.otherRuby} className="text-sm jp-line" />
                          <SpeakButton text={f.otherReading} size="sm" className="h-6 w-6" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {subTab === 'grammar' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {ENABLED_LESSONS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setGrammarLesson(l.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      grammarLesson === l.id
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    B{l.id}
                  </button>
                ))}
              </div>
              {filteredGrammar.map((g) => (
                <div
                  key={g.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-teal-700 dark:text-teal-400">
                      {g.code} · {g.title}
                    </span>
                  </div>
                  <div className="px-2.5 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/50 border-l-3 border-teal-600 text-sm font-semibold">
                    <RubyText html={g.formula} className="jp-line" />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{g.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
