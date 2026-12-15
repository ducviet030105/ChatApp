# Backend tests

Áp dụng tài liệu "Hướng dẫn viết Unit Test" + "Hướng dẫn kiểm thử API" (xUnit/Moq/WebApplicationFactory ⇒ Vitest/vi.mock/supertest+socket.io-client).

| Khái niệm trong tài liệu (.NET) | Tương đương ở đây (Node/TS) |
|---|---|
| xUnit `[Fact]` / `[Theory]` | `it` / `it.each` |
| Moq `Mock<T>`, `Setup`, `Verify(Times.Once/Never)` | `vi.mock`, `vi.fn().mockResolvedValue`, `toHaveBeenCalledTimes` / `not.toHaveBeenCalled` |
| `WebApplicationFactory` | `supertest` (HTTP) + `startSocketServer()` (Socket.IO thật) |
| EF Core In-Memory DB | `mongodb-memory-server` |
| Coverage + GitHub Actions | `npm run test:coverage` + `.github/workflows/backend-test.yml` |

## Chạy

```bash
npm test                  # unit + integration
npm run test:unit         # chỉ unit: không DB, không mạng, ~1 giây
npm run test:integration  # pipeline thật + Mongo in-memory
npm run test:coverage     # báo cáo coverage (text + coverage/index.html)
npx vitest run tests/integration/group   # 1 nhóm file
DEBUG_LOGS=1 npm test     # hiện console.log của server
```

Lần đầu `mongodb-memory-server` tự tải `mongod`. Nếu mạng chặn: `MONGOMS_SYSTEM_BINARY=/đường/dẫn/mongod npm test`.

## Quy ước

- **Tên test**: `TenChucNang_DieuKienDauVao_KetQuaMongDoi` (mục 2.2), ví dụ `LeaveGroup_LeaderRoiCoAdmin_QuyenChuyenChoAdminDauTien`.
- **Cấu trúc AAA**: `// Arrange` → `// Act` → `// Assert` (mục 2.1). Test rất ngắn (1–2 dòng) được gộp chú thích.
- **Mỗi test một hành vi**; nhiều bộ dữ liệu cùng logic ⇒ `it.each`.
- **Độc lập**: mỗi test tự tạo dữ liệu trong Arrange; DB được dọn sau mỗi test; mỗi file dùng DB riêng.
- **Test cả đường lỗi** (400/401/403/404/409/500) và **phân quyền**: mỗi vai trò có ít nhất một ca được phép và một ca bị từ chối.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `unit/` | Cô lập hoàn toàn (Mock): `utils/token`, `models/*` (validate schema), `controllers/authController` (Mock User/bcrypt/Clerk + Verify), `socket/friendHelpers` |
| `integration/` | `models.db` (unique index, hook), `auth.http`, `socket.auth`, `user` / `chat` / `friend` / `group` `.socket` |
| `integration/known-bugs.test.ts` | Test hồi quy cho các lỗi đã phát hiện: BUG #1–#4 đã vá (`it`), BUG #5 còn mở nên dùng `it.fails` (xem comment đầu file) |
| `setup/` | `env`, `globalSetup` (Mongo), `db`, `factories`, `socketServer` (`emitAwait`, `waitFor`, `expectNoEvent`) |
