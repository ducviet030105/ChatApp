# Phân quyền RBAC cho ChatApp (backend)

Áp dụng tài liệu "Hướng dẫn phân quyền RBAC" vào backend Node/Express + Socket.IO + MongoDB.
Tài liệu gốc viết cho ASP.NET Core nên khái niệm được chuyển sang stack này như sau.

## Ánh xạ từ tài liệu sang code

| Tài liệu | Trong repo |
|---|---|
| User / Role / Permission (mục 2) | `User`, `modals/Role.ts`, `modals/Permission.ts` |
| Bảng RolePermissions (mục 3) | mảng `permissions` nhúng trong `Role` (MongoDB không cần bảng trung gian) |
| Bảng UserRoles (mục 3) | suy ra từ dữ liệu có sẵn của `Conversation`: `createdBy` = Leader, `admins` = Admin, còn lại trong `participants` = Member (không cần migrate) |
| Role theo ngữ cảnh / tenant (mục 6.3) | mỗi cuộc trò chuyện là một "tenant": cùng một user có thể là Leader ở nhóm A, Member ở nhóm B |
| Role phân cấp (mục 6.1) | `Leader -> Admin -> Member` qua trường `parent` |
| Permission động từ DB (mục 4.4, 6.2) | `rbacService.authorizeConversation` đọc Role từ DB (cache 30s) |
| Seed dữ liệu (mục 5.2) | `seedRbac()` chạy khi server khởi động |
| Row-level security (mục 5.3) | `deleteMessage` chỉ cho xoá tin của mình; `removeMember` dùng so sánh cấp bậc |
| Kiểm tra ở SERVER (mục 7.1) | mọi handler socket gọi `authorizeConversation(...)` |
| Test cho cả "được" và "bị từ chối" (mục 7.1) | `src/rbac/rbac.test.ts` (`npm test`) |

Role KHÔNG nhúng vào JWT (khác mục 4.2): role gắn với từng nhóm và đổi liên tục (thêm admin, bị xoá khỏi nhóm), nhúng vào token 30 ngày sẽ bị cũ. Vì vậy quyền được tra lại mỗi lần, như Custom Authorization Handler ở mục 4.4.

## Ma trận quyền mặc định

| Permission | Member | Admin | Leader |
|---|:-:|:-:|:-:|
| `conversation.view`, `message.read`, `message.send`, `message.delete_own`, `group.leave` | ✓ | ✓ | ✓ |
| `member.add`, `member.remove` (chỉ người cấp thấp hơn) | | ✓ | ✓ |
| `member.set_admin` | | | ✓ |

Chat 1-1: hai người đều là Member (người tạo không phải Leader).

## Cấu trúc

- `src/rbac/permissions.ts`: danh mục quyền + role mặc định (nguồn duy nhất của mã quyền)
- `src/rbac/rbacCore.ts`: logic thuần (quyền hiệu lực, cấp bậc, xác định role), dễ test
- `src/rbac/rbacService.ts`: seed, cache, `authorizeConversation(conversationId, userId, permission)`
- `src/rbac/errors.ts`: `ForbiddenError`, `NotFoundError`

Dùng trong handler mới:

```ts
const auth = await authorizeConversation(data.conversationId, me(), PERMISSIONS.MEMBER_ADD);
if (!auth.outranks(targetId)) throw new ForbiddenError(); // nếu cần so cấp bậc
```

## Đổi quyền không cần sửa code

Sửa trực tiếp document trong collection `roles` (ví dụ bỏ `message.send` khỏi `Member` để khoá chat). Có hiệu lực sau tối đa 30 giây (hoặc khởi động lại server).
`seedRbac()` chỉ TẠO role khi chưa có, nên không ghi đè chỉnh sửa của bạn. Khi thêm permission mới vào code, nhớ thêm mã đó vào role tương ứng trong DB.

## Lỗ hổng phân quyền đã vá kèm theo

1. `getMessages`: trước đây ai cũng đọc được tin nhắn của bất kỳ cuộc trò chuyện nào nếu biết `conversationId`.
2. `newMessage`: trước đây tin cậy `data.sender.id` từ client (giả mạo người gửi) và không kiểm tra có phải thành viên không.
3. `deleteMessage`: giờ còn yêu cầu còn là thành viên.
4. `newConversation`: người tạo luôn nằm trong `participants`, chat 1-1 đúng 2 người, nhóm chỉ kéo được bạn bè (khớp với `addMembers`).
5. Socket chưa từng join phòng `user:<id>`, nên `socketsLeave` khi bị xoá khỏi nhóm không có tác dụng và người bị xoá vẫn nhận tin realtime. Đã thêm `socket.join("user:<id>")` trong `socket.ts`.

## Thay đổi cho client

Không bắt buộc. `getConversationInfo` trả thêm `myRole` và `myPermissions` để UI ẩn/hiện nút theo quyền (chỉ để tiện dùng; server vẫn kiểm lại).
