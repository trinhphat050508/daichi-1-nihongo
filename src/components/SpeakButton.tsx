import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { isSpeechSupported, speakJapanese } from '../utils/speech';
import { useApp } from '../context/AppContext';

interface SpeakButtonProps {
  text: string;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
}

export const SpeakButton: React.FC<SpeakButtonProps> = ({
  text,
  size = 'sm',
  label,
  className = '',
}) => {
  const { progress } = useApp();
  const [speaking, setSpeaking] = useState(false);

  if (!isSpeechSupported()) {
    return null;
  }

  const sizeClass =
    size === 'lg'
      ? 'h-11 px-4 text-sm gap-2 whitespace-nowrap'
      : size === 'md'
        ? 'h-9 px-3 text-xs gap-1.5 whitespace-nowrap'
        : label
          ? 'h-8 px-2.5 text-xs gap-1.5 whitespace-nowrap'
          : 'h-8 w-8';

  const iconSize = size === 'lg' ? 18 : size === 'md' ? 16 : 15;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const ok = speakJapanese(text, progress.settings.speechRate);
    if (ok) {
      setSpeaking(true);
      window.setTimeout(() => setSpeaking(false), 750);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title="Nghe phát âm tiếng Nhật (ja-JP)"
      aria-label={`Nghe phát âm ${text}`}
      className={`inline-flex items-center justify-center rounded-lg border transition-all cursor-pointer select-none ${
        speaking
          ? 'border-teal-500 bg-teal-600 text-white shadow-sm'
          : 'border-slate-200 bg-white text-slate-600 hover:border-teal-400 hover:bg-teal-50 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-teal-500 dark:hover:bg-teal-950/60 dark:hover:text-teal-300'
      } ${sizeClass} ${className}`}
    >
      <Volume2 size={iconSize} className={speaking ? 'animate-pulse' : ''} />
      {label && <span className="font-medium">{label}</span>}
    </button>
  );
};
