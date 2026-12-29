import React, { useEffect, useState } from 'react';
import { ArrowLeft, RotateCcw, Timer, Trophy } from 'lucide-react';
import type { VocabItem } from '../../types';
import { useApp } from '../../context/AppContext';
import { RubyText } from '../RubyText';
import { shuffleArray } from '../../utils/japanese';
import { speakJapanese } from '../../utils/speech';

interface MatchingGameProps {
  words: VocabItem[];
  onExit: () => void;
}

interface Tile {
  uid: string;
  wordId: string;
  side: 'jp' | 'vi';
  content: string;
  reading: string;
}

function buildBoard(words: VocabItem[]): Tile[] {
  const chosen = shuffleArray(words).slice(0, Math.min(6, words.length));
  const tiles: Tile[] = [];
  for (const w of chosen) {
    tiles.push({
      uid: `jp-${w.id}`,
      wordId: w.id,
      side: 'jp',
      content: w.ruby,
      reading: w.reading || w.jp,
    });
    tiles.push({
      uid: `vi-${w.id}`,
      wordId: w.id,
      side: 'vi',
      content: w.vi,
      reading: w.reading || w.jp,
    });
  }
  return shuffleArray(tiles);
}

export const MatchingGame: React.FC<MatchingGameProps> = ({ words, onExit }) => {
  const { progress, updateGameRecords, recordStudyActivity } = useApp();
  const [tiles, setTiles] = useState<Tile[]>(() => buildBoard(words));
  const [selected, setSelected] = useState<Tile | null>(null);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(() => new Set());
  const [wrongPair, setWrongPair] = useState<[string, string] | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [startTime, setStartTime] = useState<number>(() => Date.now());
  const [isNewRecord, setIsNewRecord] = useState(false);

  const pairCount = tiles.length / 2;
  const finished = pairCount > 0 && matchedIds.size === pairCount;

  useEffect(() => {
    recordStudyActivity();
  }, [recordStudyActivity]);

  // Stopwatch
  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - startTime);
    }, 100);
    return () => window.clearInterval(id);
  }, [finished, startTime]);

  const startNewRound = () => {
    setTiles(buildBoard(words));
    setSelected(null);
    setMatchedIds(new Set());
    setWrongPair(null);
    setMistakes(0);
    setElapsedMs(0);
    setIsNewRecord(false);
    setStartTime(Date.now());
  };

  const handleTileClick = (tile: Tile) => {
    if (finished || matchedIds.has(tile.wordId) || wrongPair) return;

    if (tile.side === 'jp') {
      speakJapanese(tile.reading, progress.settings.speechRate);
    }

    if (!selected) {
      setSelected(tile);
      return;
    }

    if (selected.uid === tile.uid) {
      setSelected(null);
      return;
    }

    // Must match opposite sides with same wordId
    if (selected.wordId === tile.wordId && selected.side !== tile.side) {
      const nextMatched = new Set(matchedIds);
      nextMatched.add(tile.wordId);
      setMatchedIds(nextMatched);
      setSelected(null);

      if (nextMatched.size === pairCount) {
        const finalSec = Number(((Date.now() - startTime) / 1000).toFixed(1));
        setElapsedMs(finalSec * 1000);
        const prevBest = progress.records.matchingBestSeconds;
        if (prevBest === null || finalSec < prevBest) {
          setIsNewRecord(true);
          updateGameRecords((r) => ({ ...r, matchingBestSeconds: finalSec }));
        }
      }
    } else {
      setMistakes((m) => m + 1);
      setWrongPair([selected.uid, tile.uid]);
      setSelected(null);
      window.setTimeout(() => setWrongPair(null), 450);
    }
  };

  const secondsText = (elapsedMs / 1000).toFixed(1);

  if (finished) {
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5 shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
          <Trophy size={28} />
        </div>
        <div>
          {isNewRecord && (
            <span className="inline-block mb-1.5 px-3 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-xs font-extrabold">
              🎉 Kỷ lục cá nhân mới!
            </span>
          )}
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Ghép xong {pairCount} cặp thẻ!
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 rounded-2xl bg-teal-50 dark:bg-teal-950/50">
            <div className="text-xl font-extrabold text-teal-700 dark:text-teal-300 font-mono">
              {secondsText}s
            </div>
            <div className="text-[11px] font-semibold text-slate-500">Thời gian</div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800">
            <div className="text-xl font-extrabold text-slate-900 dark:text-white font-mono">
              {progress.records.matchingBestSeconds !== null
                ? `${progress.records.matchingBestSeconds.toFixed(1)}s`
                : `${secondsText}s`}
            </div>
            <div className="text-[11px] font-semibold text-slate-500">Kỷ lục tốt nhất</div>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50">
            <div className="text-xl font-extrabold text-amber-700 dark:text-amber-300 font-mono">
              {mistakes}
            </div>
            <div className="text-[11px] font-semibold text-slate-500">Số lần nhầm</div>
          </div>
        </div>

        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={startNewRound}
            className="flex-1 h-11 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-sm cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <RotateCcw size={15} />
            <span>Chơi 6 cặp mới</span>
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

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 text-slate-500 hover:text-teal-700 cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Đổi phạm vi</span>
        </button>

        <div className="flex items-center gap-3">
          <span className="text-slate-500">
            Đã ghép: {matchedIds.size}/{pairCount}
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300 font-mono">
            <Timer size={13} /> {secondsText}s
          </span>
          {progress.records.matchingBestSeconds !== null && (
            <span className="hidden sm:inline text-slate-400 font-mono">
              Kỷ lục: {progress.records.matchingBestSeconds.toFixed(1)}s
            </span>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
        Chọn 1 thẻ tiếng Nhật rồi chọn nghĩa tiếng Việt tương ứng để xóa nhanh cả bàn!
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3">
        {tiles.map((tile) => {
          const isMatched = matchedIds.has(tile.wordId);
          const isSelected = selected?.uid === tile.uid;
          const isWrong = wrongPair?.includes(tile.uid);

          return (
            <button
              key={tile.uid}
              type="button"
              disabled={isMatched}
              onClick={() => handleTileClick(tile)}
              className={`min-h-24 sm:min-h-28 p-3 rounded-2xl border-2 flex flex-col items-center justify-center text-center transition-all select-none ${
                isMatched
                  ? 'opacity-0 pointer-events-none scale-90'
                  : isWrong
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 scale-95'
                    : isSelected
                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/70 text-teal-900 dark:text-teal-100 shadow-md -translate-y-0.5 cursor-pointer'
                      : tile.side === 'jp'
                        ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-400 cursor-pointer'
                        : 'border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70 hover:border-teal-400 cursor-pointer'
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                {tile.side === 'jp' ? 'Tiếng Nhật' : 'Tiếng Việt'}
              </span>
              {tile.side === 'jp' ? (
                <RubyText
                  html={tile.content}
                  interactive={false}
                  className="text-base sm:text-lg font-bold text-slate-900 dark:text-white jp-line"
                />
              ) : (
                <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 leading-snug">
                  {tile.content}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
