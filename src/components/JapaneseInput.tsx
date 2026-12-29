import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Sparkles, X } from 'lucide-react';
import {
  convertRomajiToKana,
  lookupTrailingCandidates,
  type ImeCandidate,
  type ImeMode,
} from '../utils/ime';
import { IME_DICTIONARY, ALL_KANJI, ALL_VOCAB } from '../data/loader';
import { useApp } from '../context/AppContext';
import { shortenGloss } from '../utils/hints';
import { JapaneseVirtualKeyboard } from './JapaneseVirtualKeyboard';

export interface JapaneseInputProps {
  value: string;
  onChange: (value: string) => void;
  defaultMode?: ImeMode;
  mode?: ImeMode;
  onModeChange?: (mode: ImeMode) => void;
  /** Allow switching between Hiragana-only and Kanji conversion */
  enableKanjiConvert?: boolean;
  showKanjiToggle?: boolean;
  showModeSwitch?: boolean;
  showVirtualKeyboardButton?: boolean;
  /** Compact style for search inputs */
  compact?: boolean;
  placeholder?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  inputClassName?: string;
  leftIcon?: React.ReactNode;
  inputRef?: React.RefObject<HTMLInputElement>;
  onSubmit?: () => void;
  onAudioShortcut?: () => void;
  onKeyStroke?: (key: string) => void;
  ariaLabel?: string;
}

