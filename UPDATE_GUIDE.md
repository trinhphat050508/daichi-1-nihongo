# Hướng dẫn Cập nhật Dữ liệu & Mở rộng Bài học (Bài 12–22)

Ứng dụng **Daichi 1** được thiết kế với **kiến trúc dữ liệu tách rời hoàn toàn khỏi code giao diện**. Sau này khi muốn thêm **Bài 12 đến Bài 22**, bổ sung từ vựng, hoặc sửa lỗi chính tả, bạn **không cần sửa bất kỳ file React/UI nào**.

---

## 1. Cấu trúc thư mục dữ liệu (`src/data/`)

```text
src/data/
├── manifest.json          ← Danh sách bài học đang mở (web tự đọc để render menu & thống kê)
├── family.json            ← 13 cặp xưng hô gia đình (Gia đình tôi vs. Gia đình người khác)
├── particles.json         ← 15 trợ từ cốt lõi (は, が, を, で, に, へ, と, や, から, まで, より, の, も, ね, よ)
├── drills.json            ← Câu hỏi luyện điền trợ từ & tình huống gia đình
├── vocab/
│   ├── lesson-01.json     ← Từ vựng Bài 1
│   ├── ...
│   └── lesson-11.json     ← Từ vựng Bài 11
└── grammar/
    ├── lesson-01.json     ← Ngữ pháp Bài 1
    ├── ...
    └── lesson-11.json     ← Ngữ pháp Bài 11
```

---

## 2. Cách thêm một bài học mới (ví dụ: Bài 12)

### Bước 1: Tạo file từ vựng `src/data/vocab/lesson-12.json`
Mỗi từ vựng tuân theo schema chuẩn:

```json
[
  {
    "id": "l12-01",
    "lesson": 12,
    "order": 1,
    "jp": "行きます",
    "ruby": "<ruby>行<rt>い</rt></ruby>きます",
    "reading": "いきます",
    "vi": "đi",
    "pos": "V-Ⅰ",
    "group": "verbs",
    "key": true,
    "note": ""
  }
]
```

**Giá trị hợp lệ của `group`** (8 nhóm chủ đề):
- `verbs` — Động từ (`pos`: `"V-Ⅰ"`, `"V-Ⅱ"`, `"V-Ⅲ"`)
- `adjectives` — Tính từ (`pos`: `"いA"`, `"なA"`)
- `daily` — Danh từ sinh hoạt & Đồ vật
- `time_numbers` — Thời gian, Thứ, Ngày đặc biệt & Số đếm
- `places_transport` — Địa điểm, Phương tiện & Vị trí
- `grammar_words` — Từ để hỏi, Chỉ định từ, Trợ từ & Phó từ
- `family` — Xưng hô gia đình
- `expressions` — Câu giao tiếp thông dụng

### Bước 2: Tạo file ngữ pháp `src/data/grammar/lesson-12.json`
```json
[
  {
    "id": "g12-01",
    "lesson": 12,
    "code": "12.1",
    "title": "Tên mẫu ngữ pháp",
    "formula": "Vて ください。",
    "explanation": "Giải thích ngắn gọn, dễ hiểu bằng tiếng Việt.",
    "examples": [
      {
        "ruby": "ここに <ruby>名<rt>な</rt></ruby><ruby>前<rt>まえ</rt></ruby>を <ruby>書<rt>か</rt></ruby>いて ください。",
        "vi": "Xin hãy viết tên vào đây."
      }
    ],
    "note": "Lưu ý quan trọng (có thể để chuỗi rỗng \"\" nếu không có)."
  }
]
```

### Bước 3: Đăng ký 1 dòng trong `src/data/manifest.json`
Mở `src/data/manifest.json`, cập nhật `version` / `rangeLabel` (vd: `"Bài 1–12"`) và thêm 1 đối tượng vào mảng `lessons`:

```json
{
  "id": 12,
  "slug": "lesson-12",
  "title": "Bài 12",
  "jpTitle": "第12課",
  "subtitle": "Thể て & Yêu cầu lịch sự",
  "level": "N5",
  "vocabCount": 60,
  "keyVocabCount": 40,
  "grammarCount": 5,
  "enabled": true
}
```

> **Mẹo:** Đặt `"enabled": false` nếu bạn muốn chuẩn bị sẵn file JSON nhưng chưa mở công khai bài đó.

---

## 3. Quy tắc viết thẻ Furigana `<ruby>`

- **Mọi chữ Hán** trong trường `ruby`, `formula`, và `examples[].ruby` phải bọc bằng thẻ HTML chuẩn:
  - Đúng: `<ruby>学<rt>がく</rt></ruby><ruby>生<rt>せい</rt></ruby>` hoặc `<ruby>学生<rt>がくせい</rt></ruby>`
  - Sai: `学生(がくせい)` — sẽ không tự ẩn/hiện được khi người học tắt công tắc Furigana.
- Luôn điền trường `reading` bằng **Hiragana thuần** (không có chữ Hán) để chức năng **Tìm kiếm**, **Phát âm (Web Speech API)** và trò chơi **Gõ nhanh Hiragana** nhận diện chính xác.
- Nếu một từ có nhiều cách đọc (như số 4 `よん／し`), ngăn cách bằng dấu `／` — trò chơi gõ chữ sẽ tự động chấp nhận cả hai.

---

## 3B. Cách bổ sung thêm Chữ Hán (Kanji 055+) vào tab “Luyện viết Kanji”

Dữ liệu Kanji được tách hoàn toàn tại 2 file:
- `src/data/kanji.json`: danh sách chữ Hán, âm Kun/On, từ vựng có `<ruby>` Furigana và trạng thái mặc định (`"practiced"` hoặc `"needs_practice"`).
- `src/data/kanji-strokes-1.json` & `kanji-strokes-2.json`: dữ liệu nét vẽ chuẩn **KanjiVG** (các đường SVG `paths`, tọa độ số thứ tự nét `numbers`, và tọa độ chuẩn hóa `polylines` cho thuật toán nhận diện viết tay offline).
- `src/data/kanji-compounds.json`: danh sách cụm từ ghép Kanji (từ ghép 2–3 chữ) kèm phân tích từng chữ Hán cấu thành, ghi chú biến âm đặc biệt (`specialReading`), Romaji và đáp án bẫy (`trapReadings`) cho 3 mini-game luyện cụm từ.

Khi thêm Kanji mới (ví dụ mục `055`), chỉ cần thêm 1 object vào `src/data/kanji.json` và 1 key tương ứng vào `src/data/kanji-strokes.json` — giao diện, bộ lọc và bộ nhận diện viết tay tự động nhận chữ mới mà không cần sửa code.

---

## 4. Chạy local & Deploy công khai (1-click)

```bash
# Chạy thử trên máy
npm install
npm run dev

# Kiểm tra lỗi TypeScript và đóng gói build tĩnh (ra thư mục dist/)
npm run build
```

- **Vercel:** Import repo GitHub (hoặc chạy `npx vercel --prod`), cấu hình sẵn trong `vercel.json`.
- **Netlify:** Kéo thả thư mục `dist/` hoặc kết nối GitHub, cấu hình sẵn trong `netlify.toml`.
- **GitHub Pages:** File `vite.config.ts` đã đặt `base: './'`, chỉ cần xuất bản thư mục `dist/` lên branch `gh-pages`.
