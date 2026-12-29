import React from 'react';
import {
  BookOpen,
  Gamepad2,
  GraduationCap,
  Home,
  Keyboard,
  Languages,
  Moon,
  Share2,
  Sun,
  TrendingUp,
  Library,
  PenTool,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MANIFEST } from '../data/loader';
import { CloudSyncWidget } from './CloudSyncWidget';
import type { TabId } from '../types';

const NAV_ITEMS: { id: TabId; label: string; mobileLabel: string; icon: LucideIcon }[] = [
  { id: 'home', label: 'Trang chủ', mobileLabel: 'Chính', icon: Home },
  { id: 'vocab', label: 'Từ vựng', mobileLabel: 'Từ vựng', icon: BookOpen },
  { id: 'grammar', label: 'Ngữ pháp', mobileLabel: 'Ngữ pháp', icon: GraduationCap },
  { id: 'sentences', label: 'Viết câu', mobileLabel: 'Viết câu', icon: Languages },
  { id: 'kanji', label: 'Kanji', mobileLabel: 'Kanji', icon: PenTool },
  { id: 'typing', label: 'Đánh máy', mobileLabel: 'Gõ', icon: Keyboard },
  { id: 'games', label: 'Trò chơi', mobileLabel: 'Chơi', icon: Gamepad2 },
  { id: 'progress', label: 'Tiến độ', mobileLabel: 'Tiến độ', icon: TrendingUp },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    progress,
    activeTab,
    setActiveTab,
    toggleFurigana,
    toggleDarkMode,
    setShowQuickRef,
    setShowAboutModal,
  } = useApp();

  const reviewCount = progress.reviewVocabIds.length;

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto max-w-6xl px-3 sm:px-6 h-15 flex items-center justify-between gap-2">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 text-left group cursor-pointer shrink-0"
          >
            <div className="h-9 w-9 rounded-xl bg-teal-700 text-white flex items-center justify-center font-jp font-bold text-base shadow-sm group-hover:bg-teal-600 transition-colors">
              大
            </div>
            <div className="leading-tight">
              <div className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5 whitespace-nowrap">
                <span>Daichi 1</span>
                <span className="hidden 2xl:inline-block text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-200/60 dark:border-teal-800">
                  {MANIFEST.rangeLabel}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 hidden 2xl:block">
                Học tiếng Nhật sơ cấp
              </div>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-0.5 min-w-0" aria-label="Điều hướng chính">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`relative flex items-center gap-1 px-2 xl:px-2.5 py-1.5 rounded-xl text-xs xl:text-[13px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  <Icon size={14} className="shrink-0" />
                  <span>{label}</span>
                  {id === 'progress' && reviewCount > 0 && (
                    <span
                      className={`ml-0.5 text-[11px] px-1.5 py-0.2 rounded-full font-bold ${
                        active
                          ? 'bg-amber-300 text-amber-950'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200'
                      }`}
                    >
                      {reviewCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Global Controls: Furigana Toggle + Quick Reference + Dark Mode + Share */}
          <div className="flex items-center gap-1.5 shrink-0">
            {/* Global Furigana Toggle */}
            <button
              type="button"
              onClick={toggleFurigana}
              title={
                progress.settings.showFurigana
                  ? 'Đang BẬT Furigana — Nhấn để tắt luyện nhớ Kanji'
                  : 'Đang TẮT Furigana — Nhấn để bật Hiragana trên đầu chữ Hán'
              }
              aria-pressed={progress.settings.showFurigana}
              className={`flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-bold border whitespace-nowrap transition-all cursor-pointer select-none ${
                progress.settings.showFurigana
                  ? 'border-teal-600/40 bg-teal-50 text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/70 dark:text-teal-200'
                  : 'border-slate-300 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              <span className="font-jp text-xs">ふり</span>
              <span className="hidden 2xl:inline">Furigana</span>
              <span
                className={`inline-block w-2 h-2 rounded-full ${
                  progress.settings.showFurigana ? 'bg-teal-600 dark:bg-teal-400' : 'bg-slate-400'
                }`}
              />
            </button>

            {/* Quick Cheat Sheet Drawer Button */}
            <button
              type="button"
              onClick={() => setShowQuickRef(true)}
              title="Tra cứu nhanh Ngữ pháp, Trợ từ & Gia đình"
              aria-label="Tra cứu nhanh"
              className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              <Library size={15} />
              <span className="hidden 2xl:inline">Tra nhanh</span>
            </button>

            {/* Dark / Light Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              title={progress.settings.darkMode ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
              aria-label="Đổi giao diện Sáng / Tối"
              className="h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer transition-colors"
            >
              {progress.settings.darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            {/* Cloud Sync compact button / avatar */}
            <CloudSyncWidget variant="header" />

            {/* Share / About Button */}
            <button
              type="button"
              onClick={() => setShowAboutModal(true)}
              title="Chia sẻ & Giới thiệu"
              aria-label="Chia sẻ và giới thiệu"
              className="h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 flex items-center justify-center cursor-pointer transition-colors"
            >
              <Share2 size={16} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-3 sm:px-6 pt-5 pb-24 md:pb-10">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 py-6 pb-24 md:pb-6">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <p className="text-center sm:text-left">
            Nguồn giáo trình tham khảo:{' '}
            <span className="font-jp font-semibold text-slate-700 dark:text-slate-200">
              {MANIFEST.source}
            </span>
          </p>
          <div className="flex items-center gap-3">
            <span className="font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              Data {MANIFEST.version} · {MANIFEST.rangeLabel}
            </span>
            <button
              type="button"
              onClick={() => setShowAboutModal(true)}
              className="text-teal-700 dark:text-teal-400 hover:underline font-semibold cursor-pointer"
            >
              Giới thiệu &amp; Chia sẻ
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Navigation */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 pb-safe"
      >
        <div className="flex overflow-x-auto h-15">
          {NAV_ITEMS.map(({ id, mobileLabel, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`relative flex-1 min-w-[56px] shrink-0 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {active && (
                  <span className="absolute top-0 inset-x-2 h-0.5 rounded-full bg-teal-600 dark:bg-teal-400" />
                )}
                <div className="relative">
                  <Icon size={18} />
                  {id === 'progress' && reviewCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center">
                      {reviewCount > 99 ? '99+' : reviewCount}
                    </span>
                  )}
                </div>
                <span className="truncate max-w-full px-1">{mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
