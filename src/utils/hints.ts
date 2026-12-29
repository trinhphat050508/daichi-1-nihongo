import type {
  KanjiCompoundItem,
  KanjiItem,
  VocabItem,
} from '../types';
import type { HintStep } from '../components/HintPanel';
import { KANJI_BY_CHAR, VOCAB_GROUPS } from '../data/loader';
import { kanaToRomaji, katakanaToHiraganaIme } from './ime';

const VOCAB_GROUP_LABEL_MAP = new Map(VOCAB_GROUPS.map((g) => [g.id, g.shortLabel]));

/** Strip HTML tags (e.g. ruby markup) for plain-text length/spoiler checks */
function stripHtml(raw: string): string {
  return raw.replace(/<rt>.*?<\/rt>/g, '').replace(/<[^>]+>/g, '').trim();
}

/**
 * Ensures a hint string never literally contains the exact target answer
 * (used for Level 1 & Level 2 spoiler guards in mini-games).
 */
export function sanitizeSpoiler(hint: string, forbidden: string[]): string {
  let out = hint;
  for (const term of forbidden) {
    const clean = term.trim();
    if (!clean || clean.length < 2) continue;
    if (out.includes(clean)) {
      out = out.split(clean).join('___');
    }
  }
  return out;
}

/** Count Japanese moras/syllables roughly by ignoring small combining kana (ゃゅょぁぃぅぇぉ) */
export function countJapaneseSyllables(reading: string): number {
  const primary = reading.split(/[／/、]/)[0]?.replace(/[\s()（）～－-]/g, '') || '';
  const hira = katakanaToHiraganaIme(primary);
  let count = 0;
  for (const ch of Array.from(hira)) {
    if ('ゃゅょぁぃぅぇぉ'.includes(ch)) continue;
    if (/[\u3041-\u3096ー]/.test(ch)) count += 1;
  }
  return count || Array.from(primary).length;
}

/** Mask a reading/romaji string revealing only the first `revealCount` characters */
export function maskReading(text: string, revealCount = 1): string {
  const primary = text.split(/[／/]/)[0]?.trim() || '';
  const chars = Array.from(primary);
  if (chars.length <= revealCount) return '_'.repeat(Math.max(1, chars.length));
  const head = chars.slice(0, revealCount).join('');
  const restLen = Math.min(4, chars.length - revealCount);
  return `${head}${'_'.repeat(restLen)}`;
}

/** Shorten Vietnamese gloss to 1–3 concise words for IME candidate chips */
export function shortenGloss(vi: string): string {
  const clean = vi
    .replace(/\([^)]*\)/g, '')
    .split(/[;,/]/)[0]
    .trim();
  const words = clean.split(/\s+/);
  if (words.length <= 3) return clean;
  return words.slice(0, 3).join(' ');
}

