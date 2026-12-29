import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  CloudUser,
  CustomSentenceNote,
  GameRecords,
  TypingMistakeItem,
  TypingStats,
  UserProgress,
} from '../types';
import {
  createDefaultTypingStats,
  PROGRESS_SCHEMA_VERSION,
  validateImportedProgress,
} from '../utils/storage';
import {
  getFirebaseAuth,
  getFirebaseDb,
  getGoogleProvider,
  isFirebaseConfigured,
} from './firebase';

export { isFirebaseConfigured };

const PROGRESS_DOC_COLLECTION = 'progress';
const PROGRESS_DOC_ID = 'main';

function toCloudUser(user: User | null): CloudUser | null {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
  };
}

function getProgressDocRef(uid: string) {
  const db = getFirebaseDb();
  if (!db) return null;
  return doc(db, 'users', uid, PROGRESS_DOC_COLLECTION, PROGRESS_DOC_ID);
}

function unionStrings(a: string[] | undefined, b: string[] | undefined): string[] {
  return Array.from(new Set([...(a || []), ...(b || [])]));
}

function mergeNumberMapMax(
  a: Record<string, number> | undefined,
  b: Record<string, number> | undefined
): Record<string, number> {
  const out: Record<string, number> = { ...(a || {}) };
  for (const [k, v] of Object.entries(b || {})) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[k] = Math.max(out[k] || 0, v);
    }
  }
  return out;
}

function mergeTypingStats(
  a: TypingStats | undefined,
  b: TypingStats | undefined
): TypingStats {
  const base = createDefaultTypingStats();
  const s1 = { ...base, ...(a || {}) };
  const s2 = { ...base, ...(b || {}) };

  const mistakeMap = new Map<string, TypingMistakeItem>();
  for (const m of [...(s1.mistakes || []), ...(s2.mistakes || [])]) {
    if (!m || !m.key) continue;
    const prev = mistakeMap.get(m.key);
    if (!prev) {
      mistakeMap.set(m.key, { ...m });
    } else {
      mistakeMap.set(m.key, {
        ...prev,
        ...m,
        count: Math.max(prev.count, m.count),
        reason: m.reason || prev.reason,
      });
    }
  }

  const mistakes = Array.from(mistakeMap.values())
    .sort((x, y) => y.count - x.count)
    .slice(0, 60);

  return {
    bestCpm: Math.max(s1.bestCpm, s2.bestCpm),
    bestWpm: Math.max(s1.bestWpm, s2.bestWpm),
    bestAccuracy: Math.max(s1.bestAccuracy, s2.bestAccuracy),
    sprint60BestCount: Math.max(s1.sprint60BestCount, s2.sprint60BestCount),
    sprint60BestScore: Math.max(s1.sprint60BestScore, s2.sprint60BestScore),
    totalCharsTyped: Math.max(s1.totalCharsTyped, s2.totalCharsTyped),
    totalSessions: Math.max(s1.totalSessions, s2.totalSessions),
    mistakes,
  };
}

function mergeCustomSentences(
  a: CustomSentenceNote[] | undefined,
  b: CustomSentenceNote[] | undefined
): CustomSentenceNote[] {
  const byKey = new Map<string, CustomSentenceNote>();
  for (const item of [...(a || []), ...(b || [])]) {
    if (!item || !item.jp) continue;
    const dedupeKey = `${item.jp.trim()}||${(item.vi || '').trim()}`;
    const existing = byKey.get(dedupeKey);
    if (!existing || (item.createdAt || '') > (existing.createdAt || '')) {
      byKey.set(dedupeKey, item);
    }
  }
  return Array.from(byKey.values())
    .sort((x, y) => (y.createdAt || '').localeCompare(x.createdAt || ''))
    .slice(0, 100);
}

