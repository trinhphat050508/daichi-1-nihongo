import React, { useState } from 'react';
import { Check, Copy, Share2, Smartphone, X, BookOpen } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MANIFEST, TOTAL_GRAMMAR, TOTAL_KEY_VOCAB, TOTAL_VOCAB, FAMILY_PAIRS } from '../data/loader';

export const ShareAboutModal: React.FC = () => {
  const { showAboutModal, setShowAboutModal } = useApp();
  const [copied, setCopied] = useState(false);

  if (!showAboutModal) return null;

  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Daichi 1 — Học tiếng Nhật sơ cấp',
          text: `Cùng học ${TOTAL_VOCAB} từ vựng có Furigana & ${TOTAL_GRAMMAR} mẫu ngữ pháp Daichi 1 (${MANIFEST.rangeLabel}) miễn phí, không cần đăng nhập!`,
          url: shareUrl,
        });
      } catch {
        // User cancelled share
      }
    } else {
      handleCopy();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={() => setShowAboutModal(false)}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-teal-700 text-white font-jp font-bold flex items-center justify-center">
              大
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                Giới thiệu &amp; Chia sẻ Daichi 1
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Data {MANIFEST.version} · {MANIFEST.rangeLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAboutModal(false)}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm text-slate-600 dark:text-slate-300">
          <p>
            Web app tự học tiếng Nhật sơ cấp biên soạn theo giáo trình{' '}
            <strong className="font-jp text-slate-900 dark:text-white">{MANIFEST.source}</strong>.
            Mọi người mở link là dùng được ngay, tiến độ học lưu riêng trên trình duyệt của bạn (không cần tài khoản).
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
              <div className="text-lg font-extrabold text-teal-700 dark:text-teal-400">{TOTAL_VOCAB}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Từ vựng</div>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/60">
              <div className="text-lg font-extrabold text-amber-700 dark:text-amber-400">{TOTAL_KEY_VOCAB}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">★ Trọng tâm</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
              <div className="text-lg font-extrabold text-teal-700 dark:text-teal-400">{TOTAL_GRAMMAR}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Mẫu ngữ pháp</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700">
              <div className="text-lg font-extrabold text-teal-700 dark:text-teal-400">{FAMILY_PAIRS.length}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Cặp gia đình</div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-800/60 flex gap-3">
            <Smartphone size={18} className="text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <strong className="text-teal-900 dark:text-teal-200 block mb-0.5">
                Cài ra màn hình chính điện thoại (PWA):
              </strong>
              Trên <strong>iOS Safari</strong> chọn nút Chia sẻ → <em>Thêm vào MH chính</em>. Trên{' '}
              <strong>Android Chrome</strong> chọn menu ⋮ → <em>Cài đặt ứng dụng</em>.
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 flex gap-3">
            <BookOpen size={18} className="text-slate-500 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              Dữ liệu tách rời hoàn toàn trong thư mục <code>src/data/</code>, sẵn sàng mở rộng thêm{' '}
              <strong>Bài 12–22</strong> chỉ bằng cách thêm file JSON và đăng ký trong{' '}
              <code>manifest.json</code>.
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleNativeShare}
              className="flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-teal-700 hover:bg-teal-600 text-white font-semibold text-sm cursor-pointer transition-colors"
            >
              <Share2 size={16} />
              <span>Chia sẻ link học</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm cursor-pointer transition-colors"
            >
              {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
              <span>{copied ? 'Đã sao chép' : 'Chép link'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
