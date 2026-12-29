import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from 'react';
import type {
  CloudSyncStatus,
  CloudUser,
  CustomSentenceNote,
  GameId,
  GameRecords,
  KanjiModalRequest,
  KanjiStatus,
  TabId,
  TypingMistakeItem,
  TypingStats,
  UserProgress,
  VocabGroupId,
} from '../types';
import {
  createDefaultProgress,
  createDefaultTypingStats,
  loadProgress,
  PROGRESS_SCHEMA_VERSION,
  saveProgress,
  touchStudyStreak,
  validateImportedProgress,
} from '../utils/storage';
import {
  fetchRemoteProgress,
  isFirebaseConfigured,
  mergeProgress,
  saveRemoteProgress,
  signInWithGoogle,
  signOutFromCloud,
  subscribeAuthState,
  subscribeRemoteProgress,
} from '../services/cloudSync';

export interface GameLaunchPreset {
  gameId?: GameId;
  scopeMode?: 'lessons' | 'group' | 'key' | 'review';
  lessons?: number[];
  group?: VocabGroupId;
  keyOnly?: boolean;
}

interface AppContextValue {
  progress: UserProgress;
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  selectedVocabLesson: number;
  setSelectedVocabLesson: (lesson: number) => void;
  selectedGrammarLesson: number;
  setSelectedGrammarLesson: (lesson: number) => void;
  gamePreset: GameLaunchPreset | null;
  launchGame: (preset: GameLaunchPreset) => void;
  clearGamePreset: () => void;

  masteredSet: Set<string>;
  reviewSet: Set<string>;
  understoodGrammarSet: Set<string>;
  kanjiMasteredSet: Set<string>;
  compoundMasteredSet: Set<string>;
  compoundReviewSet: Set<string>;
  sentenceMasteredSet: Set<string>;
  sentenceReviewSet: Set<string>;
  hintedSet: Set<string>;

  toggleFurigana: () => void;
  toggleDarkMode: () => void;
  toggleRomaji: () => void;
  setSpeechRate: (rate: number) => void;
  markMastered: (id: string, mastered?: boolean) => void;
  markReview: (id: string, needReview?: boolean) => void;
  toggleGrammarUnderstood: (id: string) => void;
  setKanjiStatus: (id: string, status: KanjiStatus) => void;
  incrementKanjiPractice: (char: string) => void;
  markCompoundMastered: (id: string, mastered?: boolean) => void;
  markCompoundReview: (id: string, needReview?: boolean) => void;
  markSentenceMastered: (id: string, mastered?: boolean) => void;
  markSentenceReview: (id: string, needReview?: boolean) => void;
  recordUsedHint: (id: string, used?: boolean) => void;
  recordTypingSession: (payload: {
    cpm: number;
    wpm: number;
    accuracy: number;
    charsTyped: number;
    sprint60Count?: number;
    sprint60Score?: number;
  }) => void;
  recordTypingMistake: (item: Omit<TypingMistakeItem, 'count'>) => void;
  clearTypingMistake: (key: string) => void;
  addCustomSentence: (jp: string, vi: string) => void;
  deleteCustomSentence: (id: string) => void;
  setLastLessonId: (lessonId: number) => void;
  updateGameRecords: (updater: (prev: GameRecords) => GameRecords) => void;
  recordStudyActivity: () => void;
  exportProgressJson: () => string;
  importProgressJson: (jsonText: string) => { ok: boolean; message: string };
  resetAllProgress: () => void;

  showQuickRef: boolean;
  setShowQuickRef: (open: boolean) => void;
  showAboutModal: boolean;
  setShowAboutModal: (open: boolean) => void;
  kanjiModal: KanjiModalRequest | null;
  openKanjiModal: (req: KanjiModalRequest) => void;
  closeKanjiModal: () => void;

  // Cloud Sync (Firebase Auth + Firestore)
  isCloudConfigured: boolean;
  cloudUser: CloudUser | null;
  cloudSyncStatus: CloudSyncStatus;
  cloudLastSyncedAt: number | null;
  cloudError: string | null;
  signInGoogle: () => Promise<void>;
  signOutCloud: (clearLocal?: boolean) => Promise<void>;
  syncNow: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [progress, setProgressRaw] = useState<UserProgress>(() => loadProgress());
  const progressRef = useRef<UserProgress>(progress);
  progressRef.current = progress;

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [selectedVocabLesson, setSelectedVocabLesson] = useState<number>(() => loadProgress().lastLessonId || 1);
  const [selectedGrammarLesson, setSelectedGrammarLesson] = useState<number>(() => loadProgress().lastLessonId || 1);
  const [gamePreset, setGamePreset] = useState<GameLaunchPreset | null>(null);
  const [showQuickRef, setShowQuickRef] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [kanjiModal, setKanjiModal] = useState<KanjiModalRequest | null>(null);

