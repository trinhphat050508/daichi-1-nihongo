// 100% Client-Side Offline Japanese Romaji -> Hiragana/Katakana IME Engine + Kanji Candidate Lookup

export type ImeMode = 'hiragana' | 'katakana' | 'romaji';

const ROMAJI_TABLE: Record<string, string> = {
  // 4-char small kana
  xtsu: 'っ', ltsu: 'っ',

  // 3-char combos & small kana
  sha: 'しゃ', shi: 'し', shu: 'しゅ', she: 'しぇ', sho: 'しょ',
  sya: 'しゃ', syi: 'しぃ', syu: 'しゅ', sye: 'しぇ', syo: 'しょ',
  cha: 'ちゃ', chi: 'ち', chu: 'ちゅ', che: 'ちぇ', cho: 'ちょ',
  tya: 'ちゃ', tyi: 'ちぃ', tyu: 'ちゅ', tye: 'ちぇ', tyo: 'ちょ',
  cya: 'ちゃ', cyi: 'ちぃ', cyu: 'ちゅ', cye: 'ちぇ', cyo: 'ちょ',
  tsu: 'つ',
  tsa: 'つぁ', tsi: 'つぃ', tse: 'つぇ', tso: 'つぉ',
  jya: 'じゃ', jyi: 'じぃ', jyu: 'じゅ', jye: 'じぇ', jyo: 'じょ',
  zya: 'じゃ', zyi: 'じぃ', zyu: 'じゅ', zye: 'じぇ', zyo: 'じょ',
  dya: 'ぢゃ', dyi: 'ぢぃ', dyu: 'ぢゅ', dye: 'ぢぇ', dyo: 'ぢょ',
  kya: 'きゃ', kyi: 'きぃ', kyu: 'きゅ', kye: 'きぇ', kyo: 'きょ',
  gya: 'ぎゃ', gyi: 'ぎぃ', gyu: 'ぎゅ', gye: 'ぎぇ', gyo: 'ぎょ',
  nya: 'にゃ', nyi: 'にぃ', nyu: 'にゅ', nye: 'にぇ', nyo: 'にょ',
  hya: 'ひゃ', hyi: 'ひぃ', hyu: 'ひゅ', hye: 'ひぇ', hyo: 'ひょ',
  bya: 'びゃ', byi: 'びぃ', byu: 'びゅ', bye: 'びぇ', byo: 'びょ',
  pya: 'ぴゃ', pyi: 'ぴぃ', pyu: 'ぴゅ', pye: 'ぴぇ', pyo: 'ぴょ',
  mya: 'みゃ', myi: 'みぃ', myu: 'みゅ', mye: 'みぇ', myo: 'みょ',
  rya: 'りゃ', ryi: 'りぃ', ryu: 'りゅ', rye: 'りぇ', ryo: 'りょ',
  fya: 'ふゃ', fyu: 'ふゅ', fyo: 'ふょ',
  thi: 'てぃ', dhi: 'でぃ', dhu: 'でゅ', twu: 'とぅ', dwu: 'どぅ',
  xya: 'ゃ', xyu: 'ゅ', xyo: 'ょ', xtu: 'っ', xwa: 'ゎ',
  lya: 'ゃ', lyu: 'ゅ', lyo: 'ょ', ltu: 'っ', lwa: 'ゎ',
  lts: '', // handled via 4-char prefix check

  // 2-char kana
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  sa: 'さ', si: 'し', su: 'す', se: 'せ', so: 'そ',
  ta: 'た', ti: 'ち', tu: 'つ', te: 'て', to: 'と',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', hu: 'ふ', he: 'へ', ho: 'ほ',
  fu: 'ふ', fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wi: 'うぃ', we: 'うぇ', wo: 'を',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  za: 'ざ', zi: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  ji: 'じ', ja: 'じゃ', ju: 'じゅ', je: 'じぇ', jo: 'じょ',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  va: 'ゔぁ', vi: 'ゔぃ', vu: 'ゔ', ve: 'ゔぇ', vo: 'ゔぉ',
  xa: 'ぁ', xi: 'ぃ', xu: 'ぅ', xe: 'ぇ', xo: 'ぉ',
  la: 'ぁ', li: 'ぃ', lu: 'ぅ', le: 'ぇ', lo: 'ぉ',
  nn: 'ん', "n'": 'ん',

  // 1-char vowels & punctuation
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  '-': 'ー',
};