export const JapaneseInput: React.FC<JapaneseInputProps> = ({
  value,
  onChange,
  defaultMode = 'hiragana',
  mode: controlledMode,
  onModeChange,
  enableKanjiConvert: defaultKanjiConvert = true,
  showKanjiToggle = false,
  showModeSwitch = true,
  showVirtualKeyboardButton = true,
  compact = false,
  placeholder = 'Gõ Romaji (vd: gakkou → がっこう)...',
  disabled = false,
  autoFocus = false,
  inputClassName = '',
  leftIcon,
  inputRef: externalRef,
  onSubmit,
  onAudioShortcut,
  onKeyStroke,
  ariaLabel,
}) => {
  const internalRef = useRef<HTMLInputElement>(null);
  const inputRef = externalRef || internalRef;

  const [innerMode, setInnerMode] = useState<ImeMode>(defaultMode);
  const mode = controlledMode ?? innerMode;
  const setMode = (next: ImeMode) => {
    setInnerMode(next);
    onModeChange?.(next);
  };

  const [kanjiEnabled, setKanjiEnabled] = useState(defaultKanjiConvert);
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [dismissedForValue, setDismissedForValue] = useState<string | null>(null);
  const [activeCandIdx, setActiveCandIdx] = useState<number>(-1);

  // Guard against native OS Japanese IME (Windows/macOS/iOS/Android)
  const isComposingRef = useRef(false);

  // Sync external prop change if parent toggles defaultKanjiConvert
  useEffect(() => {
    setKanjiEnabled(defaultKanjiConvert);
  }, [defaultKanjiConvert]);

  const { masteredSet, kanjiMasteredSet } = useApp();

  // Compute Kanji candidates for trailing Hiragana, prioritizing learned Lesson 1–11 & Kanji 007–054 items
  const learnedSurfaceSet = useMemo(() => {
    const s = new Set<string>();
    for (const v of ALL_VOCAB) {
      if (masteredSet.has(v.id)) s.add(v.jp.replace(/\((お|ご)\)/g, '$1').trim());
    }
    for (const k of ALL_KANJI) {
      if (kanjiMasteredSet.has(k.id)) s.add(k.char);
    }
    return s;
  }, [masteredSet, kanjiMasteredSet]);

  const lookup = useMemo(() => {
    if (!kanjiEnabled || mode !== 'hiragana' || !value || dismissedForValue === value) {
      return null;
    }
    const raw = lookupTrailingCandidates(value, IME_DICTIONARY, 12);
    if (!raw) return null;
    const rank = (c: ImeCandidate): number => {
      if (learnedSurfaceSet.has(c.surface)) return 0;
      if (c.source === 'vocab' || c.source === 'family') return 1;
      if (c.source === 'compound') return 2;
      return 3;
    };
    const sorted = [...raw.candidates].sort((a, b) => rank(a) - rank(b)).slice(0, 6);
    return { ...raw, candidates: sorted };
  }, [kanjiEnabled, mode, value, dismissedForValue, learnedSurfaceSet]);

  useEffect(() => {
    setActiveCandIdx(-1);
  }, [lookup?.matchedReading, value]);

  const applyCandidate = (cand: ImeCandidate) => {
    if (!lookup) return;
    const prefix = value.slice(0, lookup.startIndex);
    const next = prefix + cand.surface;
    setDismissedForValue(next);
    setActiveCandIdx(-1);
    onChange(next);
    inputRef.current?.focus();
  };

  const handleRawChange = (raw: string) => {
    setDismissedForValue(null);
    if (isComposingRef.current || mode === 'romaji') {
      onChange(raw);
      return;
    }
    const converted = convertRomajiToKana(raw, mode, false);
    onChange(converted);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isComposingRef.current) return;

    onKeyStroke?.(e.key);

    // Tab: replay audio if handler provided
    if (e.key === 'Tab' && onAudioShortcut) {
      e.preventDefault();
      onAudioShortcut();
      return;
    }

    // Escape: close Kanji candidates, or hide virtual keyboard
    if (e.key === 'Escape') {
      if (lookup && lookup.candidates.length > 0) {
        e.preventDefault();
        setDismissedForValue(value);
        setActiveCandIdx(-1);
        return;
      }
      if (showKeyboard) {
        e.preventDefault();
        setShowKeyboard(false);
        return;
      }
    }

    // Space: trigger or cycle Kanji conversion if candidates exist
    if ((e.key === ' ' || e.code === 'Space' || e.key === 'Spacebar') && kanjiEnabled && mode === 'hiragana') {
      // First finalize trailing 'n' if needed so e.g. "nihon" -> "にほん" gets candidates immediately
      if (/n$/i.test(value)) {
        const finalized = convertRomajiToKana(value, 'hiragana', true);
        const finLookup = lookupTrailingCandidates(finalized, IME_DICTIONARY, 6);
        if (finLookup) {
          e.preventDefault();
          onChange(finalized);
          setDismissedForValue(null);
          setActiveCandIdx(0);
          return;
        }
      }

      if (lookup && lookup.candidates.length > 0) {
        e.preventDefault();
        if (lookup.candidates.length === 1) {
          // Single unambiguous Kanji match -> highlight on 1st Space or convert immediately if already highlighted
          if (activeCandIdx === 0) {
            applyCandidate(lookup.candidates[0]);
          } else {
            setActiveCandIdx(0);
          }
        } else {
          setActiveCandIdx((prev) => (prev + 1) % lookup.candidates.length);
        }
        return;
      }
    }

    // ArrowRight / ArrowLeft while candidate bar is highlighted
    if (lookup && activeCandIdx >= 0) {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setActiveCandIdx((prev) => (prev + 1) % lookup.candidates.length);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setActiveCandIdx((prev) => (prev - 1 + lookup.candidates.length) % lookup.candidates.length);
        return;
      }
    }

    // Enter: confirm highlighted Kanji candidate, OR finalize trailing 'n' and submit
    if (e.key === 'Enter') {
      if (lookup && activeCandIdx >= 0 && lookup.candidates[activeCandIdx]) {
        e.preventDefault();
        applyCandidate(lookup.candidates[activeCandIdx]);
        return;
      }
      if (mode !== 'romaji' && /n$/i.test(value)) {
        const finalized = convertRomajiToKana(value, mode, true);
        onChange(finalized);
      }
      if (onSubmit) {
        e.preventDefault();
        onSubmit();
      }
    }
  };

  const handleVirtualInsert = (ch: string) => {
    setDismissedForValue(null);
    onChange(value + ch);
    inputRef.current?.focus();
  };

  const handleVirtualBackspace = () => {
    if (!value) return;
    setDismissedForValue(null);
    onChange(value.slice(0, -1));
    inputRef.current?.focus();
  };

  const modePills: { id: ImeMode; label: string; title: string }[] = [
    { id: 'hiragana', label: 'あ', title: 'Chế độ Hiragana (gõ Romaji tự chuyển ひらがな)' },
    { id: 'katakana', label: 'ア', title: 'Chế độ Katakana (gõ Romaji tự chuyển カタカナ)' },
    { id: 'romaji', label: 'A', title: 'Chế độ Romaji / tiếng Việt gốc' },
  ];

  return (
    <div className="space-y-2 w-full">
      {/* Input Row */}
      <div className="flex items-center gap-1.5 w-full">
        <div className="relative flex-1 min-w-0">
          {leftIcon && (
            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
              {leftIcon}
            </div>
          )}

          <input
            ref={inputRef}
            type="text"
            value={value}
            disabled={disabled}
            autoFocus={autoFocus}
            aria-label={ariaLabel || placeholder}
            placeholder={placeholder}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            onCompositionStart={() => {
              isComposingRef.current = true;
            }}
            onCompositionEnd={(e) => {
              isComposingRef.current = false;
              // Keep whatever the native OS IME committed without mangling it
              onChange(e.currentTarget.value);
            }}
            onChange={(e) => handleRawChange(e.target.value)}
            onKeyDown={handleKeyDown}
            className={`w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 font-jp transition-colors ${
              compact ? 'h-10 text-sm' : 'h-12 text-lg font-semibold'
            } ${leftIcon ? 'pl-10' : 'pl-3.5'} ${value ? 'pr-8' : 'pr-3.5'} ${inputClassName}`}
          />

          {value && !disabled && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setDismissedForValue(null);
                inputRef.current?.focus();
              }}
              aria-label="Xóa nội dung"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Mode Switch (あ / ア / A) */}
        {showModeSwitch && (
          <div
            className="inline-flex rounded-xl p-0.5 bg-slate-200/80 dark:bg-slate-800 shrink-0"
            role="group"
            aria-label="Chọn kiểu gõ"
          >
            {modePills.map((m) => (
              <button
                key={m.id}
                type="button"
                title={m.title}
                onClick={() => {
                  setMode(m.id);
                  inputRef.current?.focus();
                }}
                className={`w-8 ${compact ? 'h-9' : 'h-11'} rounded-lg font-jp text-xs font-extrabold transition-all cursor-pointer ${
                  mode === m.id
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}

        {/* Optional Kanji Conversion Toggle */}
        {showKanjiToggle && (
          <button
            type="button"
            onClick={() => setKanjiEnabled((v) => !v)}
            aria-pressed={kanjiEnabled}
            title={
              kanjiEnabled
                ? 'Đang BẬT gợi ý chuyển sang Kanji (bấm để chỉ gõ Hiragana)'
                : 'Đang chỉ gõ Hiragana (bấm để bật chuyển đổi Kanji)'
            }
            className={`${compact ? 'h-10 px-2.5' : 'h-12 px-3'} rounded-xl border text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
              kanjiEnabled
                ? 'border-teal-500/40 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500'
            }`}
          >
            <span className="font-jp">漢</span>
            <span className="hidden sm:inline">{kanjiEnabled ? 'Kanji' : 'Kana'}</span>
          </button>
        )}

        {/* Virtual Keyboard Toggle Button */}
        {showVirtualKeyboardButton && (
          <button
            type="button"
            onClick={() => setShowKeyboard((v) => !v)}
            aria-pressed={showKeyboard}
            title="Mở / đóng bàn phím ảo tiếng Nhật"
            className={`${compact ? 'h-10 w-10' : 'h-12 w-12'} rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
              showKeyboard
                ? 'border-teal-600 bg-teal-700 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-400'
            }`}
          >
            <Keyboard size={17} />
          </button>
        )}
      </div>

      {/* IME Kanji Conversion Candidate Bar */}
      {lookup && lookup.candidates.length > 0 && (
        <div className="rounded-xl border border-teal-200 dark:border-teal-800/70 bg-teal-50/80 dark:bg-teal-950/40 px-2.5 py-2 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-800 dark:text-teal-300 mr-1">
            <Sparkles size={12} />
            <span className="font-jp">{lookup.matchedReading}</span>
            <span className="hidden sm:inline opacity-75">(Space/chạm):</span>
          </span>
          {lookup.candidates.map((cand, idx) => {
            const highlighted = idx === activeCandIdx;
            return (
              <button
                key={`${cand.surface}-${idx}`}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyCandidate(cand);
                }}
                className={`inline-flex items-baseline gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-all cursor-pointer ${
                  highlighted
                    ? 'border-teal-700 bg-teal-700 text-white shadow-xs'
                    : 'border-teal-200 dark:border-teal-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:border-teal-500'
                }`}
              >
                <span className="font-jp text-sm font-extrabold">{cand.surface}</span>
                <span
                  className={`text-[10px] truncate max-w-24 ${
                    highlighted ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {shortenGloss(cand.vi)}
                </span>
                {learnedSurfaceSet.has(cand.surface) && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      highlighted ? 'bg-amber-300' : 'bg-emerald-500'
                    }`}
                    title="Đã học trong bài"
                  />
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setDismissedForValue(value)}
            className="ml-auto text-[11px] text-slate-400 hover:text-slate-600 px-1.5 cursor-pointer"
            title="Đóng gợi ý Kanji (Esc)"
          >
            Esc
          </button>
        </div>
      )}

      {/* Collapsible Virtual Japanese Keyboard */}
      {showKeyboard && (
        <JapaneseVirtualKeyboard
          mode={mode === 'romaji' ? 'hiragana' : mode}
          onInsert={handleVirtualInsert}
          onBackspace={handleVirtualBackspace}
        />
      )}
    </div>
  );
};
