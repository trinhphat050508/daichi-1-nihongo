import React from 'react';
import { KanjiText } from './KanjiText';

interface RubyTextProps {
  html: string;
  className?: string;
  /** Override global furigana setting when explicitly true or false */
  forceFurigana?: boolean;
  /** Clickable Kanji to open writing modal (default true; set false in unanswered quiz prompts) */
  interactive?: boolean;
  as?: 'span' | 'div' | 'p';
}

export const RubyText: React.FC<RubyTextProps> = ({
  html,
  className = '',
  forceFurigana,
  interactive = true,
  as = 'span',
}) => (
  <KanjiText
    html={html}
    className={className}
    forceFurigana={forceFurigana}
    interactive={interactive}
    as={as}
  />
);
