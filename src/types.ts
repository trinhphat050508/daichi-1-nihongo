export type VocabGroupId =
  | 'verbs'
  | 'adjectives'
  | 'daily'
  | 'time_numbers'
  | 'places_transport'
  | 'grammar_words'
  | 'family'
  | 'expressions';

export interface VocabItem {
  id: string;
  lesson: number;
  order: number;
  jp: string;
  ruby: string;
  reading: string;
  vi: string;
  pos: string;
  group: VocabGroupId;
  key: boolean;
  note: string;
}

export interface GrammarExample {
  ruby: string;
  vi: string;
}

export interface GrammarItem {
  id: string;
  lesson: number;
  code: string;
  title: string;
  formula: string;
  explanation: string;
  examples: GrammarExample[];
  note: string;
}

export interface FamilyPair {
  id: string;
  relation: string;
  ownJp: string;
  ownRuby: string;
  ownReading: string;
  otherJp: string;
  otherRuby: string;
  otherReading: string;
  source: string;
  note: string;
  key: boolean;
}

export interface ParticleItem {
  id: string;
  particle: string;
  reading: string;
  lessons: number[];
  key: boolean;
  functions: string[];
  examples: GrammarExample[];
  tip: string;
}

export interface ParticleDrillQuestion {
  id: string;
  lesson: number;
  promptRuby: string;
  vi: string;
  options: string[];
  answer: string;
  explanation: string;
}

export interface FamilyDrillOption {
  ruby: string;
  text: string;
}

export interface FamilyDrillQuestion {
  id: string;
  lesson: number;
  context: string;
  promptRuby: string;
  vi: string;
  options: FamilyDrillOption[];
  answer: string;
  explanation: string;
}

export interface LessonMeta {
  id: number;
  slug: string;
  title: string;
  jpTitle: string;
  subtitle: string;
  level: string;
  vocabCount: number;
  keyVocabCount: number;
  grammarCount: number;
  enabled: boolean;
}

export interface ManifestData {
  version: string;
  rangeLabel: string;
  source: string;
  lessons: LessonMeta[];
}

export type TabId = 'home' | 'vocab' | 'grammar' | 'sentences' | 'kanji' | 'typing' | 'games' | 'progress';

export type GameId = 'flashcard' | 'quiz' | 'matching' | 'drill' | 'typing';

export interface KanjiWord {
  jp: string;
  ruby: string;
  reading: string;
  vi: string;
}

export type KanjiStatus = 'practiced' | 'needs_practice';

export interface KanjiItem {
  id: string;
  char: string;
  strokes: number;
  meaning: string;
  kun: string[];
  on: string[];
  words: KanjiWord[];
  defaultStatus: KanjiStatus;
}

export interface KanjiStrokeTemplate {
  paths: string[];
  numbers: [number, number][];
  polylines: [number, number][][];
}

export type CompoundCategoryId = 'school' | 'time' | 'work' | 'people' | 'daily';

export interface KanjiCompoundComponent {
  char: string;
  id: string | null;
  readingUsed: string;
  note: string;
}

export interface KanjiCompoundItem {
  id: string;
  jp: string;
  ruby: string;
  reading: string;
  romaji: string;
  vi: string;
  category: CompoundCategoryId;
  kanjiIds: string[];
  components: KanjiCompoundComponent[];
  specialReading: boolean;
  specialNote: string;
  trapReadings: string[];
}

export interface GameRecords {
  quizBestScore: number;
  quizBestStreak: number;
  matchingBestSeconds: number | null;
  drillBestAccuracy: number;
  typingBestScore: number;
  typingBestStreak: number;
  kanjiQuizBestStreak?: number;
  compoundMatchBestScore?: number;
  compoundQuizBestScore?: number;
  compoundTypingBestScore?: number;
}

export interface SentenceBreakdownToken {
  token: string;
  reading: string;
  role: string;
  note: string;
}

export interface SentenceHints {
  grammar: string;
  vocab: string;
  template: string;
}

export interface SentenceItem {
  id: string;
  lesson: number;
  setId: string;
  difficulty: 1 | 2 | 3;
  tags: string[];
  grammarPattern: string;
  kanjiIds: string[];
  jp: string;
  jpWithRuby: string;
  hiragana: string;
  romaji: string;
  vi: string;
  acceptedJp: string[];
  acceptedVi: string[];
  blocksJp: string[];
  blocksVi: string[];
  hints: SentenceHints;
  breakdown: SentenceBreakdownToken[];
  commonMistake?: string;
  // Backwards-compatible aliases used in TypingPage
  lessons: number[];
  crossLesson: boolean;
  ruby: string;
  reading: string;
}

export interface SentenceSetMeta {
  id: string;
  lesson: number;
  title: string;
  file: string;
  count: number;
}

export interface SentenceManifestData {
  version: string;
  source: string;
  totalSentences: number;
  sets: SentenceSetMeta[];
}

export interface KanjiModalRequest {
  char: string;
  contextChars?: string[];
  spoilerSafe?: boolean;
}

export interface CustomSentenceNote {
  id: string;
  jp: string;
  vi: string;
  createdAt: string;
}

export interface TypingMistakeItem {
  key: string; // kana/word identifier
  jp: string;
  reading: string;
  vi: string;
  count: number;
  reason?: string;
}

export interface TypingStats {
  bestCpm: number;
  bestWpm: number;
  bestAccuracy: number;
  sprint60BestCount: number;
  sprint60BestScore: number;
  totalCharsTyped: number;
  totalSessions: number;
  mistakes: TypingMistakeItem[];
}

export type CloudSyncStatus =
  | 'unconfigured'
  | 'guest'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export interface CloudUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export interface UserProgress {
  schemaVersion?: number;
  updatedAt?: number;
  masteredVocabIds: string[];
  reviewVocabIds: string[];
  understoodGrammarIds: string[];
  kanjiMasteredIds?: string[];
  kanjiNeedsPracticeIds?: string[];
  compoundMasteredIds?: string[];
  compoundReviewIds?: string[];
  sentenceMasteredIds?: string[];
  sentenceReviewIds?: string[];
  hintedItemIds?: string[];
  kanjiPracticeCounts?: Record<string, number>;
  typingStats?: TypingStats;
  customSentences?: CustomSentenceNote[];
  streakDays: number;
  lastStudyDate: string | null; // YYYY-MM-DD
  totalSessions: number;
  lastLessonId: number;
  records: GameRecords;
  settings: {
    showFurigana: boolean;
    darkMode: boolean;
    speechRate: number;
    showRomaji?: boolean;
  };
}
