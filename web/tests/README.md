# Web tests

Áp dụng tài liệu "Hướng dẫn viết Unit Test" cho React: **Vitest** + **React Testing Library** + **jsdom**.
Mọi phụ thuộc ngoài đều được Mock (`vi.mock`): axios, socket.io-client, Clerk, Cloudinary/fetch, các Context. Không cần backend, không cần mạng.

```bash
npm test                 # chạy toàn bộ
npm run test:watch       # chạy lại khi sửa file
npm run test:coverage    # coverage (text + coverage/index.html)
npx vitest run tests/unit/contexts   # 1 nhóm
```

## Quy ước (giống backend/tests)
- Tên test: `TenChucNang_DieuKienDauVao_KetQuaMongDoi`; cấu trúc `// Arrange` → `// Act` → `// Assert`.
- Mỗi test một hành vi; nhiều bộ dữ liệu cùng logic ⇒ `it.each`.
- Test độc lập: DOM, `localStorage`, mock, timer giả được dọn sau mỗi test (`setup/setup.js`).
- Thời gian dùng đồng hồ giả (`vi.useFakeTimers` + `setSystemTime`) ⇒ không flaky.
- Test cả đường lỗi, và `Verify` (gọi đúng số lần / **không** được gọi) như `Times.Once/Never` của Moq.

## Cấu trúc
| Thư mục | Nội dung |
|---|---|
| `setup/` | `setup.js` (jest-dom, dọn dẹp), `factories.js` (tạo JWT giả) |
| `unit/lib/` | `jwt`, `utils`, `cloudinary`, `chatSocket` (socket giả + hàng đợi request, timeout) |
| `unit/services/` | `authService` (mock axios) |
| `unit/contexts/` | `AuthContext` (JWT/Clerk/hết hạn/đăng nhập/đăng xuất), `ChatContext` (kết nối, realtime, gửi tin, kết bạn, nhóm) |
| `unit/components/` | `Avatar`, `MessageItem`, `ConversationItem`, `Modal`+`ImageLightbox`, `ChatComposer`, `AuthModal`, `ProfileModal`, `AddMembersModal` |
| `unit/router/` | route guard (guest/auth, redirect, loader) |
| `unit/known-issues.test.jsx` | Vấn đề thật của source, viết bằng `it.fails` |

## Chưa phủ
`pages/ChatPage`, `pages/HomePage`, `NewChatModal`, `FriendsModal`, `ConversationInfoModal` (UI lớn, ít logic riêng).