  // Cloud sync state
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>(() =>
    isFirebaseConfigured ? 'guest' : 'unconfigured'
  );
  const [cloudLastSyncedAt, setCloudLastSyncedAt] = useState<number | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const skipNextCloudPushRef = useRef<boolean>(true);
  const initialSyncDoneUidRef = useRef<string | null>(null);
  const debounceTimerRef = useRef<number | null>(null);

  // Wrapper for all local progress mutations: stamps updatedAt & schemaVersion automatically
  const setProgress = useCallback(
    (updater: UserProgress | ((prev: UserProgress) => UserProgress)) => {
      skipNextCloudPushRef.current = false;
      setProgressRaw((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        if (next === prev) return prev;
        return {
          ...next,
          schemaVersion: PROGRESS_SCHEMA_VERSION,
          updatedAt: Date.now(),
        };
      });
    },
    []
  );

  const openKanjiModal = useCallback((req: KanjiModalRequest) => {
    setKanjiModal(req);
  }, []);

  const closeKanjiModal = useCallback(() => {
    setKanjiModal(null);
  }, []);

  // Persist to localStorage immediately (offline-first)
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setCloudSyncStatus('unconfigured');
      return;
    }
    const unsub = subscribeAuthState((user) => {
      setCloudUser(user);
      if (!user) {
        initialSyncDoneUidRef.current = null;
        setCloudSyncStatus('guest');
        setCloudLastSyncedAt(null);
      }
    });
    return () => unsub();
  }, []);

  // Track browser online/offline state when signed in
  useEffect(() => {
    if (!cloudUser) return;
    const handleOffline = () => setCloudSyncStatus('offline');
    const handleOnline = () => {
      setCloudSyncStatus('syncing');
      saveRemoteProgress(cloudUser.uid, progressRef.current)
        .then((ts) => {
          setCloudLastSyncedAt(ts);
          setCloudSyncStatus('synced');
          setCloudError(null);
        })
        .catch(() => setCloudSyncStatus('offline'));
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [cloudUser]);

  // Initial smart-merge on sign-in + real-time onSnapshot listener for multi-device sync
  useEffect(() => {
    if (!cloudUser || !isFirebaseConfigured) return;

    let cancelled = false;
    let unsubSnapshot: (() => void) | null = null;

    const runInitialSync = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setCloudSyncStatus('offline');
        return;
      }
      setCloudSyncStatus('syncing');
      setCloudError(null);
      try {
        const remote = await fetchRemoteProgress(cloudUser.uid);
        if (cancelled) return;

        const merged = mergeProgress(progressRef.current, remote);
        skipNextCloudPushRef.current = true;
        setProgressRaw(merged);
        saveProgress(merged);

        const ts = await saveRemoteProgress(cloudUser.uid, merged);
        if (cancelled) return;

        initialSyncDoneUidRef.current = cloudUser.uid;
        setCloudLastSyncedAt(ts);
        setCloudSyncStatus('synced');

        // Start listening to remote changes from other devices
        unsubSnapshot = subscribeRemoteProgress(
          cloudUser.uid,
          (incomingRemote) => {
            const incomingTs = incomingRemote.updatedAt || 0;
            const currentTs = progressRef.current.updatedAt || 0;
            if (incomingTs <= currentTs) return;
            const reMerged = mergeProgress(progressRef.current, incomingRemote);
            reMerged.updatedAt = incomingTs;
            skipNextCloudPushRef.current = true;
            setProgressRaw(reMerged);
            saveProgress(reMerged);
            setCloudLastSyncedAt(incomingTs);
            setCloudSyncStatus('synced');
          },
          () => {
            setCloudSyncStatus(
              typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error'
            );
          }
        );
      } catch {
        if (!cancelled) {
          setCloudSyncStatus(
            typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error'
          );
          setCloudError('Chưa đồng bộ được với đám mây. Dữ liệu vẫn an toàn trên máy.');
        }
      }
    };

    runInitialSync();

    return () => {
      cancelled = true;
      if (unsubSnapshot) unsubSnapshot();
    };
  }, [cloudUser]);

  // Debounced (2s) cloud push whenever local progress changes while signed in
  useEffect(() => {
    if (!cloudUser || !isFirebaseConfigured) return;
    if (initialSyncDoneUidRef.current !== cloudUser.uid) return;
    if (skipNextCloudPushRef.current) {
      skipNextCloudPushRef.current = false;
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setCloudSyncStatus('offline');
      return;
    }

    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }

    setCloudSyncStatus('syncing');
    debounceTimerRef.current = window.setTimeout(async () => {
      try {
        const ts = await saveRemoteProgress(cloudUser.uid, progressRef.current);
        setCloudLastSyncedAt(ts);
        setCloudSyncStatus('synced');
        setCloudError(null);
      } catch {
        setCloudSyncStatus(
          typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error'
        );
      }
    }, 2000);

    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [progress, cloudUser]);

  const signInGoogle = useCallback(async () => {
    setCloudError(null);
    const res = await signInWithGoogle();
    if (!res.ok && res.error) {
      setCloudError(res.error);
    }
  }, []);

  const signOutCloud = useCallback(async (clearLocal = false) => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }
    await signOutFromCloud();
    setCloudUser(null);
    initialSyncDoneUidRef.current = null;
    setCloudLastSyncedAt(null);
    setCloudError(null);
    setCloudSyncStatus(isFirebaseConfigured ? 'guest' : 'unconfigured');
    if (clearLocal) {
      const fresh = createDefaultProgress();
      skipNextCloudPushRef.current = true;
      setProgressRaw((prev) => ({ ...fresh, settings: prev.settings }));
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (!cloudUser || !isFirebaseConfigured) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setCloudSyncStatus('offline');
      setCloudError('Đang ngoại tuyến — sẽ tự đồng bộ khi có mạng.');
      return;
    }
    setCloudSyncStatus('syncing');
    setCloudError(null);
    try {
      const remote = await fetchRemoteProgress(cloudUser.uid);
      const merged = mergeProgress(progressRef.current, remote);
      skipNextCloudPushRef.current = true;
      setProgressRaw(merged);
      saveProgress(merged);
      const ts = await saveRemoteProgress(cloudUser.uid, merged);
      setCloudLastSyncedAt(ts);
      setCloudSyncStatus('synced');
    } catch {
      setCloudSyncStatus('error');
      setCloudError('Đồng bộ ngay thất bại. Vui lòng thử lại sau.');
    }
  }, [cloudUser]);

  // Sync dark mode & global furigana classes on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (progress.settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (progress.settings.showFurigana) {
      root.classList.remove('hide-furigana');
    } else {
      root.classList.add('hide-furigana');
    }
  }, [progress.settings.darkMode, progress.settings.showFurigana]);

  const masteredSet = useMemo(() => new Set(progress.masteredVocabIds), [progress.masteredVocabIds]);
  const reviewSet = useMemo(() => new Set(progress.reviewVocabIds), [progress.reviewVocabIds]);
  const understoodGrammarSet = useMemo(
    () => new Set(progress.understoodGrammarIds),
    [progress.understoodGrammarIds]
  );
  const kanjiMasteredSet = useMemo(
    () => new Set(progress.kanjiMasteredIds || []),
    [progress.kanjiMasteredIds]
  );
  const compoundMasteredSet = useMemo(
    () => new Set(progress.compoundMasteredIds || []),
    [progress.compoundMasteredIds]
  );
  const compoundReviewSet = useMemo(
    () => new Set(progress.compoundReviewIds || []),
    [progress.compoundReviewIds]
  );
  const sentenceMasteredSet = useMemo(
    () => new Set(progress.sentenceMasteredIds || []),
    [progress.sentenceMasteredIds]
  );
  const sentenceReviewSet = useMemo(
    () => new Set(progress.sentenceReviewIds || []),
    [progress.sentenceReviewIds]
  );
  const hintedSet = useMemo(
    () => new Set(progress.hintedItemIds || []),
    [progress.hintedItemIds]
  );

  const toggleFurigana = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, showFurigana: !prev.settings.showFurigana },
    }));
  }, []);

  const toggleDarkMode = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, darkMode: !prev.settings.darkMode },
    }));
  }, []);

  const toggleRomaji = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, showRomaji: !(prev.settings.showRomaji ?? true) },
    }));
  }, []);

  const setSpeechRate = useCallback((rate: number) => {
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, speechRate: rate },
    }));
  }, []);

  const markMastered = useCallback((id: string, mastered?: boolean) => {
    setProgress((prev) => {
      const nextBase = touchStudyStreak(prev);
      const isCurrently = nextBase.masteredVocabIds.includes(id);
      const target = mastered !== undefined ? mastered : !isCurrently;
      const masteredVocabIds = target
        ? Array.from(new Set([...nextBase.masteredVocabIds, id]))
        : nextBase.masteredVocabIds.filter((x) => x !== id);
      // If mastered, remove from review list
      const reviewVocabIds = target
        ? nextBase.reviewVocabIds.filter((x) => x !== id)
        : nextBase.reviewVocabIds;
      return { ...nextBase, masteredVocabIds, reviewVocabIds };
    });
  }, []);

  const markReview = useCallback((id: string, needReview?: boolean) => {
    setProgress((prev) => {
      const nextBase = touchStudyStreak(prev);
      const isCurrently = nextBase.reviewVocabIds.includes(id);
      const target = needReview !== undefined ? needReview : !isCurrently;
      const reviewVocabIds = target
        ? Array.from(new Set([...nextBase.reviewVocabIds, id]))
        : nextBase.reviewVocabIds.filter((x) => x !== id);
      const masteredVocabIds = target
        ? nextBase.masteredVocabIds.filter((x) => x !== id)
        : nextBase.masteredVocabIds;
      return { ...nextBase, masteredVocabIds, reviewVocabIds };
    });
  }, []);

  const toggleGrammarUnderstood = useCallback((id: string) => {
    setProgress((prev) => {
      const nextBase = touchStudyStreak(prev);
      const exists = nextBase.understoodGrammarIds.includes(id);
      const understoodGrammarIds = exists
        ? nextBase.understoodGrammarIds.filter((x) => x !== id)
        : [...nextBase.understoodGrammarIds, id];
      return { ...nextBase, understoodGrammarIds };
    });
  }, []);

  const setKanjiStatus = useCallback((id: string, status: KanjiStatus) => {
    setProgress((prev) => {
      const nextBase = touchStudyStreak(prev);
      const curMastered = nextBase.kanjiMasteredIds || [];
      const curNeeds = nextBase.kanjiNeedsPracticeIds || [];
      const kanjiMasteredIds =
        status === 'practiced'
          ? Array.from(new Set([...curMastered, id]))
          : curMastered.filter((x) => x !== id);
      const kanjiNeedsPracticeIds =
        status === 'needs_practice'
          ? Array.from(new Set([...curNeeds, id]))
          : curNeeds.filter((x) => x !== id);
      return { ...nextBase, kanjiMasteredIds, kanjiNeedsPracticeIds };
    });
  }, []);

  const incrementKanjiPractice = useCallback((char: string) => {
    if (!char) return;
    setProgress((prev) => {
      const nextBase = touchStudyStreak(prev);
      const counts = { ...(nextBase.kanjiPracticeCounts || {}) };
      counts[char] = (counts[char] || 0) + 1;
      return { ...nextBase, kanjiPracticeCounts: counts };
    });
  }, []);

  const markSentenceMastered = useCallback((id: string, mastered?: boolean) => {
    setProgress((prev) => {
      const nextBase = touchStudyStreak(prev);
      const curM = nextBase.sentenceMasteredIds || [];
      const curR = nextBase.sentenceReviewIds || [];
      const isCur = curM.includes(id);
      const target = mastered !== undefined ? mastered : !isCur;
      const sentenceMasteredIds = target
        ? Array.from(new Set([...curM, id]))
        : curM.filter((x) => x !== id);
      const sentenceReviewIds = target ? curR.filter((x) => x !== id) : curR;
      return { ...nextBase, sentenceMasteredIds, sentenceReviewIds };
    });
  }, []);

  const markSentenceReview = useCallback((id: string, needReview?: boolean) => {
    setProgress((prev) => {
      const nextBase = touchStudyStreak(prev);
      const curM = nextBase.sentenceMasteredIds || [];
      const curR = nextBase.sentenceReviewIds || [];
      const isCur = curR.includes(id);
      const target = needReview !== undefined ? needReview : !isCur;
      const sentenceReviewIds = target
        ? Array.from(new Set([...curR, id]))
        : curR.filter((x) => x !== id);
      const sentenceMasteredIds = target ? curM.filter((x) => x !== id) : curM;
      return { ...nextBase, sentenceMasteredIds, sentenceReviewIds };
    });
  }, []);

  const markCompoundMastered = useCallback((id: string, mastered?: boolean) => {
    setProgress((prev) => {
      const nextBase = touchStudyStreak(prev);
      const curM = nextBase.compoundMasteredIds || [];
      const curR = nextBase.compoundReviewIds || [];
      const isCur = curM.includes(id);
      const target = mastered !== undefined ? mastered : !isCur;
      const compoundMasteredIds = target
        ? Array.from(new Set([...curM, id]))
        : curM.filter((x) => x !== id);
      const compoundReviewIds = target ? curR.filter((x) => x !== id) : curR;
      return { ...nextBase, compoundMasteredIds, compoundReviewIds };
    });
  }, []);

  const markCompoundReview = useCallback((id: string, needReview?: boolean) => {
    setProgress((prev) => {
      const nextBase = touchStudyStreak(prev);
      const curM = nextBase.compoundMasteredIds || [];
      const curR = nextBase.compoundReviewIds || [];
      const isCur = curR.includes(id);
      const target = needReview !== undefined ? needReview : !isCur;
      const compoundReviewIds = target
        ? Array.from(new Set([...curR, id]))
        : curR.filter((x) => x !== id);
      const compoundMasteredIds = target ? curM.filter((x) => x !== id) : curM;
      return { ...nextBase, compoundMasteredIds, compoundReviewIds };
    });
  }, []);

  const recordUsedHint = useCallback((id: string, used = true) => {
    if (!id) return;
    setProgress((prev) => {
      const cur = prev.hintedItemIds || [];
      if (used && cur.includes(id)) return prev;
      if (!used && !cur.includes(id)) return prev;
      const hintedItemIds = used
        ? Array.from(new Set([...cur, id])).slice(-500)
        : cur.filter((x) => x !== id);
      return { ...prev, hintedItemIds };
    });
  }, []);

  const recordTypingSession = useCallback(
    (payload: {
      cpm: number;
      wpm: number;
      accuracy: number;
      charsTyped: number;
      sprint60Count?: number;
      sprint60Score?: number;
    }) => {
      setProgress((prev) => {
        const nextBase = touchStudyStreak(prev);
        const cur: TypingStats = nextBase.typingStats || createDefaultTypingStats();
        return {
          ...nextBase,
          typingStats: {
            ...cur,
            bestCpm: Math.max(cur.bestCpm, payload.cpm),
            bestWpm: Math.max(cur.bestWpm, payload.wpm),
            bestAccuracy: Math.max(cur.bestAccuracy, payload.accuracy),
            sprint60BestCount: Math.max(cur.sprint60BestCount, payload.sprint60Count || 0),
            sprint60BestScore: Math.max(cur.sprint60BestScore, payload.sprint60Score || 0),
            totalCharsTyped: cur.totalCharsTyped + payload.charsTyped,
            totalSessions: cur.totalSessions + 1,
          },
        };
      });
    },
    []
  );

  const recordTypingMistake = useCallback((item: Omit<TypingMistakeItem, 'count'>) => {
    setProgress((prev) => {
      const cur: TypingStats = prev.typingStats || createDefaultTypingStats();
      const existing = cur.mistakes.find((m) => m.key === item.key);
      const nextMistakes = existing
        ? cur.mistakes.map((m) =>
            m.key === item.key ? { ...m, count: m.count + 1, reason: item.reason || m.reason } : m
          )
        : [{ ...item, count: 1 }, ...cur.mistakes].slice(0, 60);
      nextMistakes.sort((a, b) => b.count - a.count);
      return {
        ...prev,
        typingStats: { ...cur, mistakes: nextMistakes },
      };
    });
  }, []);

  const clearTypingMistake = useCallback((key: string) => {
    setProgress((prev) => {
      const cur: TypingStats = prev.typingStats || createDefaultTypingStats();
      return {
        ...prev,
        typingStats: {
          ...cur,
          mistakes: cur.mistakes.filter((m) => m.key !== key),
        },
      };
    });
  }, []);

  const addCustomSentence = useCallback((jp: string, vi: string) => {
    const cleanJp = jp.trim();
    if (!cleanJp) return;
    setProgress((prev) => {
      const nextBase = touchStudyStreak(prev);
      const note: CustomSentenceNote = {
        id: `cs-${Date.now()}`,
        jp: cleanJp,
        vi: vi.trim(),
        createdAt: new Date().toISOString().slice(0, 10),
      };
      return {
        ...nextBase,
        customSentences: [note, ...(nextBase.customSentences || [])].slice(0, 100),
      };
    });
  }, []);

  const deleteCustomSentence = useCallback((id: string) => {
    setProgress((prev) => ({
      ...prev,
      customSentences: (prev.customSentences || []).filter((x) => x.id !== id),
    }));
  }, []);

  const setLastLessonId = useCallback((lessonId: number) => {
    setProgress((prev) => (prev.lastLessonId === lessonId ? prev : { ...prev, lastLessonId: lessonId }));
  }, []);

  const updateGameRecords = useCallback((updater: (prev: GameRecords) => GameRecords) => {
    setProgress((prev) => {
      const nextBase = touchStudyStreak(prev);
      return { ...nextBase, records: updater(nextBase.records) };
    });
  }, []);

  const recordStudyActivity = useCallback(() => {
    setProgress((prev) => touchStudyStreak(prev));
  }, []);

  const launchGame = useCallback((preset: GameLaunchPreset) => {
    setGamePreset(preset);
    setActiveTab('games');
  }, []);

  const clearGamePreset = useCallback(() => {
    setGamePreset(null);
  }, []);

  const exportProgressJson = useCallback(() => {
    return JSON.stringify(
      {
        app: 'daichi-1-nihongo',
        exportedAt: new Date().toISOString(),
        data: progress,
      },
      null,
      2
    );
  }, [progress]);

  const importProgressJson = useCallback((jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText);
      const payload = parsed && typeof parsed === 'object' && 'data' in parsed ? parsed.data : parsed;
      const validated = validateImportedProgress(payload);
      if (!validated) {
        return { ok: false, message: 'Tệp JSON không đúng định dạng tiến độ của Daichi 1.' };
      }
      setProgress(validated);
      return {
        ok: true,
        message: `Đã khôi phục ${validated.masteredVocabIds.length} từ đã thuộc và ${validated.reviewVocabIds.length} từ cần ôn.`,
      };
    } catch {
      return { ok: false, message: 'Không thể đọc tệp JSON. Vui lòng kiểm tra lại file sao lưu.' };
    }
  }, []);

  const resetAllProgress = useCallback(() => {
    const fresh = createDefaultProgress();
    setProgress((prev) => ({
      ...fresh,
      settings: prev.settings,
    }));
  }, []);

  const value: AppContextValue = {
    progress,
    activeTab,
    setActiveTab,
    selectedVocabLesson,
    setSelectedVocabLesson,
    selectedGrammarLesson,
    setSelectedGrammarLesson,
    gamePreset,
    launchGame,
    clearGamePreset,
    masteredSet,
    reviewSet,
    understoodGrammarSet,
    kanjiMasteredSet,
    compoundMasteredSet,
    compoundReviewSet,
    sentenceMasteredSet,
    sentenceReviewSet,
    hintedSet,
    toggleFurigana,
    toggleDarkMode,
    toggleRomaji,
    setSpeechRate,
    markMastered,
    markReview,
    toggleGrammarUnderstood,
    setKanjiStatus,
    incrementKanjiPractice,
    markCompoundMastered,
    markCompoundReview,
    markSentenceMastered,
    markSentenceReview,
    recordUsedHint,
    recordTypingSession,
    recordTypingMistake,
    clearTypingMistake,
    addCustomSentence,
    deleteCustomSentence,
    setLastLessonId,
    updateGameRecords,
    recordStudyActivity,
    exportProgressJson,
    importProgressJson,
    resetAllProgress,
    showQuickRef,
    setShowQuickRef,
    showAboutModal,
    setShowAboutModal,
    kanjiModal,
    openKanjiModal,
    closeKanjiModal,
    isCloudConfigured: isFirebaseConfigured,
    cloudUser,
    cloudSyncStatus,
    cloudLastSyncedAt,
    cloudError,
    signInGoogle,
    signOutCloud,
    syncNow,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
