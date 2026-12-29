import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import type {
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
  saveProgress,
  touchStudyStreak,
  validateImportedProgress,
} from '../utils/storage';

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
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [selectedVocabLesson, setSelectedVocabLesson] = useState<number>(() => loadProgress().lastLessonId || 1);
  const [selectedGrammarLesson, setSelectedGrammarLesson] = useState<number>(() => loadProgress().lastLessonId || 1);
  const [gamePreset, setGamePreset] = useState<GameLaunchPreset | null>(null);
  const [showQuickRef, setShowQuickRef] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [kanjiModal, setKanjiModal] = useState<KanjiModalRequest | null>(null);

  const openKanjiModal = useCallback((req: KanjiModalRequest) => {
    setKanjiModal(req);
  }, []);

  const closeKanjiModal = useCallback(() => {
    setKanjiModal(null);
  }, []);

  // Persist to localStorage
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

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
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
