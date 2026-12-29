import React, { useState } from 'react';
import { Delete } from 'lucide-react';
import { hiraganaToKatakana, type ImeMode } from '../utils/ime';

interface KeyDef {
  kana: string;
  romaji: string;
}

const BASIC_ROWS: (KeyDef | null)[][] = [
  [{ kana: 'あ', romaji: 'a' }, { kana: 'い', romaji: 'i' }, { kana: 'う', romaji: 'u' }, { kana: 'え', romaji: 'e' }, { kana: 'お', romaji: 'o' }],
  [{ kana: 'か', romaji: 'ka' }, { kana: 'き', romaji: 'ki' }, { kana: 'く', romaji: 'ku' }, { kana: 'け', romaji: 'ke' }, { kana: 'こ', romaji: 'ko' }],
  [{ kana: 'さ', romaji: 'sa' }, { kana: 'し', romaji: 'shi' }, { kana: 'す', romaji: 'su' }, { kana: 'せ', romaji: 'se' }, { kana: 'そ', romaji: 'so' }],
  [{ kana: 'た', romaji: 'ta' }, { kana: 'ち', romaji: 'chi' }, { kana: 'つ', romaji: 'tsu' }, { kana: 'て', romaji: 'te' }, { kana: 'と', romaji: 'to' }],
  [{ kana: 'な', romaji: 'na' }, { kana: 'に', romaji: 'ni' }, { kana: 'ぬ', romaji: 'nu' }, { kana: 'ね', romaji: 'ne' }, { kana: 'の', romaji: 'no' }],
  [{ kana: 'は', romaji: 'ha' }, { kana: 'ひ', romaji: 'hi' }, { kana: 'ふ', romaji: 'fu' }, { kana: 'へ', romaji: 'he' }, { kana: 'ほ', romaji: 'ho' }],
  [{ kana: 'ま', romaji: 'ma' }, { kana: 'み', romaji: 'mi' }, { kana: 'む', romaji: 'mu' }, { kana: 'め', romaji: 'me' }, { kana: 'も', romaji: 'mo' }],
  [{ kana: 'や', romaji: 'ya' }, null, { kana: 'ゆ', romaji: 'yu' }, null, { kana: 'よ', romaji: 'yo' }],
  [{ kana: 'ら', romaji: 'ra' }, { kana: 'り', romaji: 'ri' }, { kana: 'る', romaji: 'ru' }, { kana: 'れ', romaji: 're' }, { kana: 'ろ', romaji: 'ro' }],
  [{ kana: 'わ', romaji: 'wa' }, null, { kana: 'を', romaji: 'wo' }, null, { kana: 'ん', romaji: 'nn' }],
];

const DAKUON_ROWS: KeyDef[][] = [
  [{ kana: 'が', romaji: 'ga' }, { kana: 'ぎ', romaji: 'gi' }, { kana: 'ぐ', romaji: 'gu' }, { kana: 'げ', romaji: 'ge' }, { kana: 'ご', romaji: 'go' }],
  [{ kana: 'ざ', romaji: 'za' }, { kana: 'じ', romaji: 'ji' }, { kana: 'ず', romaji: 'zu' }, { kana: 'ぜ', romaji: 'ze' }, { kana: 'ぞ', romaji: 'zo' }],
  [{ kana: 'だ', romaji: 'da' }, { kana: 'ぢ', romaji: 'di' }, { kana: 'づ', romaji: 'du' }, { kana: 'で', romaji: 'de' }, { kana: 'ど', romaji: 'do' }],
  [{ kana: 'ば', romaji: 'ba' }, { kana: 'び', romaji: 'bi' }, { kana: 'ぶ', romaji: 'bu' }, { kana: 'べ', romaji: 'be' }, { kana: 'ぼ', romaji: 'bo' }],
  [{ kana: 'ぱ', romaji: 'pa' }, { kana: 'ぴ', romaji: 'pi' }, { kana: 'ぷ', romaji: 'pu' }, { kana: 'ぺ', romaji: 'pe' }, { kana: 'ぽ', romaji: 'po' }],
];

const YOON_KEYS: KeyDef[] = [
  { kana: 'きゃ', romaji: 'kya' }, { kana: 'きゅ', romaji: 'kyu' }, { kana: 'きょ', romaji: 'kyo' },
  { kana: 'しゃ', romaji: 'sha' }, { kana: 'しゅ', romaji: 'shu' }, { kana: 'しょ', romaji: 'sho' },
  { kana: 'ちゃ', romaji: 'cha' }, { kana: 'ちゅ', romaji: 'chu' }, { kana: 'ちょ', romaji: 'cho' },
  { kana: 'にゃ', romaji: 'nya' }, { kana: 'にゅ', romaji: 'nyu' }, { kana: 'にょ', romaji: 'nyo' },
  { kana: 'ひゃ', romaji: 'hya' }, { kana: 'ひゅ', romaji: 'hyu' }, { kana: 'ひょ', romaji: 'hyo' },
  { kana: 'みゃ', romaji: 'mya' }, { kana: 'みゅ', romaji: 'myu' }, { kana: 'みょ', romaji: 'myo' },
  { kana: 'りゃ', romaji: 'rya' }, { kana: 'りゅ', romaji: 'ryu' }, { kana: 'りょ', romaji: 'ryo' },
  { kana: 'ぎゃ', romaji: 'gya' }, { kana: 'ぎゅ', romaji: 'gyu' }, { kana: 'ぎょ', romaji: 'gyo' },
  { kana: 'じゃ', romaji: 'ja' }, { kana: 'じゅ', romaji: 'ju' }, { kana: 'じょ', romaji: 'jo' },
  { kana: 'びゃ', romaji: 'bya' }, { kana: 'びゅ', romaji: 'byu' }, { kana: 'びょ', romaji: 'byo' },
  { kana: 'ぴゃ', romaji: 'pya' }, { kana: 'ぴゅ', romaji: 'pyu' }, { kana: 'ぴょ', romaji: 'pyo' },
];