// Remove placeholder empty key if present
delete ROMAJI_TABLE.lts;

const SOKUON_CONSONANTS = new Set([
  'b', 'c', 'd', 'f', 'g', 'h', 'j', 'k', 'm', 'p', 'q', 'r', 's', 't', 'v', 'w', 'z',
]);

const VOWELS_OR_YN = new Set(['a', 'i', 'u', 'e', 'o', 'y', 'n', "'"]);

export function hiraganaToKatakana(str: string): string {
  return str.replace(/[\u3041-\u3096]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0x60));
}

export function katakanaToHiraganaIme(str: string): string {
  return str.replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

/**
 * Converts Romaji segments inside `input` into Hiragana or Katakana in real time.
 * Keeps trailing incomplete romaji (e.g. "k", "sh", "n") intact while typing unless `finalize=true`.
 */
export function convertRomajiToKana(
  input: string,
  mode: ImeMode = 'hiragana',
  finalize = false
): string {
  if (mode === 'romaji' || !input) return input;

  let out = '';
  let i = 0;
  const len = input.length;

  while (i < len) {
    const ch = input[i];
    const lower = ch.toLowerCase();

    // Only convert ASCII letters, hyphen, apostrophe after n, Japanese punctuation helpers
    const isAsciiLetter = lower >= 'a' && lower <= 'z';

    if (!isAsciiLetter) {
      if (ch === '-') {
        out += 'ー';
        i++;
        continue;
      }
      if (ch === '.') {
        out += '。';
        i++;
        continue;
      }
      if (ch === ',') {
        out += '、';
        i++;
        continue;
      }
      out += ch;
      i++;
      continue;
    }

    // Handle 'tch' -> 'っ' + keep 'ch'
    if (
      lower === 't' &&
      i + 2 < len &&
      input.slice(i + 1, i + 3).toLowerCase() === 'ch'
    ) {
      out += 'っ';
      i += 1;
      continue;
    }

    // Handle double consonants for sokuon っ (excluding 'nn' which is ん)
    if (
      SOKUON_CONSONANTS.has(lower) &&
      i + 1 < len &&
      input[i + 1].toLowerCase() === lower
    ) {
      out += 'っ';
      i += 1;
      continue;
    }

    // Special handling for 'n'
    if (lower === 'n') {
      if (i + 1 >= len) {
        out += finalize ? 'ん' : ch;
        i += 1;
        continue;
      }
      const next = input[i + 1].toLowerCase();
      if (next === 'n' || next === "'") {
        out += 'ん';
        i += 2;
        continue;
      }
      // n followed by another consonant (not vowel, not y, not n) -> ん immediately!
      if (next >= 'a' && next <= 'z' && !VOWELS_OR_YN.has(next)) {
        out += 'ん';
        i += 1;
        continue;
      }
      // n followed by non-letter (like space/punctuation/kana) -> ん
      if (!(next >= 'a' && next <= 'z')) {
        out += 'ん';
        i += 1;
        continue;
      }
      // Otherwise falls through to match na/ni/nu/ne/no/nya/nyu/nyo
    }

    // Try longest match first: 4 -> 3 -> 2 -> 1
    let matched = false;
    for (const size of [4, 3, 2, 1]) {
      if (i + size <= len) {
        const slice = input.slice(i, i + size).toLowerCase();
        if (ROMAJI_TABLE[slice]) {
          out += ROMAJI_TABLE[slice];
          i += size;
          matched = true;
          break;
        }
      }
    }

    if (!matched) {
      // Keep incomplete romaji character intact (e.g. 'k', 's', 'sh', 't')
      out += ch;
      i += 1;
    }
  }

  return mode === 'katakana' ? hiraganaToKatakana(out) : out;
}

// ==================== KANA -> ROMAJI (for hints & search) ====================
const KANA_TO_ROMAJI_MAP: Record<string, string> = {
  // Digraphs
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo',
  てぃ: 'ti', でぃ: 'di', うぃ: 'wi', うぇ: 'we',
  // Monographs
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'wo', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'di', づ: 'du', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ぁ: 'xa', ぃ: 'xi', ぅ: 'xu', ぇ: 'xe', ぉ: 'xo',
  ゃ: 'xya', ゅ: 'xyu', ょ: 'xyo', っ: 'xtsu',
  ー: '-', '。': '.', '、': ',', '・': ' ',
};

export function kanaToRomaji(input: string): string {
  const hira = katakanaToHiraganaIme(input);
  let res = '';
  let i = 0;

  while (i < hira.length) {
    const ch = hira[i];

    // Sokuon っ doubles the next consonant
    if (ch === 'っ' && i + 1 < hira.length) {
      const next2 = hira.slice(i + 1, i + 3);
      const next1 = hira[i + 1];
      const nextRom = KANA_TO_ROMAJI_MAP[next2] || KANA_TO_ROMAJI_MAP[next1];
      if (nextRom && /^[a-z]/.test(nextRom)) {
        res += nextRom[0];
        i += 1;
        continue;
      }
    }

    // ん before vowel or y -> write "nn" so hint teaches accurate typing!
    if (ch === 'ん') {
      const next = hira[i + 1];
      const nextRom = next ? KANA_TO_ROMAJI_MAP[next] : '';
      if (!next || (nextRom && /^[aiueoyn]/.test(nextRom))) {
        res += 'nn';
      } else {
        res += 'n';
      }
      i += 1;
      continue;
    }

    const pair = hira.slice(i, i + 2);
    if (pair.length === 2 && KANA_TO_ROMAJI_MAP[pair]) {
      res += KANA_TO_ROMAJI_MAP[pair];
      i += 2;
      continue;
    }

    if (KANA_TO_ROMAJI_MAP[ch]) {
      res += KANA_TO_ROMAJI_MAP[ch];
    } else {
      res += ch;
    }
    i += 1;
  }

  return res;
}

// ==================== IME KANJI CANDIDATE DICTIONARY ====================
export interface ImeCandidate {
  surface: string; // e.g. "学校"
  reading: string; // e.g. "がっこう"
  vi: string;
  source: 'compound' | 'vocab' | 'family' | 'kanji';
}

export interface ImeLookupResult {
  matchedReading: string;
  startIndex: number; // start index in original input string to replace
  candidates: ImeCandidate[];
}

export interface ImeDictionarySource {
  vocab: { jp: string; reading: string; vi: string }[];
  compounds: { jp: string; reading: string; vi: string }[];
  kanji: { char: string; kun: string[]; on: string[]; meaning: string }[];
  family: { ownJp: string; ownReading: string; otherJp: string; otherReading: string; relation: string }[];
}

function cleanSurface(jp: string): string {
  return jp
    .replace(/\[[^\]]*\]/g, '')
    .replace(/（[^）]*）/g, '')
    .replace(/\((お|ご)\)/g, '$1')
    .replace(/[～－●＊]/g, '')
    .trim();
}

