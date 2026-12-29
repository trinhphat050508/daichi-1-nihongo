import type { TypingStats, UserProgress } from '../types';
import {
  DEFAULT_NEEDS_PRACTICE_KANJI_IDS,
  DEFAULT_PRACTICED_KANJI_IDS,
} from '../data/loader';

const STORAGE_KEY = 'daichi1_progress_v1';

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDefaultTypingStats(): TypingStats {
  return {
    bestCpm: 0,
    bestWpm: 0,
    bestAccuracy: 0,
    sprint60BestCount: 0,
    sprint60BestScore: 0,
    totalCharsTyped: 0,
    totalSessions: 0,
    mistakes: [],
  };
}

export const PROGRESS_SCHEMA_VERSION = 2;

export function createDefaultProgress(): UserProgress {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  return {
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    updatedAt: 0,
    masteredVocabIds: [],
    reviewVocabIds: [],
    understoodGrammarIds: [],
    kanjiMasteredIds: [...DEFAULT_PRACTICED_KANJI_IDS],
    kanjiNeedsPracticeIds: [...DEFAULT_NEEDS_PRACTICE_KANJI_IDS],
    compoundMasteredIds: [],
    compoundReviewIds: [],
    sentenceMasteredIds: [],
    sentenceReviewIds: [],
    hintedItemIds: [],
    kanjiPracticeCounts: {},
    typingStats: createDefaultTypingStats(),
    customSentences: [],
    streakDays: 0,
    lastStudyDate: null,
    totalSessions: 0,
    lastLessonId: 1,
    records: {
      quizBestScore: 0,
      quizBestStreak: 0,
      matchingBestSeconds: null,
      drillBestAccuracy: 0,
      typingBestScore: 0,
      typingBestStreak: 0,
      kanjiQuizBestStreak: 0,
      compoundMatchBestScore: 0,
      compoundQuizBestScore: 0,
      compoundTypingBestScore: 0,
    },
    settings: {
      showFurigana: true,
      darkMode: prefersDark,
      speechRate: 0.92,
      showRomaji: true,
    },
  };
}

export function loadProgress(): UserProgress {
  const fallback = createDefaultProgress();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return {
      ...fallback,
      ...parsed,
      schemaVersion: PROGRESS_SCHEMA_VERSION,
      updatedAt: typeof parsed.updatedAt === 'number' && parsed.updatedAt >= 0 ? parsed.updatedAt : 0,
      masteredVocabIds: Array.isArray(parsed.masteredVocabIds) ? parsed.masteredVocabIds : [],
      reviewVocabIds: Array.isArray(parsed.reviewVocabIds) ? parsed.reviewVocabIds : [],
      understoodGrammarIds: Array.isArray(parsed.understoodGrammarIds) ? parsed.understoodGrammarIds : [],
      kanjiMasteredIds: Array.isArray(parsed.kanjiMasteredIds)
        ? parsed.kanjiMasteredIds
        : [...DEFAULT_PRACTICED_KANJI_IDS],
      kanjiNeedsPracticeIds: Array.isArray(parsed.kanjiNeedsPracticeIds)
        ? parsed.kanjiNeedsPracticeIds
        : [...DEFAULT_NEEDS_PRACTICE_KANJI_IDS],
      compoundMasteredIds: Array.isArray(parsed.compoundMasteredIds)
        ? parsed.compoundMasteredIds
        : [],
      compoundReviewIds: Array.isArray(parsed.compoundReviewIds)
        ? parsed.compoundReviewIds
        : [],
      sentenceMasteredIds: Array.isArray(parsed.sentenceMasteredIds)
        ? parsed.sentenceMasteredIds
        : [],
      sentenceReviewIds: Array.isArray(parsed.sentenceReviewIds)
        ? parsed.sentenceReviewIds
        : [],
      kanjiPracticeCounts:
        parsed.kanjiPracticeCounts && typeof parsed.kanjiPracticeCounts === 'object'
          ? parsed.kanjiPracticeCounts
          : {},
      typingStats: {
        ...createDefaultTypingStats(),
        ...(parsed.typingStats || {}),
        mistakes: Array.isArray(parsed.typingStats?.mistakes) ? parsed.typingStats.mistakes : [],
      },
      customSentences: Array.isArray(parsed.customSentences) ? parsed.customSentences : [],
      records: {
        ...fallback.records,
        ...(parsed.records || {}),
      },
      settings: {
        ...fallback.settings,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return fallback;
  }
}

export function saveProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota errors in private browsing
  }
}

