import manifestJson from './manifest.json';
import familyJson from './family.json';
import particlesJson from './particles.json';
import drillsJson from './drills.json';
import kanjiJson from './kanji.json';
import kanjiStrokes1Json from './kanji-strokes-1.json';
import kanjiStrokes2Json from './kanji-strokes-2.json';
import kanjiCompoundsJson from './kanji-compounds.json';
import sentenceManifestJson from './sentences/manifest.json';
import typingKanaJson from './typing-kana.json';
import { buildImeDictionary } from '../utils/ime';
import type {
  CompoundCategoryId,
  FamilyDrillQuestion,
  FamilyPair,
  GrammarItem,
  KanjiCompoundItem,
  KanjiItem,
  KanjiStrokeTemplate,
  LessonMeta,
  ManifestData,
  ParticleDrillQuestion,
  ParticleItem,
  SentenceItem,
  SentenceManifestData,
  VocabGroupId,
  VocabItem,
} from '../types';

// Automatically discover every lesson JSON in src/data/vocab/ and src/data/grammar/
// Adding Lesson 12 later only requires adding lesson-12.json + 1 entry in manifest.json!
const vocabModules = import.meta.glob<{ default: VocabItem[] }>('./vocab/lesson-*.json', {
  eager: true,
});
const grammarModules = import.meta.glob<{ default: GrammarItem[] }>('./grammar/lesson-*.json', {
  eager: true,
});
const sentenceSetModules = import.meta.glob<{
  default: { id: string; lesson: number; title: string; count: number; items: Omit<SentenceItem, 'setId' | 'lessons' | 'crossLesson' | 'ruby' | 'reading'>[] };
}>('./sentences/*.json', {
  eager: true,
});

export const MANIFEST: ManifestData = manifestJson as ManifestData;
export const ENABLED_LESSONS: LessonMeta[] = MANIFEST.lessons.filter((l) => l.enabled);

export const ALL_VOCAB: VocabItem[] = ENABLED_LESSONS.flatMap((lesson) => {
  const key = `./vocab/${lesson.slug}.json`;
  const mod = vocabModules[key];
  return mod ? mod.default : [];
});

export const ALL_GRAMMAR: GrammarItem[] = ENABLED_LESSONS.flatMap((lesson) => {
  const key = `./grammar/${lesson.slug}.json`;
  const mod = grammarModules[key];
  return mod ? mod.default : [];
});

export const FAMILY_PAIRS: FamilyPair[] = familyJson as FamilyPair[];
export const PARTICLES: ParticleItem[] = particlesJson as ParticleItem[];
export const PARTICLE_DRILLS: ParticleDrillQuestion[] = drillsJson.particles as ParticleDrillQuestion[];
export const FAMILY_DRILLS: FamilyDrillQuestion[] = drillsJson.family as FamilyDrillQuestion[];

export const VOCAB_BY_LESSON: Record<number, VocabItem[]> = ENABLED_LESSONS.reduce(
  (acc, lesson) => {
    acc[lesson.id] = ALL_VOCAB.filter((v) => v.lesson === lesson.id);
    return acc;
  },
  {} as Record<number, VocabItem[]>
);

export const GRAMMAR_BY_LESSON: Record<number, GrammarItem[]> = ENABLED_LESSONS.reduce(
  (acc, lesson) => {
    acc[lesson.id] = ALL_GRAMMAR.filter((g) => g.lesson === lesson.id);
    return acc;
  },
  {} as Record<number, GrammarItem[]>
);

export interface VocabGroupMeta {
  id: VocabGroupId;
  label: string;
  shortLabel: string;
  description: string;
  subPos?: { id: string; label: string }[];
}

