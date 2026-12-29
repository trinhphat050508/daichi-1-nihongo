import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flag,
  HelpCircle,
  Languages,
  Layers,
  Lightbulb,
  PenTool,
  Puzzle,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ALL_KANJI,
  ALL_SENTENCES,
  SENTENCE_MANIFEST,
  TOTAL_SENTENCES,
} from '../data/loader';
import type { KanjiItem, SentenceItem } from '../types';
import { KanjiText, extractUniqueKanji } from '../components/KanjiText';
import { JapaneseInput } from '../components/JapaneseInput';
import { SpeakButton } from '../components/SpeakButton';
import { HintPanel } from '../components/HintPanel';
import { convertRomajiToKana, katakanaToHiraganaIme } from '../utils/ime';
import { katakanaToHiragana, shuffleArray, stripVietnameseDiacritics } from '../utils/japanese';
import { speakJapanese } from '../utils/speech';

type PracticeMode = 'vi-jp' | 'jp-vi' | 'blocks' | 'browse';
type StatusFilter = 'all' | 'unmastered' | 'review' | 'mastered';

const TAG_LABELS: { id: string; label: string }[] = [
  { id: 'all', label: 'Mọi chủ đề' },
  { id: 'grammar', label: 'Ngữ pháp' },
  { id: 'important_vocab', label: '★ Từ trọng tâm' },
  { id: 'kanji_007_054', label: 'Kanji 007–054' },
  { id: 'kanji_compound', label: 'Cụm Kanji' },
  { id: 'family', label: 'Gia đình' },
  { id: 'mixed_review', label: 'Liên bài' },
];

function normalizeJpSentence(str: string): string {
  return katakanaToHiraganaIme(
    str
      .trim()
      .replace(/[\s\u3000。、.,!?！？「」『』()（）・]/g, '')
  );
}

function isJpTranslationMatch(userRaw: string, item: SentenceItem): boolean {
  const finalized = convertRomajiToKana(userRaw, 'hiragana', true);
  const normRaw = normalizeJpSentence(userRaw);
  const normFin = normalizeJpSentence(finalized);
  if (!normRaw && !normFin) return false;

  const candidates = [
    item.jp,
    item.hiragana,
    ...(item.acceptedJp || []),
  ].map(normalizeJpSentence);

  return candidates.some((cand) => cand.length > 0 && (cand === normRaw || cand === normFin));
}

