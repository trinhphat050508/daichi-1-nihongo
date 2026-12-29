# Thiết lập Đồng bộ Đám mây (Firebase Auth + Cloud Firestore)

Ứng dụng hoạt động bình thường ở **Chế độ Khách (`localStorage`)** mà không cần cấu hình Firebase. Khi bạn muốn bật tính năng **Đăng nhập Google & Đồng bộ tiến độ giữa máy tính và điện thoại** (gói miễn phí Spark), thực hiện các bước sau:

## 1. Tạo dự án Firebase (Spark Free)
1. Vào [Firebase Console](https://console.firebase.google.com/) → **Add project** (có thể tắt Google Analytics).
2. Vào **Authentication → Sign-in method** → bật **Google**.
3. Vào **Authentication → Settings → Authorized domains** → thêm tên miền deploy của bạn (vd: `your-app.vercel.app`, `your-app.netlify.app`; `localhost` thường đã có sẵn).
4. Vào **Firestore Database → Create database** → chọn khu vực gần Việt Nam (vd: `asia-southeast1` Singapore) → chọn **Production mode**.

## 2. Dán Security Rules (`firestore.rules`)
- Mở file `firestore.rules` ở thư mục gốc của repo này.
- Vào **Firestore Database → Rules** trên Firebase Console, dán toàn bộ nội dung `firestore.rules` và bấm **Publish** (hoặc chạy `npx firebase-tools deploy --only firestore:rules`).
- Rules chỉ cho phép **chính chủ đã đăng nhập** (`request.auth.uid == userId`) đọc/ghi tài liệu của mình tại `users/{uid}/progress/main` và chặn toàn bộ đường dẫn khác.

## 3. Cấu hình biến môi trường (`VITE_FIREBASE_*`)
1. Vào **Project Settings → Your apps → Web (`</>`)** để lấy `firebaseConfig`.
2. Copy `.env.example` thành `.env.local` (khi chạy local) hoặc dán vào **Environment Variables** trên **Vercel / Netlify**:

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

3. Build lại / redeploy web là nút **"Đăng nhập Google để đồng bộ"** sẽ tự động kích hoạt!