/** Build 3-level hints for Vocabulary (Lessons 1–11) */
export function buildVocabHints(
  item: VocabItem,
  direction: 'jp-vi' | 'vi-jp' | 'reading' = 'reading'
): { steps: HintStep[]; commonMistake?: string } {
  const groupLabel = VOCAB_GROUP_LABEL_MAP.get(item.group) || 'Từ vựng';
  const primaryReading = item.reading.split('／')[0]?.trim() || '';
  const syllables = countJapaneseSyllables(primaryReading);
  const romaji = kanaToRomaji(primaryReading);
  const forbidden = [item.jp, primaryReading, item.vi];

  // Level 1: Topic group + POS + syllable count
  const step1: HintStep = {
    label: 'Mức 1',
    content: `${groupLabel} · ${item.pos} · ${syllables} âm tiết`,
  };

  // Level 2: Reveal first letter (kana or romaji) without leaking full word
  const step2Content =
    direction === 'jp-vi'
      ? item.note
        ? sanitizeSpoiler(item.note, [item.vi, item.jp])
        : `Từ thuộc nhóm "${groupLabel}" (Bài ${item.lesson}).`
      : `${maskReading(primaryReading, 1)} (${maskReading(romaji, 1)})`;

  const step2: HintStep = {
    label: 'Mức 2',
    content: step2Content,
  };

  // Level 3: Closer clue (first 2 chars or family rule for family group)
  let step3Text: string;
  if (item.group === 'family') {
    step3Text =
      'Đang nói về gia đình MÌNH (khiêm nhường / 内) hay gia đình NGƯỜI KHÁC (lịch sự / 外)?';
  } else if (direction === 'jp-vi') {
    step3Text = `Nghĩa bắt đầu bằng "${maskReading(item.vi, Math.min(3, Math.max(1, item.vi.indexOf(' ') > 0 ? item.vi.indexOf(' ') : 2)))}"`;
  } else {
    const rev = Math.min(2, Math.max(1, Array.from(primaryReading).length - 1));
    step3Text = `Bắt đầu bằng ${maskReading(primaryReading, rev)} · (${maskReading(romaji, Math.min(3, Math.max(1, romaji.length - 1)))})`;
  }

  const step3: HintStep = {
    label: 'Mức 3',
    content: sanitizeSpoiler(step3Text, direction === 'jp-vi' ? [item.vi] : []),
  };

  let commonMistake: string | undefined;
  if (primaryReading.includes('っ') || primaryReading.includes('ッ')) {
    commonMistake = 'Từ này có âm ngắt っ — chú ý gõ gấp đôi phụ âm sau (vd: kk, tt, pp).';
  } else if (
    primaryReading.includes('う') &&
    /[おこごそぞとどのほぼぽもよろ]う/.test(primaryReading)
  ) {
    commonMistake = 'Từ này có trường âm お段 + う — đừng quên gõ đủ âm kéo dài.';
  } else if (item.group === 'family') {
    commonMistake = 'Dễ nhầm giữa cách gọi gia đình mình (内) và gia đình người khác (外).';
  } else if (item.note) {
    commonMistake = sanitizeSpoiler(item.note, forbidden);
  }

  return { steps: [step1, step2, step3], commonMistake };
}

/** Build 3-level hints for Family Honorific drills (内 vs 外) */
export function buildFamilyDrillHints(question: {
  context?: string;
  answer: string;
  vi: string;
  explanation: string;
}): { steps: HintStep[]; commonMistake: string } {
  const answerPlain = stripHtml(question.answer);
  const ctx = (question.context || '').toLowerCase();
  const isOther =
    ctx.includes('người khác') ||
    ctx.includes('bạn') ||
    ctx.includes('đồng nghiệp') ||
    ctx.includes('sếp') ||
    ctx.includes('hỏi');

  const step1: HintStep = {
    label: 'Mức 1',
    content: 'Đang nói về gia đình MÌNH (khiêm nhường / 内) hay gia đình NGƯỜI KHÁC (lịch sự / 外)?',
  };

  const step2: HintStep = {
    label: 'Mức 2',
    content: isOther
      ? 'Có thể là dạng lịch sự (thường thêm お/ご hoặc -さん ở ngoài).'
      : 'Chú ý vai vế trong tình huống: nói với người ngoài về người nhà mình thì dùng dạng khiêm nhường.',
  };

  const step3: HintStep = {
    label: 'Mức 3',
    content: `Từ cần chọn bắt đầu bằng "${maskReading(answerPlain, 1)}" (${Array.from(answerPlain).length} ký tự).`,
  };

  return {
    steps: [step1, step2, step3],
    commonMistake: 'Rất dễ nhầm giữa khiêm nhường (gia đình mình) và kính ngữ (gia đình người khác).',
  };
}

