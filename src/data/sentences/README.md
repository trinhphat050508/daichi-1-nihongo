# Bộ dữ liệu Câu mẫu Nhật ↔ Việt (`src/data/sentences/`)

Tổng cộng **144 câu mẫu** bám sát **Daichi 1 (Bài 1–11)** và **48 chữ Kanji (`007–054`)**.

## Cách cài vào dự án web (Antigravity)
1. Giải nén file ZIP này và copy thư mục `src/data/sentences/` vào đúng đường dẫn `src/data/sentences/` trong repo dự án.
2. Trong code UI, đọc danh sách bộ câu từ `src/data/sentences/manifest.json`.
3. Mỗi câu đều có sẵn:
   - `jp`, `jpWithRuby` (Furigana `<ruby>`), `hiragana`, `romaji`, `vi`
   - `acceptedJp`, `acceptedVi` (nhiều đáp án hợp lệ)
   - `blocksJp`, `blocksVi` (dùng cho mini-game ghép thẻ câu)
   - `hints` (3 mức: `grammar`, `vocab`, `template`)
   - `breakdown` (tách từng cụm từ + vai trò ngữ pháp + giải thích)
   - `commonMistake` (lỗi hay sai)
   - `kanjiIds` (liên kết trực tiếp về mã Kanji `007–054`)

## Cách mở rộng cho Bài 12+
- Tạo file mới `lesson-12.json` theo đúng schema.
- Thêm 1 entry vào mảng `sets` trong `manifest.json` và tăng `totalSentences`.
