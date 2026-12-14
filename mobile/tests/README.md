# Mobile tests

Áp dụng tài liệu "Hướng dẫn viết Unit Test" cho Expo/React Native: **Jest (jest-expo)** + **@testing-library/react-native**.
Mọi phụ thuộc native/ngoài đều được Mock: AsyncStorage, expo-router, Clerk, expo-file-system, expo-image, socket.io-client, axios, `fetch`.
Không cần máy ảo/thiết bị, không cần backend, không cần mạng.

```bash
npm test                # chạy toàn bộ
npm run test:watch      # chạy lại khi sửa file
npm run test:coverage   # coverage (text, thư mục coverage/)
npx jest tests/unit/contexts   # 1 nhóm
DEBUG_LOGS=1 npm test   # hiện console.log của source
```

## Quy ước (giống backend/ và web/)
- Tên test `TenChucNang_DieuKienDauVao_KetQuaMongDoi`; cấu trúc `// Arrange` → `// Act` → `// Assert`.
- Mỗi test một hành vi; nhiều bộ dữ liệu cùng logic ⇒ `it.each`.
- Test độc lập: AsyncStorage giả được xóa, timer giả được trả về thật sau mỗi test (`setup/setup.ts`); module có trạng thái toàn cục (`socket.ts`, `styles.ts`) nạp lại bằng `jest.isolateModules`.
- Thời gian dùng đồng hồ giả (chỉ giả `Date`) ⇒ không flaky.
- `Verify` như Moq: `toHaveBeenCalledTimes(1)` / `not.toHaveBeenCalled()`.

## Cấu trúc
| Thư mục | Nội dung |
|---|---|
| `setup/` | `setup.ts` (AsyncStorage giả, dọn dẹp), `factories.ts` (JWT giả), `mocks.tsx` (router, safe-area, icon, expo-image) |
| `unit/services/` | `authServices` (axios + fetch), `imageServices` (avatar mặc định, upload Cloudinary) |
| `unit/socket/` | `socket.ts` (kết nối, tái sử dụng, ngắt), `socketEvent.ts` (27 tên event khớp backend) |
| `unit/utils/` | `uploadAvatar`, `styles` (scale theo màn hình) |
| `unit/contexts/` | `authContext` (khôi phục phiên, token hết hạn, đăng nhập/ký/xuất) |
| `unit/hooks/` | `useAuthSocial` (đăng nhập Google: đúng thứ tự, hủy, lỗi, chống bấm đúp) |
| `unit/components/` | `Avatar`, `Button`, `Pill`, `Typo`, `ConversationItem`, `MessageItem` (ảnh, tệp, thu hồi, cuộc gọi Jitsi), màn hình `Login`/`Register` |
| `unit/known-issues.test.tsx` | Lỗi thật của source (`itKnownBug`, xem comment đầu file) |

## Chưa phủ
Các màn hình lớn: `conversationScreen` (824 dòng), `conversationInfoScreen`, `friendsScreen`, `newChat`, `createGroupScreen`, `editProfileScreen`, `(tabs)/*`, `AddMembersModal`.