export const VOCAB_GROUPS: VocabGroupMeta[] = [
  {
    id: 'verbs',
    label: 'Động từ (Nhóm I / II / III)',
    shortLabel: 'Động từ',
    description: 'Tách rõ động từ Nhóm I, Nhóm II và Nhóm III',
    subPos: [
      { id: 'V-Ⅰ', label: 'Nhóm I (V-Ⅰ)' },
      { id: 'V-Ⅱ', label: 'Nhóm II (V-Ⅱ)' },
      { id: 'V-Ⅲ', label: 'Nhóm III (V-Ⅲ)' },
    ],
  },
  {
    id: 'adjectives',
    label: 'Tính từ (いA / なA)',
    shortLabel: 'Tính từ',
    description: 'Phân biệt tính từ đuôi い và tính từ đuôi な',
    subPos: [
      { id: 'いA', label: 'Tính từ い (いA)' },
      { id: 'なA', label: 'Tính từ な (なA)' },
    ],
  },
  {
    id: 'daily',
    label: 'Danh từ sinh hoạt & Đồ vật',
    shortLabel: 'Sinh hoạt & Đồ vật',
    description: 'Đồ dùng, thức ăn, đồ uống, cơ thể, nghề nghiệp & đời sống',
  },
  {
    id: 'time_numbers',
    label: 'Thời gian, Thứ, Ngày đặc biệt & Số đếm',
    shortLabel: 'Thời gian & Số đếm',
    description: 'Giờ phút, thứ, ngày bất quy tắc 1–24, mùa và bộ đếm',
  },
  {
    id: 'places_transport',
    label: 'Địa điểm, Phương tiện & Vị trí',
    shortLabel: 'Địa điểm & Vị trí',
    description: 'Trường học, cửa hàng, phương tiện di chuyển và từ chỉ vị trí',
  },
  {
    id: 'grammar_words',
    label: 'Từ để hỏi, Chỉ định từ & Trợ từ / Phó từ',
    shortLabel: 'Hỏi / Chỉ định / Phó từ',
    description: 'Hệ こ・そ・あ・ど, nghi vấn từ, phó từ mức độ, liên từ',
  },
  {
    id: 'family',
    label: 'Xưng hô gia đình',
    shortLabel: 'Gia đình',
    description: 'Các cặp Gia đình tôi (内) vs. Gia đình người khác (外)',
  },
  {
    id: 'expressions',
    label: 'Câu giao tiếp thông dụng',
    shortLabel: 'Giao tiếp',
    description: 'Chào hỏi, cảm ơn, xin lỗi, gọi món và phản hồi hội thoại',
  },
];

export const TOTAL_VOCAB = ALL_VOCAB.length;
export const TOTAL_KEY_VOCAB = ALL_VOCAB.filter((v) => v.key).length;
export const TOTAL_GRAMMAR = ALL_GRAMMAR.length;

export const ALL_KANJI: KanjiItem[] = kanjiJson as KanjiItem[];
export const KANJI_STROKES: Record<string, KanjiStrokeTemplate> = {
  ...(kanjiStrokes1Json as unknown as Record<string, KanjiStrokeTemplate>),
  ...(kanjiStrokes2Json as unknown as Record<string, KanjiStrokeTemplate>),
};
export const TOTAL_KANJI = ALL_KANJI.length;
export const DEFAULT_PRACTICED_KANJI_IDS: string[] = ALL_KANJI.filter(
  (k) => k.defaultStatus === 'practiced'
).map((k) => k.id);
export const DEFAULT_NEEDS_PRACTICE_KANJI_IDS: string[] = ALL_KANJI.filter(
  (k) => k.defaultStatus === 'needs_practice'
).map((k) => k.id);

export const ALL_COMPOUNDS: KanjiCompoundItem[] = kanjiCompoundsJson as KanjiCompoundItem[];
export const TOTAL_COMPOUNDS = ALL_COMPOUNDS.length;

export const COMPOUND_CATEGORIES: { id: CompoundCategoryId; label: string; shortLabel: string }[] = [
  { id: 'school', label: 'Trường học & Học tập', shortLabel: 'Trường học' },
  { id: 'time', label: 'Thời gian, Buổi & Thứ/Ngày', shortLabel: 'Thời gian & Thứ' },
  { id: 'work', label: 'Công ty & Công việc', shortLabel: 'Công ty' },
  { id: 'people', label: 'Quốc gia, Con người & Địa danh', shortLabel: 'Quốc gia & Người' },
  { id: 'daily', label: 'Đời sống, Đồ vật & Đếm số', shortLabel: 'Đời sống & Số' },
];

export const SENTENCE_MANIFEST: SentenceManifestData = sentenceManifestJson as SentenceManifestData;

export const ALL_SENTENCES: SentenceItem[] = SENTENCE_MANIFEST.sets.flatMap((setMeta) => {
  const key = `./sentences/${setMeta.file}`;
  const mod = sentenceSetModules[key];
  if (!mod || !Array.isArray(mod.default?.items)) return [];
  return mod.default.items.map((raw) => ({
    ...raw,
    setId: setMeta.id,
    lessons: raw.lesson > 0 ? [raw.lesson] : [1, 11],
    crossLesson: raw.lesson === 0 || (raw.tags || []).includes('mixed_review'),
    ruby: raw.jpWithRuby || raw.jp,
    reading: (raw.hiragana || '').replace(/\s+/g, ''),
  }));
});

export const TOTAL_SENTENCES = ALL_SENTENCES.length;

export const KANJI_BY_CHAR: Map<string, KanjiItem> = new Map(
  ALL_KANJI.map((k) => [k.char, k])
);

export interface TypingKanaDrill {
  id: string;
  sub: 'basic' | 'dakuon' | 'yoon' | 'sokuon' | 'long';
  mode: 'hiragana' | 'katakana';
  target: string;
  romaji: string;
  vi: string;
}

export const TYPING_KANA_DRILLS: TypingKanaDrill[] = typingKanaJson as TypingKanaDrill[];

export const IME_DICTIONARY = buildImeDictionary({
  vocab: ALL_VOCAB,
  compounds: ALL_COMPOUNDS,
  kanji: ALL_KANJI,
  family: FAMILY_PAIRS,
});