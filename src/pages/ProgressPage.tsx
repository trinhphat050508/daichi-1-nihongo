import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  Flame,
  Gamepad2,
  Layers,
  RotateCcw,
  Trash2,
  Trophy,
  Upload,
  Volume2,
  Keyboard,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ALL_VOCAB,
  TOTAL_COMPOUNDS,
  TOTAL_GRAMMAR,
  TOTAL_KANJI,
  TOTAL_KEY_VOCAB,
  TOTAL_SENTENCES,
  TOTAL_VOCAB,
} from '../data/loader';
import { RubyText } from '../components/RubyText';
import { SpeakButton } from '../components/SpeakButton';
import { CloudSyncWidget } from '../components/CloudSyncWidget';

export const ProgressPage: React.FC = () => {
  const {
    progress,
    masteredSet,
    reviewSet,
    kanjiMasteredSet,
    compoundMasteredSet,
    sentenceMasteredSet,
    markMastered,
    markReview,
    setSpeechRate,
    launchGame,
    exportProgressJson,
    importProgressJson,
    resetAllProgress,
  } = useApp();

  const [importStatus, setImportStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reviewWords = useMemo(
    () => ALL_VOCAB.filter((w) => reviewSet.has(w.id)),
    [reviewSet]
  );

  const masteredKeyCount = useMemo(
    () => ALL_VOCAB.filter((w) => w.key && masteredSet.has(w.id)).length,
    [masteredSet]
  );

  const totalKanjiWrites = useMemo(
    () => Object.values(progress.kanjiPracticeCounts || {}).reduce((acc, n) => acc + n, 0),
    [progress.kanjiPracticeCounts]
  );

  const handleDownloadBackup = () => {
    const json = exportProgressJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daichi1-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importProgressJson(String(reader.result || ''));
      setImportStatus(res);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Tiến độ học tập &amp; Ôn từ khó
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Toàn bộ tiến độ lưu tự động trong trình duyệt của bạn. Bạn có thể xuất file JSON để sao lưu hoặc chuyển máy.
        </p>
      </div>

      {/* Overview Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Đã thuộc</div>
          <div className="text-2xl font-extrabold text-teal-700 dark:text-teal-400 mt-1">
            {masteredSet.size}{' '}
            <span className="text-sm font-medium text-slate-400">/ {TOTAL_VOCAB}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            ★ Trọng tâm: {masteredKeyCount}/{TOTAL_KEY_VOCAB}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Cần ôn lại</div>
          <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
            {reviewWords.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Từ hay sai / đánh dấu cờ</div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Ngữ pháp đã hiểu</div>
          <div className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-1">
            {progress.understoodGrammarIds.length}{' '}
            <span className="text-sm font-medium text-slate-400">/ {TOTAL_GRAMMAR}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Mẫu câu Bài 1–11</div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 font-semibold">
            <Flame size={14} className="text-orange-500" />
            <span>Chuỗi ngày học</span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {progress.streakDays} <span className="text-sm font-medium text-slate-400">ngày</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {progress.lastStudyDate ? `Gần nhất: ${progress.lastStudyDate}` : 'Bắt đầu hôm nay'}
          </div>
        </div>
      </div>

      {/* Mini-game High Scores */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Trophy size={18} className="text-amber-500" />
          <h2 className="font-bold text-base text-slate-900 dark:text-white">
            Kỷ lục cá nhân các trò chơi
          </h2>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <div className="text-slate-500 dark:text-slate-400 font-semibold">Luyện viết câu</div>
            <div className="text-lg font-extrabold text-teal-700 dark:text-teal-400 mt-1">
              {sentenceMasteredSet.size}/{TOTAL_SENTENCES} câu
            </div>
            <div className="text-[11px] text-slate-500">
              Đánh máy: {progress.typingStats?.bestCpm || 0} CPM · Sprint: {progress.typingStats?.sprint60BestCount || 0}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <div className="text-slate-500 dark:text-slate-400 font-semibold">Luyện viết Kanji</div>
            <div className="text-lg font-extrabold text-teal-700 dark:text-teal-400 mt-1">
              {kanjiMasteredSet.size}/{TOTAL_KANJI} chữ
            </div>
            <div className="text-[11px] text-slate-500">
              {totalKanjiWrites} lượt viết · Cụm từ: {compoundMasteredSet.size}/{TOTAL_COMPOUNDS}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <div className="text-slate-500 dark:text-slate-400 font-semibold">Trắc nghiệm Quiz</div>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
              {progress.records.quizBestScore} điểm
            </div>
            <div className="text-[11px] text-teal-700 dark:text-teal-400">
              Chuỗi đúng cao nhất: {progress.records.quizBestStreak}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <div className="text-slate-500 dark:text-slate-400 font-semibold">Ghép thẻ 6 cặp</div>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
              {progress.records.matchingBestSeconds !== null
                ? `${progress.records.matchingBestSeconds.toFixed(1)}s`
                : 'Chưa chơi'}
            </div>
            <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
              Thời gian nhanh nhất
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <div className="text-slate-500 dark:text-slate-400 font-semibold">Trợ từ &amp; Gia đình</div>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
              {progress.records.drillBestAccuracy}%
            </div>
            <div className="text-[11px] text-amber-700 dark:text-amber-400">
              Độ chính xác cao nhất
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <div className="text-slate-500 dark:text-slate-400 font-semibold">Gõ Hiragana</div>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-1">
              {progress.records.typingBestScore} điểm
            </div>
            <div className="text-[11px] text-rose-700 dark:text-rose-400">
              Chuỗi đúng: {progress.records.typingBestStreak}
            </div>
          </div>
        </div>
      </section>

      {/* Difficult / Review Words Section */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle size={18} className="text-amber-500" />
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                Danh sách Từ hay sai / Cần ôn lại ({reviewWords.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tự động gom khi bạn bấm "Cần ôn lại" hoặc trả lời sai trong Quiz / Typing
              </p>
            </div>
          </div>

          {reviewWords.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => launchGame({ gameId: 'flashcard', scopeMode: 'review' })}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-amber-950 font-bold text-xs cursor-pointer transition-colors"
              >
                <Layers size={14} />
                <span>Flashcard từ khó</span>
              </button>
              <button
                type="button"
                onClick={() => launchGame({ gameId: 'quiz', scopeMode: 'review' })}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-bold text-xs cursor-pointer transition-colors"
              >
                <Gamepad2 size={14} />
                <span>Quiz từ khó</span>
              </button>
              <button
                type="button"
                onClick={() => launchGame({ gameId: 'typing', scopeMode: 'review' })}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer transition-colors"
              >
                <Keyboard size={14} />
                <span>Gõ từ khó</span>
              </button>
            </div>
          )}
        </div>

        {reviewWords.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Tuyệt vời! Hiện chưa có từ nào nằm trong danh sách cần ôn lại. Khi học Từ vựng hoặc chơi Flashcard/Quiz, các từ bạn đánh dấu cờ hoặc làm sai sẽ tự động hiện ở đây.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {reviewWords.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/15"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <span className="font-mono font-semibold">Bài {w.lesson}</span>
                    <span>·</span>
                    <span className="font-mono">{w.pos}</span>
                  </div>
                  <div className="text-base font-bold text-slate-900 dark:text-white jp-line">
                    <RubyText html={w.ruby} />
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">{w.vi}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <SpeakButton text={w.reading || w.jp} size="sm" />
                  <button
                    type="button"
                    onClick={() => markMastered(w.id, true)}
                    title="Đã thuộc từ này"
                    className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check size={14} />
                    <span>Thuộc</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => markReview(w.id, false)}
                    title="Xóa khỏi danh sách ôn"
                    className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Cloud Sync Panel (Google Sign-In + Firestore) */}
      <CloudSyncWidget variant="panel" />

      {/* Settings & Backup Export/Import */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Audio speed */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Volume2 size={18} className="text-teal-600 dark:text-teal-400" />
            <h2 className="font-bold text-base text-slate-900 dark:text-white">
              Tốc độ đọc phát âm (ja-JP)
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Điều chỉnh tốc độ đọc mẫu Web Speech API phù hợp với trình độ nghe của bạn.
          </p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { rate: 0.75, label: 'Chậm (0.75x)' },
              { rate: 0.92, label: 'Chuẩn (0.9x)' },
              { rate: 1.1, label: 'Nhanh (1.1x)' },
            ].map((opt) => (
              <button
                key={opt.rate}
                type="button"
                onClick={() => setSpeechRate(opt.rate)}
                className={`py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  Math.abs(progress.settings.speechRate - opt.rate) < 0.05
                    ? 'border-teal-600 bg-teal-700 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* Export / Import JSON Backup */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <h2 className="font-bold text-base text-slate-900 dark:text-white">
            Sao lưu &amp; Chuyển thiết bị (JSON)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Xuất toàn bộ tiến độ thành tệp <code>.json</code> để chuyển sang điện thoại hoặc máy tính khác mà không cần tài khoản.
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              <Download size={14} />
              <span>Xuất dữ liệu (JSON)</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
            >
              <Upload size={14} />
              <span>Nhập dữ liệu (JSON)</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileImport}
              className="hidden"
            />
          </div>

          {importStatus && (
            <div
              className={`text-xs px-3 py-2 rounded-xl font-medium ${
                importStatus.ok
                  ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
              }`}
            >
              {importStatus.message}
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Xóa toàn bộ tiến độ để học lại từ đầu</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-rose-600 dark:text-rose-400">
                  Chắc chắn xóa hết?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    resetAllProgress();
                    setConfirmReset(false);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                >
                  Xác nhận xóa
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
