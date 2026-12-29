import React, { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { KANJI_BY_CHAR } from '../data/loader';

const KANJI_CHAR_RE = /[\u4E00-\u9FAF\u3400-\u4DBF]/;

export function extractUniqueKanji(input: string): string[] {
  const withoutRt = input.replace(/<rt>.*?<\/rt>/gs, '').replace(/<[^>]+>/g, '');
  const seen = new Set<string>();
  const out: string[] = [];
  for (const ch of Array.from(withoutRt)) {
    if (KANJI_CHAR_RE.test(ch) && !seen.has(ch)) {
      seen.add(ch);
      out.push(ch);
    }
  }
  return out;
}

interface KanjiTextProps {
  /** HTML containing <ruby>/<rt> (or plain text) */
  html?: string;
  /** Plain Japanese string */
  text?: string;
  className?: string;
  /** Override global furigana setting when explicitly true or false */
  forceFurigana?: boolean;
  /** Set false in unanswered quiz/typing prompts to prevent spoilers */
  interactive?: boolean;
  /** Optional spoiler-safe mode if modal opens during a test */
  spoilerSafe?: boolean;
  as?: 'span' | 'div' | 'p';
}

interface ParsedSegment {
  type: 'text' | 'ruby' | 'strong' | 'span';
  content: string;
  rt?: string;
  className?: string;
}

/**
 * Lightweight parser for our static Ruby HTML strings (<ruby>漢<rt>かん</rt></ruby>,
 * multi-pair <ruby>日<rt>に</rt>本<rt>ほん</rt></ruby>, <strong>, <span class="...">).
 */
function parseJapaneseHtml(html: string): ParsedSegment[] {
  const segments: ParsedSegment[] = [];
  const tokenRe =
    /(<ruby>[\s\S]*?<\/ruby>|<strong>[\s\S]*?<\/strong>|<span[^>]*>[\s\S]*?<\/span>)/g;

  let lastIdx = 0;
  let m: RegExpExecArray | null;

  while ((m = tokenRe.exec(html)) !== null) {
    if (m.index > lastIdx) {
      segments.push({ type: 'text', content: html.slice(lastIdx, m.index) });
    }
    const raw = m[0];
    if (raw.startsWith('<ruby>')) {
      const inner = raw.slice(6, -7);
      // Handle multi-pair ruby like <ruby>日<rt>に</rt>本<rt>ほん</rt></ruby>
      const pairRe = /([^<]+)<rt>([\s\S]*?)<\/rt>/g;
      let pm: RegExpExecArray | null;
      let pLast = 0;
      let foundPair = false;
      while ((pm = pairRe.exec(inner)) !== null) {
        foundPair = true;
        if (pm.index > pLast) {
          segments.push({ type: 'text', content: inner.slice(pLast, pm.index) });
        }
        segments.push({ type: 'ruby', content: pm[1], rt: pm[2] });
        pLast = pairRe.lastIndex;
      }
      if (foundPair && pLast < inner.length) {
        segments.push({ type: 'text', content: inner.slice(pLast) });
      } else if (!foundPair) {
        segments.push({ type: 'text', content: inner.replace(/<[^>]+>/g, '') });
      }
    } else if (raw.startsWith('<strong>')) {
      segments.push({ type: 'strong', content: raw.slice(8, -9) });
    } else if (raw.startsWith('<span')) {
      const clsMatch = raw.match(/class="([^"]*)"/);
      const inner = raw.replace(/^<span[^>]*>/, '').replace(/<\/span>$/, '');
      segments.push({ type: 'span', content: inner, className: clsMatch?.[1] || '' });
    }
    lastIdx = tokenRe.lastIndex;
  }

  if (lastIdx < html.length) {
    segments.push({ type: 'text', content: html.slice(lastIdx) });
  }
  return segments;
}

export const KanjiText: React.FC<KanjiTextProps> = ({
  html,
  text,
  className = '',
  forceFurigana,
  interactive = true,
  spoilerSafe = false,
  as = 'span',
}) => {
  const { openKanjiModal } = useApp();
  const source = html ?? text ?? '';

  const contextChars = useMemo(() => extractUniqueKanji(source), [source]);
  const segments = useMemo(() => (html ? parseJapaneseHtml(html) : [{ type: 'text' as const, content: source }]), [html, source]);

  const overrideClass =
    forceFurigana === true
      ? 'force-show-furigana'
      : forceFurigana === false
        ? 'force-hide-furigana'
        : '';

  const renderChars = (str: string, keyPrefix: string) => {
    if (!interactive) return str;
    return Array.from(str).map((ch, i) => {
      if (!KANJI_CHAR_RE.test(ch)) {
        return <React.Fragment key={`${keyPrefix}-${i}`}>{ch}</React.Fragment>;
      }
      const inSet = KANJI_BY_CHAR.has(ch);
      return (
        <span
          key={`${keyPrefix}-${i}`}
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            openKanjiModal({ char: ch, contextChars, spoilerSafe });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              openKanjiModal({ char: ch, contextChars, spoilerSafe });
            }
          }}
          title={
            inSet
              ? `Bấm để luyện viết chữ ${ch} (#${KANJI_BY_CHAR.get(ch)!.id})`
              : `Bấm để mở bảng vẽ tự do chữ ${ch} (chưa nằm trong bộ 007–054)`
          }
          className={`inline-block cursor-pointer rounded-[4px] px-[1px] transition-colors underline underline-offset-4 ${
            inSet
              ? 'decoration-teal-500/45 hover:decoration-teal-600 hover:bg-teal-100/80 hover:text-teal-800 dark:decoration-teal-400/45 dark:hover:bg-teal-900/60 dark:hover:text-teal-200'
              : 'decoration-slate-400/45 decoration-dashed hover:decoration-indigo-500 hover:bg-indigo-100/70 hover:text-indigo-800 dark:hover:bg-indigo-950/70 dark:hover:text-indigo-200'
          }`}
        >
          {ch}
        </span>
      );
    });
  };

  const Tag = as;

  return (
    <Tag className={`font-jp ${overrideClass} ${className}`.trim()}>
      {segments.map((seg, idx) => {
        if (seg.type === 'ruby') {
          return (
            <ruby key={`r-${idx}`}>
              {renderChars(seg.content, `rb-${idx}`)}
              <rt>{seg.rt}</rt>
            </ruby>
          );
        }
        if (seg.type === 'strong') {
          return (
            <strong key={`b-${idx}`} className="font-bold text-teal-700 dark:text-teal-400">
              {renderChars(seg.content, `st-${idx}`)}
            </strong>
          );
        }
        if (seg.type === 'span') {
          return (
            <span key={`s-${idx}`} className={seg.className}>
              {renderChars(seg.content, `sp-${idx}`)}
            </span>
          );
        }
        return <React.Fragment key={`t-${idx}`}>{renderChars(seg.content, `tx-${idx}`)}</React.Fragment>;
      })}
    </Tag>
  );
};