/** Build 3-level hints for Particle / Grammar drills */
export function buildParticleDrillHints(question: {
  lesson: number;
  promptRuby: string;
  vi: string;
  options: string[];
  answer: string;
  explanation: string;
}): { steps: HintStep[]; commonMistake: string } {
  const viLower = question.vi.toLowerCase();
  const opts = question.options.join(' / ');

  // Level 1: Sentence type / grammatical role (no particle answer revealed)
  let sentenceType = 'Câu trần thuật / xác định quan hệ giữa các từ';
  if (viLower.includes('vì') || viLower.includes('nên') || viLower.includes('tại sao')) {
    sentenceType = 'Câu nêu lý do / nguyên nhân';
  } else if (viLower.includes('hơn') || viLower.includes('nhất')) {
    sentenceType = 'Câu so sánh';
  } else if (viLower.includes('không') && (viLower.includes('?') || viLower.includes('phải'))) {
    sentenceType = 'Câu phủ định / nghi vấn';
  } else if (viLower.includes('đã') || viLower.includes('hôm qua') || viLower.includes('tuần trước')) {
    sentenceType = 'Câu thì quá khứ';
  } else if (
    viLower.includes('đi ') ||
    viLower.includes('đến ') ||
    viLower.includes('về ')
  ) {
    sentenceType = 'Câu chỉ hướng di chuyển';
  } else if (
    viLower.includes('có ') ||
    viLower.includes('ở ') ||
    viLower.includes('trong ') ||
    viLower.includes('trên ') ||
    viLower.includes('dưới ')
  ) {
    sentenceType = 'Câu tồn tại hoặc vị trí';
  } else if (viLower.includes('từ ') && viLower.includes('đến ')) {
    sentenceType = 'Câu chỉ khoảng thời gian / địa điểm';
  }

  // Level 2: Quick contrast tip between common confusing particles
  let contrastTip = `So sánh nhanh vai trò giữa các trợ từ: ${opts}`;
  const optSet = new Set(question.options);
  if (optSet.has('に') && optSet.has('で')) {
    contrastTip = 'Phân biệt: に (vị trí tồn tại / đích đến / thời gian) vs で (nơi hành động / phương tiện).';
  } else if (optSet.has('は') && optSet.has('が')) {
    contrastTip = 'Phân biệt: は (chủ đề chính của câu) vs が (chủ thể tồn tại / sở thích / năng lực).';
  } else if (optSet.has('に') && optSet.has('を')) {
    contrastTip = 'Phân biệt: を (tân ngữ chịu hành động) vs に (đích đến / thời điểm / người nhận).';
  } else if (optSet.has('へ') && optSet.has('で')) {
    contrastTip = 'Phân biệt: へ (hướng đi tới) vs で (phương tiện / nơi diễn ra hành động).';
  } else if (optSet.has('から') && optSet.has('まで')) {
    contrastTip = 'Phân biệt: から (điểm bắt đầu / lý do) vs まで (điểm kết thúc).';
  } else if (optSet.has('と') && optSet.has('や')) {
    contrastTip = 'Phân biệt: と (liệt kê đầy đủ / cùng với ai) vs や (liệt kê không đầy đủ).';
  }

  // Level 3: Short formula template with blank
  const plainPrompt = stripHtml(question.promptRuby);
  const shortTemplate = plainPrompt.replace('[ ___ ]', '[ ___ ]');

  return {
    steps: [
      { label: 'Mức 1', content: `Dạng câu: ${sentenceType} (Bài ${question.lesson})` },
      { label: 'Mức 2', content: contrastTip },
      { label: 'Mức 3', content: shortTemplate },
    ],
    commonMistake: question.explanation
      ? question.explanation
      : 'Kiểm tra lại động từ/tính từ đứng sau chỗ trống để chọn đúng trợ từ đi kèm.',
  };
}