function mergeRecords(a: GameRecords, b: GameRecords): GameRecords {
  const minTime =
    a.matchingBestSeconds !== null && b.matchingBestSeconds !== null
      ? Math.min(a.matchingBestSeconds, b.matchingBestSeconds)
      : a.matchingBestSeconds ?? b.matchingBestSeconds;

  return {
    quizBestScore: Math.max(a.quizBestScore || 0, b.quizBestScore || 0),
    quizBestStreak: Math.max(a.quizBestStreak || 0, b.quizBestStreak || 0),
    matchingBestSeconds: minTime,
    drillBestAccuracy: Math.max(a.drillBestAccuracy || 0, b.drillBestAccuracy || 0),
    typingBestScore: Math.max(a.typingBestScore || 0, b.typingBestScore || 0),
    typingBestStreak: Math.max(a.typingBestStreak || 0, b.typingBestStreak || 0),
    kanjiQuizBestStreak: Math.max(a.kanjiQuizBestStreak || 0, b.kanjiQuizBestStreak || 0),
    compoundMatchBestScore: Math.max(
      a.compoundMatchBestScore || 0,
      b.compoundMatchBestScore || 0
    ),
    compoundQuizBestScore: Math.max(
      a.compoundQuizBestScore || 0,
      b.compoundQuizBestScore || 0
    ),
    compoundTypingBestScore: Math.max(
      a.compoundTypingBestScore || 0,
      b.compoundTypingBestScore || 0
    ),
  };
}

/**
 * Smart-merges local and remote UserProgress without losing study progress:
 * - Unions mastered lists, grammar understood, hinted items, custom sentences (deduped)
 * - Takes max of practice counts, game high scores, typing stats, streak, sessions
 * - Picks settings & lastLessonId from whichever side has the newer `updatedAt`
 */
export function mergeProgress(
  local: UserProgress,
  remote: UserProgress | null
): UserProgress {
  if (!remote) {
    return {
      ...local,
      schemaVersion: PROGRESS_SCHEMA_VERSION,
      updatedAt: Math.max(local.updatedAt || 0, Date.now()),
    };
  }

  const localTs = local.updatedAt || 0;
  const remoteTs = remote.updatedAt || 0;
  const newer = remoteTs > localTs ? remote : local;

  const masteredVocabIds = unionStrings(local.masteredVocabIds, remote.masteredVocabIds);
  const masteredVocabSet = new Set(masteredVocabIds);
  const reviewVocabIds = unionStrings(local.reviewVocabIds, remote.reviewVocabIds).filter(
    (id) => !masteredVocabSet.has(id)
  );

  const kanjiMasteredIds = unionStrings(local.kanjiMasteredIds, remote.kanjiMasteredIds);
  const kanjiMasteredSet = new Set(kanjiMasteredIds);
  const kanjiNeedsPracticeIds = unionStrings(
    local.kanjiNeedsPracticeIds,
    remote.kanjiNeedsPracticeIds
  ).filter((id) => !kanjiMasteredSet.has(id));

  const compoundMasteredIds = unionStrings(
    local.compoundMasteredIds,
    remote.compoundMasteredIds
  );
  const compoundMasteredSet = new Set(compoundMasteredIds);
  const compoundReviewIds = unionStrings(
    local.compoundReviewIds,
    remote.compoundReviewIds
  ).filter((id) => !compoundMasteredSet.has(id));

  const sentenceMasteredIds = unionStrings(
    local.sentenceMasteredIds,
    remote.sentenceMasteredIds
  );
  const sentenceMasteredSet = new Set(sentenceMasteredIds);
  const sentenceReviewIds = unionStrings(
    local.sentenceReviewIds,
    remote.sentenceReviewIds
  ).filter((id) => !sentenceMasteredSet.has(id));

  const lastStudyDate =
    local.lastStudyDate && remote.lastStudyDate
      ? local.lastStudyDate >= remote.lastStudyDate
        ? local.lastStudyDate
        : remote.lastStudyDate
      : local.lastStudyDate || remote.lastStudyDate;

  return {
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    updatedAt: Math.max(localTs, remoteTs, Date.now()),
    masteredVocabIds,
    reviewVocabIds,
    understoodGrammarIds: unionStrings(
      local.understoodGrammarIds,
      remote.understoodGrammarIds
    ),
    kanjiMasteredIds,
    kanjiNeedsPracticeIds,
    compoundMasteredIds,
    compoundReviewIds,
    sentenceMasteredIds,
    sentenceReviewIds,
    hintedItemIds: unionStrings(local.hintedItemIds, remote.hintedItemIds).slice(-500),
    kanjiPracticeCounts: mergeNumberMapMax(
      local.kanjiPracticeCounts,
      remote.kanjiPracticeCounts
    ),
    typingStats: mergeTypingStats(local.typingStats, remote.typingStats),
    customSentences: mergeCustomSentences(local.customSentences, remote.customSentences),
    streakDays: Math.max(local.streakDays || 0, remote.streakDays || 0),
    lastStudyDate,
    totalSessions: Math.max(local.totalSessions || 0, remote.totalSessions || 0),
    lastLessonId: newer.lastLessonId || 1,
    records: mergeRecords(local.records, remote.records),
    settings: {
      ...local.settings,
      ...newer.settings,
    },
  };
}