export function touchStudyStreak(prev: UserProgress): UserProgress {
  const today = getTodayKey();
  if (prev.lastStudyDate === today) {
    return prev;
  }
  const yesterday = getYesterdayKey();
  const nextStreak = prev.lastStudyDate === yesterday ? prev.streakDays + 1 : 1;
  return {
    ...prev,
    streakDays: nextStreak,
    lastStudyDate: today,
    totalSessions: prev.totalSessions + 1,
  };
}

export function validateImportedProgress(raw: unknown): UserProgress | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const base = createDefaultProgress();

  // Basic sanity checks
  const mastered = Array.isArray(obj.masteredVocabIds)
    ? obj.masteredVocabIds.filter((x): x is string => typeof x === 'string')
    : null;
  const review = Array.isArray(obj.reviewVocabIds)
    ? obj.reviewVocabIds.filter((x): x is string => typeof x === 'string')
    : null;
  if (!mastered || !review) return null;

  const understood = Array.isArray(obj.understoodGrammarIds)
    ? obj.understoodGrammarIds.filter((x): x is string => typeof x === 'string')
    : [];

  return {
    ...base,
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    updatedAt: typeof obj.updatedAt === 'number' && obj.updatedAt >= 0 ? obj.updatedAt : Date.now(),
    masteredVocabIds: Array.from(new Set(mastered)),
    reviewVocabIds: Array.from(new Set(review)),
    understoodGrammarIds: Array.from(new Set(understood)),
    kanjiMasteredIds: Array.isArray(obj.kanjiMasteredIds)
      ? Array.from(new Set(obj.kanjiMasteredIds.filter((x): x is string => typeof x === 'string')))
      : [...DEFAULT_PRACTICED_KANJI_IDS],
    kanjiNeedsPracticeIds: Array.isArray(obj.kanjiNeedsPracticeIds)
      ? Array.from(new Set(obj.kanjiNeedsPracticeIds.filter((x): x is string => typeof x === 'string')))
      : [...DEFAULT_NEEDS_PRACTICE_KANJI_IDS],
    compoundMasteredIds: Array.isArray(obj.compoundMasteredIds)
      ? Array.from(new Set(obj.compoundMasteredIds.filter((x): x is string => typeof x === 'string')))
      : [],
    compoundReviewIds: Array.isArray(obj.compoundReviewIds)
      ? Array.from(new Set(obj.compoundReviewIds.filter((x): x is string => typeof x === 'string')))
      : [],
    sentenceMasteredIds: Array.isArray(obj.sentenceMasteredIds)
      ? Array.from(new Set(obj.sentenceMasteredIds.filter((x): x is string => typeof x === 'string')))
      : [],
    sentenceReviewIds: Array.isArray(obj.sentenceReviewIds)
      ? Array.from(new Set(obj.sentenceReviewIds.filter((x): x is string => typeof x === 'string')))
      : [],
    hintedItemIds: Array.isArray(obj.hintedItemIds)
      ? Array.from(new Set(obj.hintedItemIds.filter((x): x is string => typeof x === 'string')))
      : [],
    kanjiPracticeCounts:
      obj.kanjiPracticeCounts && typeof obj.kanjiPracticeCounts === 'object'
        ? (obj.kanjiPracticeCounts as Record<string, number>)
        : {},
    typingStats:
      typeof obj.typingStats === 'object' && obj.typingStats
        ? {
            ...createDefaultTypingStats(),
            ...(obj.typingStats as Partial<TypingStats>),
            mistakes: Array.isArray((obj.typingStats as Partial<TypingStats>).mistakes)
              ? ((obj.typingStats as Partial<TypingStats>).mistakes || [])
              : [],
          }
        : createDefaultTypingStats(),
    customSentences: Array.isArray(obj.customSentences) ? obj.customSentences : [],
    streakDays: typeof obj.streakDays === 'number' && obj.streakDays >= 0 ? obj.streakDays : 0,
    lastStudyDate: typeof obj.lastStudyDate === 'string' ? obj.lastStudyDate : null,
    totalSessions: typeof obj.totalSessions === 'number' && obj.totalSessions >= 0 ? obj.totalSessions : 0,
    lastLessonId: typeof obj.lastLessonId === 'number' && obj.lastLessonId >= 1 ? obj.lastLessonId : 1,
    records: {
      ...base.records,
      ...(typeof obj.records === 'object' && obj.records ? (obj.records as Partial<UserProgress['records']>) : {}),
    },
    settings: {
      ...base.settings,
      ...(typeof obj.settings === 'object' && obj.settings ? (obj.settings as Partial<UserProgress['settings']>) : {}),
    },
  };
}