/** Build 3-level hints for Kanji Compounds (kanji-compounds.json) */
export function buildCompoundHints(item: KanjiCompoundItem): {
  steps: HintStep[];
  commonMistake?: string;
} {
  // Level 1: Individual meaning of each single Kanji
  const compMeanings = item.components
    .map((c) => {
      const k = KANJI_BY_CHAR.get(c.char);
      return k ? `${c.char} (${k.meaning.toLowerCase()})` : c.char;
    })
    .join(' + ');

  const step1: HintStep = {
    label: 'Mức 1',
    content: `Ghép nghĩa: ${compMeanings}`,
  };

  // Level 2: Sound-change warning if specialReading
  let step2Text: string;
  if (item.specialReading) {
    if (item.reading.includes('っ')) {
      step2Text = 'Cảnh báo: Chú ý biến âm có âm ngắt っ!';
    } else if (item.specialNote) {
      step2Text = sanitizeSpoiler(`Cảnh báo: ${item.specialNote}`, [
        item.reading,
        item.romaji,
      ]);
    } else {
      step2Text = 'Cảnh báo: Cụm này có cách đọc đặc biệt / biến âm.';
    }
  } else {
    step2Text = `Đọc ghép bình thường · ${countJapaneseSyllables(item.reading)} âm tiết (không có âm ngắt đặc biệt).`;
  }

  const step2: HintStep = {
    label: 'Mức 2',
    content: step2Text,
  };

  // Level 3: Reveal start of reading
  const revKana = Math.min(2, Math.max(1, Array.from(item.reading).length - 1));
  const revRom = Math.min(3, Math.max(1, item.romaji.length - 1));
  const step3: HintStep = {
    label: 'Mức 3',
    content: `Bắt đầu bằng ${maskReading(item.reading, revKana)} (${maskReading(item.romaji, revRom)})`,
  };

  const commonMistake = item.specialReading
    ? item.specialNote || 'Cụm từ này đọc biến âm — dễ nhầm nếu ghép âm từng chữ rời.'
    : item.reading.includes('う')
      ? 'Chú ý gõ đủ trường âm khi chuyển sang Romaji/Hiragana.'
      : undefined;

  return { steps: [step1, step2, step3], commonMistake };
}

/** Build 3-level info hints for single Kanji writing quiz (canvas handles level 2/3 strokes) */
export function buildKanjiWriteHints(item: KanjiItem): {
  steps: HintStep[];
  commonMistake: string;
} {
  const kun = item.kun.length > 0 ? item.kun.join('、') : '—';
  const on = item.on.length > 0 ? item.on.join('、') : '—';

  return {
    steps: [
      {
        label: 'Mức 1',
        content: `${item.strokes} nét · Kun: ${kun} · On: ${on}`,
      },
      {
        label: 'Mức 2',
        content: 'Đã hiện mờ đúng nét tiếp theo màu cam trên ô vẽ.',
      },
      {
        label: 'Mức 3',
        content: 'Đã hiện toàn bộ chữ mẫu mờ để bạn tô theo.',
      },
    ],
    commonMistake: `Chữ này có đúng ${item.strokes} nét — chú ý viết từ trái sang phải, từ trên xuống dưới.`,
  };
}

/**
 * Targeted keystroke hint when user is stuck on a specific Japanese character
 * (used in Typing Trainer after 2 consecutive mistakes).
 */
export function getTypingCharHint(
  stuckChar: string,
  reading: string,
  stuckIdx: number
): string {
  if (stuckChar === 'っ' || stuckChar === 'ッ') {
    const nextChar = reading[stuckIdx + 1] || '';
    const nextRom = nextChar ? kanaToRomaji(nextChar) : '';
    const consonant = nextRom && /^[a-z]/i.test(nextRom) ? nextRom[0].repeat(2) : 'kk / tt';
    return `Gõ gấp đôi phụ âm sau (vd: ${consonant}) hoặc xtsu`;
  }
  if (stuckChar === 'ん' || stuckChar === 'ン') {
    return 'Gõ nn trước nguyên âm (a, i, u, e, o), n, y hoặc cuối từ';
  }
  if (stuckChar === 'ー') {
    return 'Gõ phím dấu gạch ngang "-" để tạo trường âm Katakana';
  }
  const pair = reading.slice(stuckIdx, stuckIdx + 2);
  if (pair.length === 2 && 'ゃゅょぁぃぅぇぉ'.includes(pair[1])) {
    return `Gõ tổ hợp ${kanaToRomaji(pair)}`;
  }
  const rom = kanaToRomaji(stuckChar);
  return rom ? `Gõ ${rom}` : 'Kiểm tra lại kiểu gõ (あ / ア / A)';
}
