import React, { useState } from 'react';
import {
  Cloud,
  CloudOff,
  CheckCircle2,
  LogIn,
  LogOut,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface CloudSyncWidgetProps {
  /** 'header' = compact button/avatar for top bar; 'panel' = full settings card for ProgressPage */
  variant: 'header' | 'panel';
}

function formatSyncTime(ts: number | null): string {
  if (!ts) return 'Chưa đồng bộ';
  try {
    return new Date(ts).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return 'Vừa xong';
  }
}

function getShortName(displayName: string | null, email: string | null): string {
  if (displayName && displayName.trim()) {
    const parts = displayName.trim().split(/\s+/);
    return parts.length > 2 ? parts.slice(-2).join(' ') : displayName.trim();
  }
  if (email) return email.split('@')[0];
  return 'Tài khoản';
}

export const CloudSyncWidget: React.FC<CloudSyncWidgetProps> = ({ variant }) => {
  const {
    isCloudConfigured,
    cloudUser,
    cloudSyncStatus,
    cloudLastSyncedAt,
    cloudError,
    signInGoogle,
    signOutCloud,
    syncNow,
    setActiveTab,
  } = useApp();

  const [signingIn, setSigningIn] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  const statusMeta = (() => {
    switch (cloudSyncStatus) {
      case 'synced':
        return {
          label: 'Đã đồng bộ',
          dotClass: 'bg-emerald-500',
          badgeClass:
            'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
          icon: CheckCircle2,
        };
      case 'syncing':
        return {
          label: 'Đang đồng bộ...',
          dotClass: 'bg-amber-400 animate-pulse',
          badgeClass:
            'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
          icon: RefreshCw,
        };
      case 'offline':
        return {
          label: 'Ngoại tuyến',
          dotClass: 'bg-slate-400',
          badgeClass:
            'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
          icon: CloudOff,
        };
      case 'error':
        return {
          label: 'Lỗi đồng bộ',
          dotClass: 'bg-rose-500',
          badgeClass:
            'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
          icon: AlertTriangle,
        };
      default:
        return {
          label: isCloudConfigured ? 'Chế độ Khách' : 'Chưa cấu hình mây',
          dotClass: 'bg-slate-400',
          badgeClass:
            'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
          icon: Cloud,
        };
    }
  })();

  // ==================== HEADER COMPACT VARIANT ====================
  if (variant === 'header') {
    if (cloudUser) {
      const shortName = getShortName(cloudUser.displayName, cloudUser.email);
      return (
        <button
          type="button"
          onClick={() => setActiveTab('progress')}
          title={`${shortName} · ${statusMeta.label}${cloudLastSyncedAt ? ` (${formatSyncTime(cloudLastSyncedAt)})` : ''}`}
          aria-label={`Tài khoản ${shortName} — ${statusMeta.label}`}
          className="h-9 pl-1.5 pr-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-teal-400 flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
        >
          <div className="relative shrink-0">
            {cloudUser.photoURL ? (
              <img
                src={cloudUser.photoURL}
                alt={shortName}
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-full object-cover"
              />
            ) : (
              <div className="w-6 h-6 rounded-full bg-teal-700 text-white text-[11px] font-bold flex items-center justify-center">
                {shortName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-800 ${statusMeta.dotClass}`}
            />
          </div>
          <span className="hidden xl:inline text-xs font-bold text-slate-700 dark:text-slate-200 max-w-24 truncate">
            {shortName}
          </span>
        </button>
      );
    }

    if (!isCloudConfigured) {
      return null;
    }

    return (
      <button
        type="button"
        onClick={handleSignIn}
        disabled={signingIn}
        title="Đăng nhập Google để đồng bộ tiến độ giữa điện thoại và máy tính"
        className="h-9 px-2.5 rounded-xl border border-teal-600/35 bg-teal-50 hover:bg-teal-100 text-teal-800 dark:border-teal-500/40 dark:bg-teal-950/60 dark:hover:bg-teal-950 dark:text-teal-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60 shrink-0"
      >
        <LogIn size={14} />
        <span className="hidden sm:inline">{signingIn ? 'Đang mở...' : 'Đồng bộ'}</span>
      </button>
    );
  }

  // ==================== FULL PANEL VARIANT (ProgressPage) ====================
  const StatusIcon = statusMeta.icon;

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cloud size={18} className="text-teal-600 dark:text-teal-400" />
          <h2 className="font-bold text-base text-slate-900 dark:text-white">
            Đồng bộ đám mây (Google Sign-In)
          </h2>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${statusMeta.badgeClass}`}
        >
          <StatusIcon
            size={12}
            className={cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}
          />
          <span>{statusMeta.label}</span>
        </span>
      </div>

      {!isCloudConfigured ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <p className="font-bold text-slate-800 dark:text-slate-100">
            Chưa cấu hình đồng bộ mây
          </p>
          <p className="mt-1">
            Ứng dụng đang chạy bình thường ở <strong>Chế độ Khách</strong> (lưu trực tiếp trong trình duyệt bằng <code>localStorage</code>). Bạn vẫn có thể dùng <strong>Xuất / Nhập JSON</strong> bên dưới để chuyển tiến độ sang thiết bị khác.
          </p>
        </div>
      ) : !cloudUser ? (
        <div className="space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Không bắt buộc đăng nhập — tiến độ vẫn tự lưu trên máy này. Đăng nhập Google giúp{' '}
            <strong>tự động gộp và đồng bộ</strong> từ vựng, Kanji, luyện viết câu, sổ tay &amp; kỷ lục giữa máy tính và điện thoại.
          </p>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-colors disabled:opacity-60"
          >
            <LogIn size={15} />
            <span>
              {signingIn ? 'Đang kết nối Google...' : 'Đăng nhập Google để đồng bộ'}
            </span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Signed-in user row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
            <div className="flex items-center gap-3 min-w-0">
              {cloudUser.photoURL ? (
                <img
                  src={cloudUser.photoURL}
                  alt={getShortName(cloudUser.displayName, cloudUser.email)}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-teal-700 text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                  {getShortName(cloudUser.displayName, cloudUser.email).slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="font-bold text-sm text-slate-900 dark:text-white truncate">
                  {getShortName(cloudUser.displayName, cloudUser.email)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {cloudUser.email || 'Đã kết nối Google'} · Cập nhật: {formatSyncTime(cloudLastSyncedAt)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={syncNow}
                disabled={cloudSyncStatus === 'syncing'}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-55"
              >
                <RefreshCw
                  size={13}
                  className={cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}
                />
                <span>Đồng bộ ngay</span>
              </button>

              {!confirmSignOut && (
                <button
                  type="button"
                  onClick={() => setConfirmSignOut(true)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
                >
                  <LogOut size={13} />
                  <span>Đăng xuất</span>
                </button>
              )}
            </div>
          </div>

          {/* Sign-out choice: keep offline copy vs clear device */}
          {confirmSignOut && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-2 text-xs">
              <p className="font-bold text-amber-950 dark:text-amber-200">
                Khi đăng xuất, bạn muốn giữ lại tiến độ offline trên thiết bị này không?
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setConfirmSignOut(false);
                    await signOutCloud(false);
                  }}
                  className="h-8 px-3 rounded-lg bg-teal-700 hover:bg-teal-600 text-white font-bold cursor-pointer"
                >
                  Giữ lại bản offline trên máy này
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setConfirmSignOut(false);
                    await signOutCloud(true);
                  }}
                  className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                >
                  Xóa khỏi máy này
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmSignOut(false)}
                  className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {cloudError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/80 dark:bg-rose-950/30 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
          {cloudError}
        </div>
      )}
    </section>
  );
};
