import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  GraduationCap,
  Search,
  Sparkles,
  Users,
  Gamepad2,
  Info,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ALL_GRAMMAR,
  ENABLED_LESSONS,
  FAMILY_PAIRS,
  PARTICLES,
  TOTAL_GRAMMAR,
} from '../data/loader';
import { RubyText } from '../components/RubyText';
import { SpeakButton } from '../components/SpeakButton';
import { stripVietnameseDiacritics } from '../utils/japanese';

type GrammarSubTab = 'patterns' | 'family' | 'particles';

export const GrammarPage: React.FC = () => {
  const {
    selectedGrammarLesson,
    setSelectedGrammarLesson,
    understoodGrammarSet,
    toggleGrammarUnderstood,
    launchGame,
  } = useApp();

  const [subTab, setSubTab] = useState<GrammarSubTab>('patterns');
  const [search, setSearch] = useState('');

  const filteredPatterns = useMemo(() => {
    const q = stripVietnameseDiacritics(search.trim());
    const pool = q
      ? ALL_GRAMMAR
      : ALL_GRAMMAR.filter((g) => g.lesson === selectedGrammarLesson);

    if (!q) return pool;
    return pool.filter(
      (g) =>
        stripVietnameseDiacritics(g.title).includes(q) ||
        stripVietnameseDiacritics(g.explanation).includes(q) ||
        g.formula.toLowerCase().includes(q)
    );
  }, [search, selectedGrammarLesson]);

  const activeLesson = ENABLED_LESSONS.find((l) => l.id === selectedGrammarLesson);

  return (
    <div className="space-y-5">
      {/* Header & Sub-tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Ngữ pháp, Gia đình &amp; Trợ từ
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Đã đánh dấu hiểu{' '}
            <strong className="text-teal-700 dark:text-teal-400">
              {understoodGrammarSet.size}/{TOTAL_GRAMMAR}
            </strong>{' '}
            mẫu câu ngữ pháp
          </p>
        </div>

        <div className="inline-flex rounded-xl p-1 bg-slate-200/70 dark:bg-slate-800 self-start">
          {[
            { id: 'patterns' as const, label: `Ngữ pháp (${TOTAL_GRAMMAR})`, icon: GraduationCap },
            { id: 'family' as const, label: `Gia đình (${FAMILY_PAIRS.length})`, icon: Users },
            { id: 'particles' as const, label: `Trợ từ (${PARTICLES.length})`, icon: Sparkles },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                subTab === id
                  ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: 52 GRAMMAR PATTERNS */}
      {subTab === 'patterns' && (
        <div className="space-y-4">
          {/* Search + Lesson Pills */}
          <div className="space-y-3">
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm nhanh mẫu câu (vd: so sánh, あります, ません, どう)..."
                className="w-full h-10 pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-teal-500"
              />
            </div>

            {!search.trim() && (
              <div className="flex gap-1.5 overflow-x-auto pb-1.5">
                {ENABLED_LESSONS.map((l) => {
                  const active = selectedGrammarLesson === l.id;
                  const lessonPatterns = ALL_GRAMMAR.filter((g) => g.lesson === l.id);
                  const doneCount = lessonPatterns.filter((g) => understoodGrammarSet.has(g.id)).length;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setSelectedGrammarLesson(l.id)}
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
                        {doneCount}/{l.grammarCount} mẫu
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {!search.trim() && activeLesson && (
            <div className="px-4 py-3 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-extrabold text-sm text-indigo-950 dark:text-indigo-200">
                  {activeLesson.title} ({activeLesson.jpTitle}): {activeLesson.subtitle}
                </h2>
                <p className="text-xs text-indigo-800/80 dark:text-indigo-300/80">
                  Đánh dấu "Đã hiểu" sau khi bạn tự đặt được 1 câu ví dụ cho từng mẫu.
                </p>
              </div>
              <button
                type="button"
                onClick={() => launchGame({ gameId: 'drill' })}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-bold cursor-pointer self-start sm:self-center shrink-0"
              >
                <Gamepad2 size={14} />
                <span>Luyện Trợ từ</span>
              </button>
            </div>
          )}

          {/* Pattern Cards */}
          <div className="space-y-3.5">
            {filteredPatterns.map((g) => {
              const understood = understoodGrammarSet.has(g.id);
              return (
                <article
                  key={g.id}
                  className={`rounded-2xl border p-4 sm:p-5 transition-all space-y-3 ${
                    understood
                      ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/30 dark:bg-emerald-950/15'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300">
                          Mẫu {g.code}
                        </span>
                        <span className="text-xs text-slate-400 font-semibold">Bài {g.lesson}</span>
                      </div>
                      <h3 className="font-bold text-base text-slate-900 dark:text-white">
                        {g.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleGrammarUnderstood(g.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                        understood
                          ? 'border-emerald-500 bg-emerald-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
                      }`}
                    >
                      {understood ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                      <span>{understood ? 'Đã hiểu' : 'Đánh dấu hiểu'}</span>
                    </button>
                  </div>

                  {/* Formula Box */}
                  <div className="px-3.5 py-2.5 rounded-xl bg-teal-50/80 dark:bg-teal-950/50 border-l-4 border-teal-600 text-sm sm:text-base font-bold text-slate-900 dark:text-teal-100 jp-line">
                    <RubyText html={g.formula} />
                  </div>

                  {/* Explanation */}
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {g.explanation}
                  </p>

                  {/* Examples */}
                  <div className="space-y-2">
                    {g.examples.map((ex, idx) => (
                      <div
                        key={idx}
                        className="flex items-start justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-sm sm:text-base font-medium text-slate-900 dark:text-white jp-line">
                            <RubyText html={ex.ruby} />
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{ex.vi}</p>
                        </div>
                        <SpeakButton text={ex.ruby} size="sm" className="mt-1 shrink-0" />
                      </div>
                    ))}
                  </div>

                  {/* Note */}
                  {g.note && (
                    <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border-l-3 border-amber-500 text-xs sm:text-sm text-amber-950 dark:text-amber-200">
                      <Info size={15} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                      <span>{g.note}</span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: 13 FAMILY PAIRS */}
      {subTab === 'family' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 text-xs sm:text-sm text-amber-950 dark:text-amber-100">
              <strong className="block text-sm">
                Quy tắc vàng 内 (Uchi – nhà mình) vs. 外 (Soto – nhà người khác)
              </strong>
              <p className="text-amber-900/85 dark:text-amber-200/85 leading-relaxed">
                Nói về <strong>gia đình mình</strong> với người ngoài: dùng dạng ngắn, khiêm nhường (không{' '}
                <code>お/ご</code>, không <code>さん</code>). Nói về <strong>gia đình người khác</strong>{' '}
                (hoặc gọi trực tiếp người lớn trong nhà): dùng dạng lịch sự có <code>お/ご</code> và{' '}
                <code>さん</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => launchGame({ gameId: 'drill' })}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
            >
              <Gamepad2 size={15} />
              <span>Luyện nhanh Gia đình</span>
            </button>
          </div>

          {/* Mobile stacked comparison cards (prevents mid-word kanji wrapping at 375px) */}
          <div className="sm:hidden space-y-2.5">
            {FAMILY_PAIRS.map((f) => (
              <div
                key={f.id}
                className={`rounded-2xl border p-3.5 space-y-2.5 ${
                  f.key
                    ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50/35 dark:bg-amber-950/15'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                    {f.relation}
                  </span>
                  {f.key && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200">
                      ★ Trọng tâm
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 p-2.5 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      Gia đình tôi
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <RubyText
                        html={f.ownRuby}
                        className="text-base font-bold text-slate-900 dark:text-white jp-line whitespace-nowrap"
                      />
                      <SpeakButton text={f.ownReading} size="sm" className="h-7 w-7 shrink-0" />
                    </div>
                  </div>

                  <div className="rounded-xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-800/60 p-2.5 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-teal-700 dark:text-teal-400">
                      Nhà người khác
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <RubyText
                        html={f.otherRuby}
                        className="text-base font-bold text-teal-900 dark:text-teal-200 jp-line whitespace-nowrap"
                      />
                      <SpeakButton text={f.otherReading} size="sm" className="h-7 w-7 shrink-0" />
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  {f.note} <span className="text-slate-400">· {f.source}</span>
                </p>
              </div>
            ))}
          </div>

          {/* Desktop / Tablet Table */}
          <div className="hidden sm:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-sm">
              <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-xs">
                <tr>
                  <th className="text-left px-4 py-3 font-bold">Quan hệ</th>
                  <th className="text-left px-4 py-3 font-bold">Gia đình tôi (nói với người ngoài)</th>
                  <th className="text-left px-4 py-3 font-bold">Gia đình người khác (lịch sự)</th>
                  <th className="text-left px-4 py-3 font-bold hidden md:table-cell">Ghi chú &amp; Nguồn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {FAMILY_PAIRS.map((f) => (
                  <tr
                    key={f.id}
                    className={
                      f.key
                        ? 'bg-amber-50/30 dark:bg-amber-950/15 hover:bg-amber-50/60 dark:hover:bg-amber-950/25'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }
                  >
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      <div>{f.relation}</div>
                      {f.key && (
                        <span className="inline-block mt-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200">
                          ★ Trọng tâm
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <RubyText
                          html={f.ownRuby}
                          className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white jp-line"
                        />
                        <SpeakButton text={f.ownReading} size="sm" />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        <RubyText
                          html={f.otherRuby}
                          className="text-base sm:text-lg font-semibold text-teal-800 dark:text-teal-300 jp-line"
                        />
                        <SpeakButton text={f.otherReading} size="sm" />
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-xs text-slate-600 dark:text-slate-400">
                      <p>{f.note}</p>
                      <span className="text-[11px] text-slate-400">{f.source}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: 15 PARTICLES */}
      {subTab === 'particles' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-teal-200/80 dark:border-teal-900/60 bg-teal-50/60 dark:bg-teal-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-teal-950 dark:text-teal-100">
              <strong>Phụ lục 15 trợ từ cốt lõi (Bài 1–11)</strong> — Nắm chắc sự khác biệt giữa{' '}
              <code>は / が / を / で / に / へ / と / や</code> để không bị mất điểm khi đặt câu.
            </div>
            <button
              type="button"
              onClick={() => launchGame({ gameId: 'drill' })}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold shrink-0 cursor-pointer transition-colors"
            >
              <Gamepad2 size={15} />
              <span>Luyện điền trợ từ</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {PARTICLES.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="h-10 min-w-10 px-2.5 rounded-xl bg-teal-700 text-white font-jp font-bold text-xl flex items-center justify-center">
                      {p.particle}
                    </span>
                    <div>
                      <div className="text-xs font-mono font-semibold text-slate-500">
                        Đọc là: <strong className="text-slate-900 dark:text-white">{p.reading}</strong>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Xuất hiện ở Bài {p.lessons.join(', ')}
                      </div>
                    </div>
                  </div>
                  {p.key && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200">
                      Hay thi
                    </span>
                  )}
                </div>

                <ul className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc pl-4 space-y-1">
                  {p.functions.map((fn, idx) => (
                    <li key={idx}>{fn}</li>
                  ))}
                </ul>

                <div className="space-y-1.5">
                  {p.examples.map((ex, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs"
                    >
                      <div>
                        <RubyText
                          html={ex.ruby}
                          className="text-sm font-medium text-slate-900 dark:text-white jp-line block"
                        />
                        <span className="text-slate-500 dark:text-slate-400">{ex.vi}</span>
                      </div>
                      <SpeakButton text={ex.ruby} size="sm" />
                    </div>
                  ))}
                </div>

                {p.tip && (
                  <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-1.5 rounded-lg">
                    💡 {p.tip}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
