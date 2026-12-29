# Daichi 1 — Web App Học Tiếng Nhật Sơ Cấp (Bài 1–11)

Ứng dụng web học tiếng Nhật sơ cấp biên soạn theo giáo trình **日本語初級① 大地 (ver.2018)** — mở link học ngay, không cần tài khoản/backend, hỗ trợ cài PWA trên iOS & Android.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FPatPat5528%2Fdaichi-1-nihongo)

## Tính năng nổi bật
- **714 từ vựng** (đánh dấu **458 từ ★ Trọng tâm**) với thẻ Furigana `<ruby><rt>` bật/tắt toàn trang và phát âm **Web Speech API (`ja-JP`)**.
- **52 mẫu câu ngữ pháp** (Bài 1–11), **13 cặp xưng hô gia đình** (Gia đình tôi vs. Gia đình người khác), và **15 trợ từ cốt lõi**.
- **5 trò chơi luyện tập**: Flashcard 3D lật thẻ, Trắc nghiệm 4 đáp án có hẹn giờ, Ghép thẻ tốc độ (6 cặp), Luyện Trợ từ & Gia đình, Gõ nhanh Hiragana.
- **Lưu tiến độ cá nhân** trong `localStorage` kèm Xuất / Nhập file JSON sao lưu & chuyển thiết bị.
- **Kiến trúc mở rộng**: Dữ liệu tách hoàn toàn trong `src/data/` — xem [UPDATE_GUIDE.md](./UPDATE_GUIDE.md) để thêm Bài 12–22 mà không cần sửa code giao diện.

## Chạy local
```bash
npm install
npm run dev
npm run build
```