export function buildImeDictionary(src: ImeDictionarySource): Map<string, ImeCandidate[]> {
  const map = new Map<string, ImeCandidate[]>();

  const add = (readingRaw: string, surfaceRaw: string, vi: string, source: ImeCandidate['source']) => {
    const surface = cleanSurface(surfaceRaw);
    if (!surface) return;
    const readings = readingRaw
      .split(/[／/,、]/)
      .map((r) => katakanaToHiraganaIme(r.replace(/[()*～－\s-]/g, '').trim()))
      .filter((r) => r.length > 0 && /^[\u3041-\u3096ー]+$/.test(r));

    for (const reading of readings) {
      if (surface === reading) continue; // Only offer conversion if surface adds Kanji/Katakana value
      const list = map.get(reading) || [];
      if (!list.some((x) => x.surface === surface)) {
        list.push({ surface, reading, vi, source });
        map.set(reading, list);
      }
    }
  };

  // Priority 1: Kanji Compounds (high relevance)
  for (const c of src.compounds) {
    add(c.reading, c.jp, c.vi, 'compound');
  }

  // Priority 2: Family Pairs (own & other)
  for (const f of src.family) {
    add(f.ownReading, f.ownJp, `${f.relation} (gia đình tôi)`, 'family');
    add(f.otherReading, f.otherJp, `${f.relation} (người khác)`, 'family');
  }

  // Priority 3: All 714 Vocabulary Items
  for (const v of src.vocab) {
    add(v.reading, v.jp, v.vi, 'vocab');
    // Also add stripped stem without (お)/(ご) if applicable
    if (/^\((お|ご)\)/.test(v.jp)) {
      const noPreJp = v.jp.replace(/^\((お|ご)\)/, '');
      const noPreRd = v.reading.replace(/^(お|ご)/, '');
      add(noPreRd, noPreJp, v.vi, 'vocab');
    }
  }

  // Priority 4: 48 Individual Kanji by Kun & On readings
  for (const k of src.kanji) {
    for (const kun of k.kun) {
      const cleanKun = kun.replace(/[()*]/g, '').split('-')[0];
      if (cleanKun) add(cleanKun, k.char, `Kanji: ${k.meaning}`, 'kanji');
    }
    for (const on of k.on) {
      const cleanOn = on.replace(/[()*]/g, '');
      if (cleanOn) add(cleanOn, k.char, `Kanji: ${k.meaning}`, 'kanji');
    }
  }

  // Helpful common everyday conversions for Daichi 1 sentence typing
  const extras: [string, string, string][] = [
    ['わたし', '私', 'tôi'],
    ['にほん', '日本', 'Nhật Bản'],
    ['にほんご', '日本語', 'tiếng Nhật'],
    ['べんきょう', '勉強', 'học tập'],
    ['きのう', '昨日', 'hôm qua'],
    ['きょう', '今日', 'hôm nay'],
    ['あした', '明日', 'ngày mai'],
    ['いっしょ', '一緒', 'cùng nhau'],
    ['ひとり', '一人', 'một mình'],
    ['ふたり', '二人', 'hai người'],
    ['ともだち', '友達', 'bạn bè'],
    ['でんしゃ', '電車', 'tàu điện'],
    ['ひこうき', '飛行機', 'máy bay'],
    ['じてんしゃ', '自転車', 'xe đạp'],
    ['びょういん', '病院', 'bệnh viện'],
    ['ぎんこう', '銀行', 'ngân hàng'],
    ['ゆうびんきょく', '郵便局', 'bưu điện'],
    ['えき', '駅', 'nhà ga'],
    ['たべます', '食べます', 'ăn'],
    ['のみます', '飲みます', 'uống'],
    ['いきます', '行きます', 'đi'],
    ['きます', '来ます', 'đến'],
    ['かえります', '帰ります', 'về'],
    ['みます', '見ます', 'xem'],
    ['ききます', '聞きます', 'nghe'],
    ['よみます', '読みます', 'đọc'],
    ['かきます', '書きます', 'viết'],
    ['かいます', '買います', 'mua'],
    ['おきます', '起きます', 'thức dậy'],
    ['ねます', '寝ます', 'ngủ'],
    ['はたらきます', '働きます', 'làm việc'],
    ['やすみます', '休みます', 'nghỉ ngơi'],
    ['すき', '好き', 'thích'],
    ['きらい', '嫌い', 'ghét'],
    ['じょうず', '上手', 'giỏi'],
    ['へた', '下手', 'dở'],
    ['わかります', '分かります', 'hiểu'],
  ];
  for (const [r, s, v] of extras) add(r, s, v, 'vocab');

  return map;
}

/**
 * Looks up the longest trailing Hiragana segment in `text` that has Kanji candidates.
 * Works both for single words ("がっこう") and inside sentences ("わたしはがっこう").
 */
export function lookupTrailingCandidates(
  text: string,
  dict: Map<string, ImeCandidate[]>,
  maxCandidates = 7
): ImeLookupResult | null {
  if (!text) return null;
  // Finalize a trailing lone 'n' if needed only for lookup? Keep exact kana run at end:
  const hiraTailMatch = text.match(/[\u3041-\u3096ー]+$/);
  if (!hiraTailMatch) return null;

  const tail = hiraTailMatch[0];
  const tailStart = text.length - tail.length;

  // Try longest suffix of tail first (up to 10 chars)
  const maxLen = Math.min(tail.length, 10);
  for (let len = maxLen; len >= 1; len--) {
    const sub = tail.slice(tail.length - len);
    const hits = dict.get(sub);
    if (hits && hits.length > 0) {
      return {
        matchedReading: sub,
        startIndex: tailStart + (tail.length - len),
        candidates: hits.slice(0, maxCandidates),
      };
    }
  }
  return null;
}