interface JapaneseVirtualKeyboardProps {
  mode: ImeMode;
  onInsert: (char: string) => void;
  onBackspace: () => void;
}

export const JapaneseVirtualKeyboard: React.FC<JapaneseVirtualKeyboardProps> = ({
  mode,
  onInsert,
  onBackspace,
}) => {
  const [tab, setTab] = useState<'basic' | 'dakuon' | 'yoon'>('basic');
  const isKata = mode === 'katakana';
  const fmt = (k: string) => (isKata ? hiraganaToKatakana(k) : k);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/95 dark:bg-slate-900/95 p-2.5 sm:p-3 space-y-2.5 select-none shadow-sm">
      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="inline-flex rounded-xl p-0.5 bg-slate-200/80 dark:bg-slate-800 gap-0.5">
          {[
            { id: 'basic' as const, label: isKata ? '46 âm (ア〜ン)' : '46 âm (あ〜ん)' },
            { id: 'dakuon' as const, label: isKata ? '濁音 (ガ・パ)' : '濁音 (が・ぱ)' },
            { id: 'yoon' as const, label: isKata ? 'Âm ghép (キャ)' : 'Âm ghép (きゃ)' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span className="text-[10px] font-medium text-slate-400 hidden sm:inline">
          Chạm phím để nhập trực tiếp (kèm nhãn Romaji)
        </span>
      </div>

      {/* Keys Grid */}
      {tab === 'basic' && (
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1">
          {BASIC_ROWS.flat().map((k, idx) =>
            k ? (
              <button
                key={`${k.kana}-${idx}`}
                type="button"
                onClick={() => onInsert(fmt(k.kana))}
                className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-teal-500 hover:bg-teal-50 dark:hover:bg-teal-950/60 active:scale-95 transition-all flex flex-col items-center justify-center cursor-pointer"
              >
                <span className="font-jp text-base font-bold text-slate-900 dark:text-white leading-none">
                  {fmt(k.kana)}
                </span>
                <span className="font-mono text-[9px] text-slate-400 leading-none mt-0.5">
                  {k.romaji}
                </span>
              </button>
            ) : (
              <div key={`empty-${idx}`} className="hidden sm:block" />
            )
          )}
        </div>
      )}

      {tab === 'dakuon' && (
        <div className="grid grid-cols-5 gap-1.5">
          {DAKUON_ROWS.flat().map((k) => (
            <button
              key={k.kana}
              type="button"
              onClick={() => onInsert(fmt(k.kana))}
              className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-teal-500 hover:bg-teal-50 dark:hover:bg-teal-950/60 active:scale-95 transition-all flex flex-col items-center justify-center cursor-pointer"
            >
              <span className="font-jp text-base font-bold text-slate-900 dark:text-white leading-none">
                {fmt(k.kana)}
              </span>
              <span className="font-mono text-[9px] text-slate-400 leading-none mt-0.5">
                {k.romaji}
              </span>
            </button>
          ))}
        </div>
      )}

      {tab === 'yoon' && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {YOON_KEYS.map((k) => (
            <button
              key={k.kana}
              type="button"
              onClick={() => onInsert(fmt(k.kana))}
              className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-teal-500 hover:bg-teal-50 dark:hover:bg-teal-950/60 active:scale-95 transition-all flex flex-col items-center justify-center cursor-pointer"
            >
              <span className="font-jp text-sm font-bold text-slate-900 dark:text-white leading-none">
                {fmt(k.kana)}
              </span>
              <span className="font-mono text-[9px] text-slate-400 leading-none mt-0.5">
                {k.romaji}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Special Keys Row */}
      <div className="grid grid-cols-6 gap-1.5 pt-1 border-t border-slate-200/80 dark:border-slate-800">
        {[
          { val: fmt('っ'), label: fmt('っ'), hint: 'xtsu' },
          { val: 'ー', label: 'ー', hint: 'dài' },
          { val: '、', label: '、', hint: 'phẩy' },
          { val: '。', label: '。', hint: 'chấm' },
          { val: ' ', label: '␣', hint: 'cách' },
        ].map((sp) => (
          <button
            key={sp.hint}
            type="button"
            onClick={() => onInsert(sp.val)}
            className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-teal-500 active:scale-95 flex flex-col items-center justify-center cursor-pointer"
          >
            <span className="font-jp text-sm font-bold text-slate-900 dark:text-white leading-none">
              {sp.label}
            </span>
            <span className="text-[9px] text-slate-400 leading-none mt-0.5">{sp.hint}</span>
          </button>
        ))}

        <button
          type="button"
          onClick={onBackspace}
          className="h-10 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 active:scale-95 flex flex-col items-center justify-center cursor-pointer"
          title="Xóa lùi 1 ký tự"
        >
          <Delete size={16} />
          <span className="text-[9px] font-bold leading-none mt-0.5">Xóa</span>
        </button>
      </div>
    </div>
  );
};