/** Subscribe to Firebase Auth state changes. Returns a no-op unsubscribe if unconfigured. */
export function subscribeAuthState(
  callback: (user: CloudUser | null) => void
): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (firebaseUser) => {
    callback(toCloudUser(firebaseUser));
  });
}

/** Sign in with Google via popup, falling back to redirect if popup is blocked. */
export async function signInWithGoogle(): Promise<{
  ok: boolean;
  user?: CloudUser | null;
  error?: string;
}> {
  const auth = getFirebaseAuth();
  const provider = getGoogleProvider();
  if (!auth || !provider) {
    return { ok: false, error: 'Chưa cấu hình đồng bộ mây (thiếu biến môi trường VITE_FIREBASE_*).' };
  }
  try {
    const result = await signInWithPopup(auth, provider);
    return { ok: true, user: toCloudUser(result.user) };
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      try {
        await signInWithRedirect(auth, provider);
        return { ok: true, user: null };
      } catch {
        return { ok: false, error: 'Không thể mở trang đăng nhập Google. Vui lòng thử lại.' };
      }
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return { ok: false, error: 'Bạn đã đóng cửa sổ đăng nhập Google.' };
    }
    if (code === 'auth/unauthorized-domain') {
      return {
        ok: false,
        error: 'Tên miền này chưa được thêm vào Authorized Domains trong Firebase Console.',
      };
    }
    return { ok: false, error: 'Đăng nhập Google thất bại. Vui lòng kiểm tra kết nối mạng.' };
  }
}

export async function signOutFromCloud(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

/** Fetch user's progress document from `users/{uid}/progress/main`. */
export async function fetchRemoteProgress(uid: string): Promise<UserProgress | null> {
  const ref = getProgressDocRef(uid);
  if (!ref) return null;
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return validateImportedProgress(snap.data());
}

/** Persist user's progress document to `users/{uid}/progress/main`. */
export async function saveRemoteProgress(
  uid: string,
  progress: UserProgress
): Promise<number> {
  const ref = getProgressDocRef(uid);
  if (!ref) throw new Error('Firestore chưa được cấu hình');
  const timestamp = progress.updatedAt && progress.updatedAt > 0 ? progress.updatedAt : Date.now();
  const payload: UserProgress = {
    ...progress,
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    updatedAt: timestamp,
  };
  await setDoc(ref, payload, { merge: true });
  return timestamp;
}

/** Subscribe to real-time remote updates from other devices via `onSnapshot`. */
export function subscribeRemoteProgress(
  uid: string,
  onRemoteData: (remote: UserProgress) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const ref = getProgressDocRef(uid);
  if (!ref) return () => {};
  return onSnapshot(
    ref,
    (snap) => {
      // Ignore pending local writes so we don't loop on our own optimistic updates
      if (!snap.exists() || snap.metadata.hasPendingWrites) return;
      const validated = validateImportedProgress(snap.data());
      if (validated) {
        onRemoteData(validated);
      }
    },
    (error) => {
      onError?.(error);
    }
  );
}
