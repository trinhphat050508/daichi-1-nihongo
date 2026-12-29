import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flame,
  Lightbulb,
  SkipForward,
  Trophy,
} from 'lucide-react';
import type { VocabItem } from '../../types';
import { useApp } from '../../context/AppContext';
import { RubyText } from '../RubyText';
import { SpeakButton } from '../SpeakButton';
import { JapaneseInput } from '../JapaneseInput';
import { convertRomajiToKana } from '../../utils/ime';
import {
  getAcceptedReadings,
  hasKanji,
  normalizeKanaInput,
  shuffleArray,
} from '../../utils/japanese';
import { speakJapanese } from '../../utils/speech';

interface TypingGameProps {
  words: VocabItem[];
  onExit: () => void;
}

type PromptMode = 'kanji' | 'vi';

export const TypingGame: React.FC<TypingGameProps> = ({ words, onExit }) => {
  const { progress, updateGameRecords, markReview, recordStudyActivity } = useApp();
  const [promptMode, setPromptMode] = useState<PromptMode>('kanji');
  const [started, setStarted] = useState(false);

  const [deck, setDeck] = useState<VocabItem[]>([]);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'correct' | 'wrong' | 'revealed'>('idle');
  const [hintShown, setHintShown] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);

  const eligibleWords = useMemo(() => {
    const cleanPool = words.filter((w) => w.reading && w.reading.trim().length > 0);
    if (promptMode === 'kanji') {
      const kanjiOnly = cleanPool.filter((w) => hasKanji(w.jp));
      return kanjiOnly.length >= 3 ? kanjiOnly : cleanPool;
    }
    return cleanPool;
  }, [words, promptMode]);

  const current = deck[index];
  const finished = started && index >= deck.length;

  const startTyping = () => {
    const picked = shuffleArray(eligibleWords).slice(0, Math.min(15, eligibleWords.length));
    setDeck(picked);
    setIndex(0);
    setInput('');
    setStatus('idle');
    setHintShown(false);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setCorrectCount(0);
    setStarted(true);
    recordStudyActivity();
    window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleNext = () => {
    setIndex((i) => i + 1);
    setInput('');
    setStatus('idle');
    setHintShown(false);
    window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current) return;

    if (status === 'correct' || status === 'revealed') {
      handleNext();
      return;
    }

    const finalized = convertRomajiToKana(input, 'hiragana', true);
    const userNorm = normalizeKanaInput(finalized);
    if (!userNorm) return;

    const accepted = getAcceptedReadings(current.reading, current.jp);
    if (accepted.includes(userNorm)) {
      const nextStreak = streak + 1;
      const gained = (hintShown ? 70 : 100) + Math.min(nextStreak * 10, 60);
      const nextScore = score + gained;
      const nextBest = Math.max(bestStreak, nextStreak);
      setScore(nextScore);
      setStreak(nextStreak);
      setBestStreak(nextBest);
      setCorrectCount((c) => c + 1);
      setStatus('correct');
      speakJapanese(current.reading || current.jp, progress.settings.speechRate);
      updateGameRecords((r) => ({
        ...r,
        typingBestScore: Math.max(r.typingBestScore, nextScore),
        typingBestStreak: Math.max(r.typingBestStreak, nextBest),
      }));
    } else {
      setStatus('wrong');
      setStreak(0);
    }
  };

  const handleReveal = () => {
    if (!current) return;
    setStatus('revealed');
    setStreak(0);
    markReview(current.id, true);
    speakJapanese(current.reading || current.jp, progress.settings.speechRate);
  };

  if (!started) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
            Gõ nhanh Hiragana (Typing Challenge)
          </h2>
          <button
            type="button"
            onClick={onExit}
            className="text-xs font-bold text-slate-500 hover:text-teal-700 cursor-pointer"
          >
            ← Quay lại
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Luyện gõ bàn phím tiếng Nhật (Hiragana / Katakana). Hệ thống tự bỏ khoảng trắng thừa và chấp nhận nhiều cách đọc hợp lệ (vd: <code>よん</code> / <code>し</code>, <code>なまえ</code> / <code>おなまえ</code>).
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[
            {
              id: 'kanji' as const,
              title: 'Nhìn Kanji → Gõ Hiragana',
              desc: 'Ẩn Furigana để rèn nhớ mặt chữ Hán',
            },
            {
              id: 'vi' as const,
              title: 'Nhìn Nghĩa Việt → Gõ Hiragana',
              desc: 'Gợi nhớ từ vựng từ nghĩa tiếng Việt',
            },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPromptMode(opt.id)}
              className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                promptMode === opt.id
                  ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50'
                  : 'border-slate-200 dark:border-slate-800 hover:border-teal-400'
              }`}
            >
              <div className="font-bold text-sm text-slate-900 dark:text-white">{opt.title}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{opt.desc}</div>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={startTyping}
          className="w-full h-12 rounded-2xl bg-teal-700 hover:bg-teal-600 text-white font-extrabold text-sm cursor-pointer transition-colors"
        >
          Bắt đầu gõ ({Math.min(15, eligibleWords.length)} từ)
        </button>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center">
          <Trophy size={28} />
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Hoàn thành thử thách gõ Hiragana!
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Gõ đúng {correctCount}/{deck.length} từ
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-teal-50 dark:bg-teal-950/50">
            <div className="text-2xl font-extrabold text-teal-700 dark:text-teal-300">{score}</div>
            <div className="text-xs font-semibold text-slate-500">Tổng điểm</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50">
            <div className="text-2xl font-extrabold text-amber-700 dark:text-amber-300">
              {bestStreak}
            </div>
            <div className="text-xs font-semibold text-slate-500">Chuỗi đúng</div>
          </div>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={startTyping}
            className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer"
          >
            Chơi ván mới
          </button>
          <button
            type="button"
            onClick={onExit}
            className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-sm cursor-pointer"
          >
            Thoát
          </button>
        </div>
      </div>
    );
  }

  const primaryReading = current.reading.split('／')[0].trim();

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between text-xs font-bold">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 text-slate-500 hover:text-teal-700 cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Thoát</span>
        </button>

        <div className="flex items-center gap-3">
          <span className="text-slate-500">
            Từ {index + 1}/{deck.length}
          </span>
          <span className="inline-flex items-center gap-1 text-orange-600 dark:text-orange-400">
            <Flame size={14} /> {streak}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-mono">
            {score} đ
          </span>
        </div>
      </div>

      {/* Prompt Card */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-3 shadow-xs">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="font-mono">
            Bài {current.lesson} · {current.pos}
          </span>
          {(status === 'correct' || status === 'revealed') && (
            <SpeakButton text={current.reading || current.jp} size="sm" />
          )}
        </div>

        {promptMode === 'kanji' ? (
          <div className="py-2 space-y-1.5">
            <div className="text-4xl font-bold text-slate-900 dark:text-white jp-line">
              <RubyText
                html={current.ruby}
                forceFurigana={status === 'correct' || status === 'revealed'}
                interactive={status === 'correct' || status === 'revealed'}
              />
            </div>
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{current.vi}</p>
          </div>
        ) : (
          <div className="py-2 space-y-2">
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {current.vi}
            </div>
            {(status === 'correct' || status === 'revealed') && (
              <div className="text-2xl font-bold text-teal-700 dark:text-teal-300 jp-line">
                <RubyText html={current.ruby} forceFurigana={true} />
              </div>
            )}
          </div>
        )}

        {hintShown && status !== 'correct' && status !== 'revealed' && (
          <div className="inline-block px-3 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 text-xs font-jp font-semibold">
            Gợi ý: bắt đầu bằng「{primaryReading.slice(0, 2)}…」({primaryReading.length} ký tự)
          </div>
        )}
      </div>

      {/* Input Form with Built-in Japanese IME */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <JapaneseInput
          inputRef={inputRef}
          value={input}
          onChange={(val) => {
            setInput(val);
            if (status === 'wrong') setStatus('idle');
          }}
          disabled={status === 'correct' || status === 'revealed'}
          defaultMode="hiragana"
          enableKanjiConvert={false}
          showModeSwitch={true}
          showVirtualKeyboardButton={true}
          placeholder="Gõ Romaji (vd: gakusei → がくせい) hoặc mở bàn phím ảo..."
          onSubmit={() => {
            if (status === 'correct' || status === 'revealed') handleNext();
          }}
          onAudioShortcut={() =>
            speakJapanese(current.reading || current.jp, progress.settings.speechRate)
          }
          inputClassName={`text-center text-xl font-bold h-14 ${
            status === 'correct'
              ? '!border-emerald-500 !text-emerald-700 dark:!text-emerald-300'
              : status === 'wrong'
                ? '!border-rose-500 !text-rose-700 dark:!text-rose-300'
                : ''
          }`}
        />

        {status === 'wrong' && (
          <p className="text-center text-xs font-bold text-rose-600 dark:text-rose-400">
            Chưa khớp cách đọc! Hãy kiểm tra lại trường âm / âm ngắt hoặc nhấn Gợi ý.
          </p>
        )}

        {(status === 'correct' || status === 'revealed') ? (
          <div className="rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm">
              {status === 'correct' ? (
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
              ) : (
                <SkipForward size={18} className="text-amber-600 shrink-0" />
              )}
              <div>
                <span className="font-bold text-slate-900 dark:text-white">
                  {status === 'correct' ? 'Chính xác! ' : 'Đáp án: '}
                </span>
                <span className="font-jp font-bold text-teal-700 dark:text-teal-300">
                  {current.reading}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <span>{index + 1 === deck.length ? 'Kết thúc' : 'Từ tiếp'}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer transition-colors"
            >
              Kiểm tra (Enter)
            </button>
            <button
              type="button"
              onClick={() => setHintShown(true)}
              className="h-11 px-3.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lightbulb size={15} />
              <span>Gợi ý</span>
            </button>
            <button
              type="button"
              onClick={handleReveal}
              className="h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <SkipForward size={15} />
              <span>Xem đáp án</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