function tokenizeVietnamese(str: string): string[] {
  return stripVietnameseDiacritics(str)
    .replace(/[.,!?;:"'()\[\]—–\-\/]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);
}

function isViTranslationMatch(userRaw: string, item: SentenceItem): boolean {
  const userNorm = tokenizeVietnamese(userRaw).join(' ');
  if (!userNorm) return false;
  const userTokens = new Set(userNorm.split(' '));

  const refs = [item.vi, ...(item.acceptedVi || [])];
  for (const ref of refs) {
    const refNorm = tokenizeVietnamese(ref).join(' ');
    if (!refNorm) continue;
    if (userNorm === refNorm) return true;
    const refTokens = refNorm.split(' ');
    if (refTokens.length === 0) continue;
    let hits = 0;
    for (const t of refTokens) {
      if (userTokens.has(t)) hits++;
    }
    const recall = hits / refTokens.length;
    const precision = hits / Math.max(1, userTokens.size);
    if (recall >= 0.72 && precision >= 0.55) return true;
  }
  return false;
}

function difficultyStars(d: 1 | 2 | 3): string {
  return d === 1 ? '★ Dễ' : d === 2 ? '★★ TB' : '★★★ Khó';
}

export const SentencesPage: React.FC = () => {
  const {
    progress,
    sentenceMasteredSet,
    sentenceReviewSet,
    markSentenceMastered,
    markSentenceReview,
    recordUsedHint,
    openKanjiModal,
    recordStudyActivity,
  } = useApp();

  const [mode, setMode] = useState<PracticeMode>('vi-jp');
  const [setFilter, setSetFilter] = useState<string>('all');
  const [diffFilter, setDiffFilter] = useState<0 | 1 | 2 | 3>(0);
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [shuffledOrder, setShuffledOrder] = useState(false);

  // Practice runner state
  const [deck, setDeck] = useState<SentenceItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [jpInput, setJpInput] = useState('');
  const [viInput, setViInput] = useState('');
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2 | 3>(0);
  const [checkState, setCheckState] = useState<'idle' | 'correct' | 'wrong' | 'revealed'>('idle');
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionAnswered, setSessionAnswered] = useState(0);

  // Blocks ordering mode state
  const [blockLang, setBlockLang] = useState<'jp' | 'vi'>('jp');
  const [availableBlocks, setAvailableBlocks] = useState<{ id: number; text: string }[]>([]);
  const [selectedBlocks, setSelectedBlocks] = useState<{ id: number; text: string }[]>([]);

  // Browse expanded breakdown map
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const jpInputRef = useRef<HTMLInputElement>(null);
  const viInputRef = useRef<HTMLInputElement>(null);

  const kanjiById = useMemo(() => {
    const m = new Map<string, KanjiItem>();
    for (const k of ALL_KANJI) m.set(k.id, k);
    return m;
  }, []);

  const filteredSentences = useMemo(() => {
    const q = searchQuery.trim();
    const qLower = q.toLowerCase();
    const qVi = stripVietnameseDiacritics(q);
    const qKana = katakanaToHiragana(qLower);
    const qRomajiKana = /^[a-zA-Z\-'\s]+$/.test(q)
      ? convertRomajiToKana(q.replace(/\s+/g, ''), 'hiragana', true)
      : '';

    return ALL_SENTENCES.filter((s) => {
      if (setFilter !== 'all' && s.setId !== setFilter) return false;
      if (diffFilter !== 0 && s.difficulty !== diffFilter) return false;
      if (tagFilter !== 'all' && !(s.tags || []).includes(tagFilter)) return false;
      if (statusFilter === 'mastered' && !sentenceMasteredSet.has(s.id)) return false;
      if (statusFilter === 'review' && !sentenceReviewSet.has(s.id)) return false;
      if (statusFilter === 'unmastered' && sentenceMasteredSet.has(s.id)) return false;

      if (mode === 'browse' && q) {
        const hira = katakanaToHiragana(s.hiragana.replace(/\s+/g, ''));
        return (
          s.jp.includes(q) ||
          hira.includes(qKana) ||
          (qRomajiKana.length > 0 && hira.includes(qRomajiKana)) ||
          s.romaji.toLowerCase().includes(qLower) ||
          stripVietnameseDiacritics(s.vi).includes(qVi) ||
          s.grammarPattern.toLowerCase().includes(qLower)
        );
      }
      return true;
    });
  }, [
    setFilter,
    diffFilter,
    tagFilter,
    statusFilter,
    searchQuery,
    mode,
    sentenceMasteredSet,
    sentenceReviewSet,
  ]);

  // Rebuild active practice deck when filters or shuffle toggle change
  useEffect(() => {
    const list = shuffledOrder ? shuffleArray(filteredSentences) : filteredSentences;
    setDeck(list);
    setIdx(0);
    setJpInput('');
    setViInput('');
    setHintLevel(0);
    setCheckState('idle');
  }, [filteredSentences, shuffledOrder, mode]);

  const current: SentenceItem | undefined = deck[idx];

  // Rebuild shuffled blocks when current item or blockLang changes
  useEffect(() => {
    if (!current) {
      setAvailableBlocks([]);
      setSelectedBlocks([]);
      return;
    }
    const rawBlocks = blockLang === 'jp' ? current.blocksJp : current.blocksVi;
    const tagged = rawBlocks.map((text, i) => ({ id: i, text }));
    setAvailableBlocks(shuffleArray(tagged));
    setSelectedBlocks([]);
  }, [current, blockLang]);

  const resetQuestionState = () => {
    setJpInput('');
    setViInput('');
    setHintLevel(0);
    setCheckState('idle');
    if (current) {
      const rawBlocks = blockLang === 'jp' ? current.blocksJp : current.blocksVi;
      setAvailableBlocks(shuffleArray(rawBlocks.map((text, i) => ({ id: i, text }))));
      setSelectedBlocks([]);
    }
  };

  const handleNext = () => {
    if (deck.length === 0) return;
    setIdx((prev) => (prev + 1) % deck.length);
    setJpInput('');
    setViInput('');
    setHintLevel(0);
    setCheckState('idle');
    window.setTimeout(() => {
      if (mode === 'vi-jp') jpInputRef.current?.focus();
      if (mode === 'jp-vi') viInputRef.current?.focus();
    }, 50);
  };

  const handlePrev = () => {
    if (deck.length === 0) return;
    setIdx((prev) => (prev - 1 + deck.length) % deck.length);
    setJpInput('');
    setViInput('');
    setHintLevel(0);
    setCheckState('idle');
  };

  const handleCheckAnswer = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!current) return;
    if (checkState === 'correct' || checkState === 'revealed') {
      handleNext();
      return;
    }

    let ok = false;
    if (mode === 'vi-jp') {
      if (!jpInput.trim()) return;
      ok = isJpTranslationMatch(jpInput, current);
    } else if (mode === 'jp-vi') {
      if (!viInput.trim()) return;
      ok = isViTranslationMatch(viInput, current);
    } else if (mode === 'blocks') {
      if (selectedBlocks.length === 0) return;
      const expected = (blockLang === 'jp' ? current.blocksJp : current.blocksVi).join('');
      const built = selectedBlocks.map((b) => b.text).join('');
      ok =
        blockLang === 'jp'
          ? normalizeJpSentence(built) === normalizeJpSentence(expected)
          : tokenizeVietnamese(built).join(' ') === tokenizeVietnamese(expected).join(' ');
    }

    recordStudyActivity();
    setSessionAnswered((n) => n + 1);
    if (ok) {
      setCheckState('correct');
      setSessionCorrect((n) => n + 1);
      if (hintLevel > 0) {
        recordUsedHint(current.id, true);
        markSentenceReview(current.id, true);
      }
      speakJapanese(current.hiragana || current.jp, progress.settings.speechRate);
    } else {
      setCheckState('wrong');
    }
  };

  const handleReveal = () => {
    if (!current) return;
    setCheckState('revealed');
    recordUsedHint(current.id, true);
    markSentenceReview(current.id, true);
    speakJapanese(current.hiragana || current.jp, progress.settings.speechRate);
  };

  const handlePickBlock = (item: { id: number; text: string }) => {
    if (checkState === 'correct' || checkState === 'revealed') return;
    setAvailableBlocks((prev) => prev.filter((b) => b.id !== item.id));
    setSelectedBlocks((prev) => [...prev, item]);
    if (checkState === 'wrong') setCheckState('idle');
  };

  const handleUnpickBlock = (item: { id: number; text: string }) => {
    if (checkState === 'correct' || checkState === 'revealed') return;
    setSelectedBlocks((prev) => prev.filter((b) => b.id !== item.id));
    setAvailableBlocks((prev) => [...prev, item]);
    if (checkState === 'wrong') setCheckState('idle');
  };

  const isAnsweredOrRevealed = checkState === 'correct' || checkState === 'revealed';
  const showRomaji = progress.settings.showRomaji ?? true;

  // Render full answer + structural breakdown + Kanji chips
  const renderBreakdownPanel = (item: SentenceItem) => {
    const uniqueKanjiInSentence = extractUniqueKanji(item.jp);
    return (
      <div className="space-y-3.5 pt-3 border-t border-slate-200 dark:border-slate-800">
        {/* Model Japanese + Audio + Vietnamese */}
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3.5 sm:p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wide text-teal-700 dark:text-teal-400">
                Đáp án mẫu · Bấm chữ Kanji để tập viết
              </div>
              <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white jp-line">
                <KanjiText html={item.jpWithRuby} interactive={true} />
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
                <span className="font-jp font-semibold text-teal-700 dark:text-teal-300">
                  {item.hiragana}
                </span>
                {showRomaji && (
                  <span className="font-mono text-slate-400">{item.romaji}</span>
                )}
              </div>
              <div className="text-sm font-bold text-slate-700 dark:text-slate-200 pt-0.5">
                {item.vi}
              </div>
            </div>
            <SpeakButton text={item.hiragana || item.jp} size="md" label="Nghe" />
          </div>

          {item.acceptedJp && item.acceptedJp.length > 1 && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
              Cách viết hợp lệ khác:{' '}
              <span className="font-jp text-slate-700 dark:text-slate-200">
                {item.acceptedJp.slice(0, 3).join(' ／ ')}
              </span>
            </div>
          )}
        </div>

        {/* Structural Breakdown (Every token's Kanji is clickable!) */}
        {item.breakdown && item.breakdown.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-700 dark:text-slate-200">
              <Layers size={14} className="text-teal-600 dark:text-teal-400" />
              <span>Phân tích cấu trúc câu (bấm chữ Hán để luyện viết)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {item.breakdown.map((b, bIdx) => (
                <div
                  key={`${item.id}-bk-${bIdx}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 px-3 py-2 flex flex-col gap-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <KanjiText
                        text={b.token}
                        interactive={true}
                        className="text-base font-extrabold text-slate-900 dark:text-white"
                      />
                      <span className="font-jp text-xs text-teal-700 dark:text-teal-300 truncate">
                        {b.reading}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold shrink-0">
                      {b.role}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">{b.note}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Common Mistake Callout */}
        {item.commonMistake && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
            <AlertCircle size={15} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="font-extrabold">Lỗi hay sai: </strong>
              <span>{item.commonMistake}</span>
            </div>
          </div>
        )}

        {/* Quick Kanji Practice Chips for this sentence */}
        {uniqueKanjiInSentence.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 mr-1">
              <PenTool size={12} /> Tập viết Kanji trong câu:
            </span>
            {uniqueKanjiInSentence.map((ch) => {
              const info = ALL_KANJI.find((k) => k.char === ch);
              return (
                <button
                  key={`${item.id}-k-${ch}`}
                  type="button"
                  onClick={() => openKanjiModal({ char: ch, contextChars: uniqueKanjiInSentence })}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                    info
                      ? 'border-teal-200 dark:border-teal-800 bg-teal-50/70 hover:bg-teal-700 hover:text-white dark:bg-teal-950/50 text-teal-900 dark:text-teal-200'
                      : 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 hover:border-indigo-500 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span className="font-jp text-sm font-extrabold">{ch}</span>
                  {info && <span className="font-mono text-[10px] opacity-75">#{info.id}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Languages size={24} className="text-teal-700 dark:text-teal-400 shrink-0" />
            <span>Luyện viết câu &amp; Dịch hai chiều</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Bộ <strong>{TOTAL_SENTENCES} câu mẫu</strong> ({SENTENCE_MANIFEST.source}) · Dịch Việt ↔ Nhật, ghép mảnh câu, phân tích cấu trúc &amp; bấm chữ Kanji tập viết ngay.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-900">
            Đã thuộc: {sentenceMasteredSet.size}/{TOTAL_SENTENCES}
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/70 dark:border-amber-900">
            Cần ôn: {sentenceReviewSet.size}
          </span>
        </div>
      </div>

      {/* Mode Selector Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {[
          {
            id: 'vi-jp' as const,
            label: 'Dịch Việt → Nhật',
            desc: 'Tự viết câu Nhật + bộ gõ IME',
            icon: ArrowLeftRight,
          },
          {
            id: 'jp-vi' as const,
            label: 'Dịch Nhật → Việt',
            desc: 'Đọc hiểu & dịch sát nghĩa',
            icon: Languages,
          },
          {
            id: 'blocks' as const,
            label: 'Ghép mảnh câu',
            desc: 'Sắp xếp thứ tự từ Nhật / Việt',
            icon: Puzzle,
          },
          {
            id: 'browse' as const,
            label: `Kho ${TOTAL_SENTENCES} câu mẫu`,
            desc: 'Tra cứu & xem phân tích câu',
            icon: BookOpen,
          },
        ].map(({ id, label, desc, icon: Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`text-left p-3 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-2.5 ${
                active
                  ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50 shadow-xs'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-400'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  active
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon size={16} />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white leading-tight">
                  {label}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                  {desc}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters Panel (Read directly from manifest.json sets!) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-3">
        {/* Lesson Set Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSetFilter('all')}
            className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              setFilter === 'all'
                ? 'border-teal-600 bg-teal-700 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Tất cả ({TOTAL_SENTENCES})
          </button>
          {SENTENCE_MANIFEST.sets.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSetFilter(s.id)}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                setFilter === s.id
                  ? 'border-teal-600 bg-teal-700 text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
              title={s.title}
            >
              {s.lesson > 0 ? `Bài ${s.lesson}` : 'Liên bài'} ({s.count})
            </button>
          ))}
        </div>

        {/* Difficulty + Tag + Status + Shuffle Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Difficulty */}
            {([0, 1, 2, 3] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDiffFilter(d)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  diffFilter === d
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {d === 0 ? 'Mọi cấp độ' : difficultyStars(d)}
              </button>
            ))}

            {/* Tag Dropdown */}
            <select
              aria-label="Lọc theo chủ đề"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {TAG_LABELS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>

            {/* Status Dropdown */}
            <select
              aria-label="Lọc theo trạng thái"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">Mọi trạng thái</option>
              <option value="unmastered">Chưa thuộc</option>
              <option value="review">Cần ôn lại ({sentenceReviewSet.size})</option>
              <option value="mastered">Đã thuộc ({sentenceMasteredSet.size})</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {mode !== 'browse' && (
              <button
                type="button"
                onClick={() => setShuffledOrder((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                  shuffledOrder
                    ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Shuffle size={12} />
                <span>{shuffledOrder ? 'Đang xáo trộn' : 'Xáo trộn'}</span>
              </button>
            )}
            <span className="text-xs font-semibold text-slate-400">
              {filteredSentences.length} câu phù hợp
            </span>
          </div>
        </div>

        {/* Search input when in Browse mode */}
        {mode === 'browse' && (
          <JapaneseInput
            value={searchQuery}
            onChange={setSearchQuery}
            compact={true}
            defaultMode="romaji"
            enableKanjiConvert={true}
            showModeSwitch={true}
            showVirtualKeyboardButton={true}
            leftIcon={<Search size={16} />}
            placeholder="Tìm trong 144 câu (Kanji, Hiragana, Romaji, tiếng Việt, mẫu ngữ pháp)..."
          />
        )}
      </div>

      {/* Empty State */}
      {filteredSentences.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
            Không có câu mẫu nào khớp bộ lọc hiện tại.
          </p>
          <button
            type="button"
            onClick={() => {
              setSetFilter('all');
              setDiffFilter(0);
              setTagFilter('all');
              setStatusFilter('all');
              setSearchQuery('');
            }}
            className="px-3.5 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      )}

      {/* ==================== PRACTICE MODES (vi-jp / jp-vi / blocks) ==================== */}
      {mode !== 'browse' && current && (
        <div className="max-w-3xl mx-auto space-y-4">
          {/* Progress HUD */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono">
                Câu {idx + 1} / {deck.length}
              </span>
              <span className="px-2 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300">
                {current.lesson > 0 ? `Bài ${current.lesson}` : 'Tổng hợp liên bài'}
              </span>
              <span className="text-amber-600 dark:text-amber-400">
                {difficultyStars(current.difficulty)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {sessionAnswered > 0 && (
                <span className="text-emerald-700 dark:text-emerald-400 font-mono">
                  Đúng {sessionCorrect}/{sessionAnswered}
                </span>
              )}
              <button
                type="button"
                onClick={handlePrev}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-400 cursor-pointer"
              >
                ← Trước
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-400 cursor-pointer"
              >
                Tiếp →
              </button>
            </div>
          </div>

          {/* Main Exercise Card */}
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5 shadow-xs">
            {/* Top row: Grammar tag + Blocks language toggle + Mastery buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {mode === 'blocks' && (
                  <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setBlockLang('jp');
                        setCheckState('idle');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        blockLang === 'jp'
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Ghép câu Nhật
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBlockLang('vi');
                        setCheckState('idle');
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        blockLang === 'vi'
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Ghép câu Việt
                    </button>
                  </div>
                )}
                {isAnsweredOrRevealed && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 text-xs font-mono font-bold">
                    {current.grammarPattern}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => markSentenceMastered(current.id)}
                  className={`h-8 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    sentenceMasteredSet.has(current.id)
                      ? 'border-emerald-500 bg-emerald-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
                  }`}
                >
                  <Check size={13} />
                  <span>{sentenceMasteredSet.has(current.id) ? 'Đã thuộc' : 'Thuộc câu'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => markSentenceReview(current.id)}
                  className={`h-8 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    sentenceReviewSet.has(current.id)
                      ? 'border-amber-500 bg-amber-500 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-400'
                  }`}
                >
                  <Flag size={12} />
                  <span>Cần ôn</span>
                </button>
              </div>
            </div>

            {/* PROMPT DISPLAY */}
            <div className="text-center py-2 space-y-2">
              {mode === 'vi-jp' || (mode === 'blocks' && blockLang === 'jp') ? (
                <>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {mode === 'vi-jp' ? 'Dịch sang tiếng Nhật' : 'Sắp xếp mảnh câu tiếng Nhật cho nghĩa sau'}
                  </div>
                  <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-snug">
                    {current.vi}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                    <span>
                      {mode === 'jp-vi'
                        ? 'Dịch câu tiếng Nhật sang tiếng Việt'
                        : 'Sắp xếp mảnh câu tiếng Việt cho câu Nhật sau'}
                    </span>
                    <SpeakButton text={current.hiragana || current.jp} size="sm" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white jp-line">
                    {/* Spoiler protection: lock Kanji modal before answering so Vietnamese meaning is not spoiled! */}
                    <KanjiText
                      html={current.jpWithRuby}
                      interactive={isAnsweredOrRevealed}
                    />
                  </div>
                  {!isAnsweredOrRevealed && (
                    <p className="text-[11px] text-slate-400">
                      (Bấm vào từng chữ Kanji sẽ được mở sau khi bạn kiểm tra đáp án để tránh lộ đề)
                    </p>
                  )}
                </>
              )}
            </div>

            {/* PROGRESSIVE 3-STEP HINTS */}
            {!isAnsweredOrRevealed && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHintLevel((h) => (h < 1 ? 1 : h < 2 ? 2 : 3))}
                    disabled={hintLevel >= 3}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-xs font-bold cursor-pointer disabled:opacity-45"
                  >
                    <Lightbulb size={14} />
                    <span>
                      {hintLevel === 0
                        ? 'Gợi ý 1: Mẫu ngữ pháp'
                        : hintLevel === 1
                          ? 'Gợi ý 2: Từ vựng'
                          : hintLevel === 2
                            ? 'Gợi ý 3: Khung câu'
                            : 'Đã mở hết 3 gợi ý'}
                    </span>
                  </button>
                </div>

                {hintLevel > 0 && (
                  <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 p-3 space-y-1 text-xs text-amber-950 dark:text-amber-100">
                    {hintLevel >= 1 && (
                      <div>
                        <strong className="text-amber-800 dark:text-amber-300">1. Ngữ pháp: </strong>
                        <span className="font-jp font-semibold">{current.hints.grammar}</span>
                      </div>
                    )}
                    {hintLevel >= 2 && (
                      <div>
                        <strong className="text-amber-800 dark:text-amber-300">2. Từ vựng: </strong>
                        <span className="font-jp">{current.hints.vocab}</span>
                      </div>
                    )}
                    {hintLevel >= 3 && (
                      <div>
                        <strong className="text-amber-800 dark:text-amber-300">3. Khung câu: </strong>
                        <span className="font-jp font-semibold">{current.hints.template}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ANSWER AREA BY MODE */}
            {mode === 'vi-jp' && (
              <form onSubmit={handleCheckAnswer} className="space-y-3">
                <JapaneseInput
                  inputRef={jpInputRef}
                  value={jpInput}
                  onChange={(v) => {
                    setJpInput(v);
                    if (checkState === 'wrong') setCheckState('idle');
                  }}
                  disabled={isAnsweredOrRevealed}
                  defaultMode="hiragana"
                  enableKanjiConvert={true}
                  showKanjiToggle={true}
                  showModeSwitch={true}
                  showVirtualKeyboardButton={true}
                  placeholder="Gõ câu tiếng Nhật (vd: watashi ha gakusei desu — trợ từ は gõ ha, を gõ wo)..."
                  onSubmit={() => handleCheckAnswer()}
                  onAudioShortcut={() =>
                    speakJapanese(current.hiragana || current.jp, progress.settings.speechRate)
                  }
                />
                {!isAnsweredOrRevealed && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer transition-colors"
                    >
                      Kiểm tra (Enter)
                    </button>
                    <button
                      type="button"
                      onClick={handleReveal}
                      className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <HelpCircle size={15} /> Xem đáp án
                    </button>
                  </div>
                )}
              </form>
            )}

            {mode === 'jp-vi' && (
              <form onSubmit={handleCheckAnswer} className="space-y-3">
                <input
                  ref={viInputRef}
                  type="text"
                  value={viInput}
                  disabled={isAnsweredOrRevealed}
                  onChange={(e) => {
                    setViInput(e.target.value);
                    if (checkState === 'wrong') setCheckState('idle');
                  }}
                  placeholder="Nhập nghĩa tiếng Việt của câu trên..."
                  className="w-full h-12 px-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm sm:text-base font-medium text-slate-900 dark:text-white focus:outline-none focus:border-teal-600 disabled:opacity-70"
                />
                {!isAnsweredOrRevealed && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer transition-colors"
                    >
                      Kiểm tra (Enter)
                    </button>
                    <button
                      type="button"
                      onClick={handleReveal}
                      className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <HelpCircle size={15} /> Xem đáp án
                    </button>
                  </div>
                )}
              </form>
            )}

            {mode === 'blocks' && (
              <div className="space-y-3">
                {/* Assembled Answer Tray */}
                <div className="min-h-16 rounded-2xl border-2 border-dashed border-teal-300 dark:border-teal-800 bg-teal-50/35 dark:bg-teal-950/20 p-3 flex flex-wrap items-center gap-2">
                  {selectedBlocks.length === 0 ? (
                    <span className="text-xs text-slate-400">
                      Chạm vào các mảnh bên dưới theo đúng thứ tự để ghép câu...
                    </span>
                  ) : (
                    selectedBlocks.map((b) => (
                      <button
                        key={`sel-${b.id}`}
                        type="button"
                        disabled={isAnsweredOrRevealed}
                        onClick={() => handleUnpickBlock(b)}
                        className={`px-3 py-1.5 rounded-xl border font-bold text-sm sm:text-base transition-all cursor-pointer disabled:cursor-default ${
                          blockLang === 'jp' ? 'font-jp' : ''
                        } ${
                          checkState === 'correct'
                            ? 'border-emerald-500 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200'
                            : checkState === 'wrong'
                              ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                              : 'border-teal-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                        }`}
                      >
                        {b.text}
                      </button>
                    ))
                  )}
                </div>

                {/* Available Shuffled Blocks */}
                <div className="flex flex-wrap gap-2 justify-center">
                  {availableBlocks.map((b) => (
                    <button
                      key={`av-${b.id}`}
                      type="button"
                      disabled={isAnsweredOrRevealed}
                      onClick={() => handlePickBlock(b)}
                      className={`px-3.5 py-2 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-teal-500 hover:bg-teal-50/50 dark:hover:bg-teal-950/40 text-slate-900 dark:text-white font-bold text-sm sm:text-base cursor-pointer disabled:opacity-40 transition-all ${
                        blockLang === 'jp' ? 'font-jp' : ''
                      }`}
                    >
                      {b.text}
                    </button>
                  ))}
                </div>

                {!isAnsweredOrRevealed && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={selectedBlocks.length === 0}
                      onClick={() => handleCheckAnswer()}
                      className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 disabled:opacity-45 text-white font-bold text-sm cursor-pointer transition-colors"
                    >
                      Kiểm tra thứ tự
                    </button>
                    <button
                      type="button"
                      disabled={selectedBlocks.length === 0}
                      onClick={resetQuestionState}
                      className="h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                    >
                      <RotateCcw size={14} /> Ghép lại
                    </button>
                    <button
                      type="button"
                      onClick={handleReveal}
                      className="h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <HelpCircle size={14} /> Xem đáp án
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Wrong Feedback — highlight exact mismatched block/token instead of generic message */}
            {checkState === 'wrong' && (() => {
              const expectedBlocks = blockLang === 'jp' ? current.blocksJp : current.blocksVi;
              let mismatchDetail = 'Kiểm tra lại trợ từ, thứ tự từ hoặc cách chia đuôi câu.';
              if (mode === 'blocks' && selectedBlocks.length > 0) {
                const firstBadIdx = selectedBlocks.findIndex(
                  (b, i) => b.text !== expectedBlocks[i]
                );
                if (firstBadIdx >= 0) {
                  mismatchDetail = `Mảnh thứ ${firstBadIdx + 1}「${selectedBlocks[firstBadIdx].text}」chưa đúng vị trí.`;
                } else if (selectedBlocks.length < expectedBlocks.length) {
                  mismatchDetail = `Thiếu mảnh câu ở cuối (đã ghép ${selectedBlocks.length}/${expectedBlocks.length} mảnh).`;
                }
              } else if (mode === 'vi-jp' && jpInput.trim()) {
                const normUser = normalizeJpSentence(convertRomajiToKana(jpInput, 'hiragana', true));
                const particles = ['は', 'が', 'を', 'に', 'で', 'へ', 'と', 'や', 'から', 'まで', 'より', 'の', 'も'];
                const expectedNorm = normalizeJpSentence(current.hiragana || current.jp);
                const missingParticle = particles.find((p) => expectedNorm.includes(p) && !normUser.includes(p));
                const extraParticle = particles.find((p) => !expectedNorm.includes(p) && normUser.includes(p));
                if (missingParticle && extraParticle) {
                  mismatchDetail = `Khả năng nhầm trợ từ: bạn đang dùng「${extraParticle}」thay vì「${missingParticle}」.`;
                } else if (missingParticle) {
                  mismatchDetail = `Thiếu trợ từ「${missingParticle}」hoặc chưa chia đúng đuôi câu.`;
                } else if (extraParticle) {
                  mismatchDetail = `Kiểm tra lại trợ từ「${extraParticle}」trong câu của bạn.`;
                }
              }
              return (
                <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 px-3.5 py-2.5 flex items-start gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                  <XCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{mismatchDetail}</span>
                </div>
              );
            })()}

            {/* Correct / Revealed Feedback + Full Breakdown + Next Button */}
            {isAnsweredOrRevealed && (
              <div className="space-y-4">
                <div
                  className={`rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                    checkState === 'correct'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900'
                      : 'bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-extrabold">
                    {checkState === 'correct' ? (
                      <>
                        <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-800 dark:text-emerald-300">
                          Chính xác tuyệt đối!
                        </span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={18} className="text-amber-600 dark:text-amber-400" />
                        <span className="text-slate-800 dark:text-slate-200">
                          Đã mở đáp án &amp; lưu vào danh sách Cần ôn
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleNext}
                    className="h-9 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Câu tiếp theo</span>
                    <ArrowRight size={14} />
                  </button>
                </div>

                {renderBreakdownPanel(current)}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== BROWSE ALL 144 SENTENCES ==================== */}
      {mode === 'browse' && filteredSentences.length > 0 && (
        <div className="space-y-3">
          {filteredSentences.map((s) => {
            const isMastered = sentenceMasteredSet.has(s.id);
            const isReview = sentenceReviewSet.has(s.id);
            const expanded = Boolean(expandedIds[s.id]);
            const kanjiInLine = s.kanjiIds
              .map((kid) => kanjiById.get(kid))
              .filter((k): k is KanjiItem => Boolean(k));

            return (
              <article
                key={s.id}
                className={`rounded-2xl border p-4 space-y-2.5 transition-all ${
                  isMastered
                    ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/25 dark:bg-emerald-950/15'
                    : isReview
                      ? 'border-amber-300 dark:border-amber-800/70 bg-amber-50/35 dark:bg-amber-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-bold">
                        {s.lesson > 0 ? `Bài ${s.lesson}` : 'Liên bài'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                        {s.grammarPattern}
                      </span>
                      <span className="text-amber-600 dark:text-amber-400 font-bold">
                        {difficultyStars(s.difficulty)}
                      </span>
                    </div>

                    <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white jp-line">
                      <KanjiText html={s.jpWithRuby} interactive={true} />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
                      <span className="font-jp text-teal-700 dark:text-teal-300 font-medium">
                        {s.hiragana}
                      </span>
                      {showRomaji && <span className="font-mono text-slate-400">{s.romaji}</span>}
                    </div>

                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {s.vi}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <SpeakButton text={s.hiragana || s.jp} size="sm" />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => markSentenceMastered(s.id)}
                        title={isMastered ? 'Bỏ đã thuộc' : 'Đánh dấu đã thuộc'}
                        className={`h-7 w-7 rounded-lg border flex items-center justify-center cursor-pointer ${
                          isMastered
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400 hover:text-emerald-600'
                        }`}
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => markSentenceReview(s.id)}
                        title={isReview ? 'Bỏ cần ôn' : 'Đánh dấu cần ôn'}
                        className={`h-7 w-7 rounded-lg border flex items-center justify-center cursor-pointer ${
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

                {/* Footer row: Toggle Breakdown + Quick Kanji Chips */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedIds((prev) => ({ ...prev, [s.id]: !prev[s.id] }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    <span>
                      {expanded
                        ? 'Thu gọn phân tích câu'
                        : `Xem phân tích cấu trúc (${s.breakdown.length} mảnh)`}
                    </span>
                  </button>

                  {kanjiInLine.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {kanjiInLine.slice(0, 5).map((k) => (
                        <button
                          key={`${s.id}-chip-${k.id}`}
                          type="button"
                          onClick={() =>
                            openKanjiModal({
                              char: k.char,
                              contextChars: extractUniqueKanji(s.jp),
                            })
                          }
                          className="px-1.5 py-0.5 rounded-md bg-teal-50 hover:bg-teal-700 hover:text-white dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-jp text-xs font-bold cursor-pointer transition-colors"
                          title={`Tập viết chữ ${k.char} (#${k.id})`}
                        >
                          {k.char}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {expanded && renderBreakdownPanel(s)}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
