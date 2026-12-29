// Utilities for Japanese text matching, normalization & Vietnamese diacritic-insensitive search

export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

// Convert Katakana -> Hiragana for flexible typing comparison
export function katakanaToHiragana(str: string): string {
  return str.replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

export function normalizeKanaInput(str: string): string {
  return katakanaToHiragana(
    str
      .replace(/[\s\u3000・。、.,!?！？「」『』()（）\[\]～〜ー―-]/g, (m) => (m === 'ー' ? 'ー' : ''))
      .trim()
      .toLowerCase()
  );
}

/**
 * Generates all acceptable Hiragana/Kana answers for a vocabulary item in Typing Challenge.
 * E.g. "(お)名前" -> accepts both "おなまえ" and "なまえ"
 *      "よん／し" -> accepts both "よん" and "し"
 */
export function getAcceptedReadings(reading: string, jp: string): string[] {
  const variants = new Set<string>();
  const rawParts = reading.split(/[／/]/).map((s) => s.trim()).filter(Boolean);

  for (const part of rawParts) {
    const clean = normalizeKanaInput(part);
    if (clean) variants.add(clean);
    // If original jp has (お) or (ご), also accept without prefix
    if (/^\((お|ご)\)/.test(jp)) {
      const stripped = clean.replace(/^(お|ご)/, '');
      if (stripped) variants.add(stripped);
    }
  }

  // Also allow plain kana jp itself if it has no Kanji
  const jpClean = normalizeKanaInput(jp.replace(/\[[^\]]*\]/g, '').replace(/\((お|ご)\)/g, '$1'));
  if (jpClean && !/[\u4E00-\u9FAF]/.test(jpClean)) {
    variants.add(jpClean);
  }

  return Array.from(variants);
}

export function hasKanji(text: string): boolean {
  return /[\u4E00-\u9FAF\u3400-\u4DBF]/.test(text);
}

export function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
