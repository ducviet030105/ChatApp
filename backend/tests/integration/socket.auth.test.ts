import jwt from "jsonwebtoken";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDirect, createGroup, createUser } from "../setup/factories.js";
import { emitAwait, startSocketServer, type SocketTestServer } from "../setup/socketServer.js";

let server: SocketTestServer;
beforeAll(async () => {
  server = await startSocketServer();
});
afterAll(async () => {
  await server.close();
});

describe("Socket middleware xác thực", () => {
  it("Connect_KhongCoToken_BiTuChoi", async () => {
    expect(await server.connectExpectError({})).toContain("Không tìm thấy token");
  });

  it("Connect_TokenRac_BiTuChoi", async () => {
    expect(await server.connectExpectError({ token: "abc.def.ghi" })).toContain("Token không hợp lệ");
  });

  it("Connect_TokenKySaiSecret_BiTuChoi", async () => {
    const forged = jwt.sign({ user: { id: "1" } }, "other-secret");
    expect(await server.connectExpectError({ token: forged })).toContain("Token không hợp lệ");
  });

  it("Connect_TokenHetHan_BiTuChoi", async () => {
    const expired = jwt.sign({ user: { id: "1" } }, process.env.JWT_SECRET!, { expiresIn: -10 });
    expect(await server.connectExpectError({ token: expired })).toContain("Token không hợp lệ");
  });

  it("Connect_TokenHopLe_SocketDataCoUserIdVaName", async () => {
    // Arrange
    const u = await createUser({ name: "Vux" });

    // Act
    const client = await server.connect(u);

    // Assert
    const data = server.io.sockets.sockets.get(client.id!)!.data;
    expect(data).toMatchObject({ userId: u.id, name: "Vux" });
  });

  it("Connect_UserCoHoiThoai_TuJoinRoomHoiThoaiCuaMinh", async () => {
    // Arrange
    const [a, b] = [await createUser(), await createUser()];
    const direct = await createDirect(a, b);
    const group = await createGroup({ leader: a, members: [b] });

    // Act
    const client = await server.connect(a);

    // Assert
    const rooms = server.io.sockets.sockets.get(client.id!)!.rooms;
    expect(rooms.has(direct._id.toString())).toBe(true);
    expect(rooms.has(group._id.toString())).toBe(true);
  });

  it("Connect_HoiThoaiCuaNguoiKhac_KhongJoinRoom", async () => {
    // Arrange
    const [a, b, c] = [await createUser(), await createUser(), await createUser()];
    const others = await createDirect(b, c);

    // Act
    const client = await server.connect(a);

    // Assert
    expect(server.io.sockets.sockets.get(client.id!)!.rooms.has(others._id.toString())).toBe(false);
  });

  it("TestSocket_DaKetNoi_PhanHoiThongBaoThanhCong", async () => {
    const client = await server.connect(await createUser());
    const res = await emitAwait(client, "testSocket", {});
    expect(res.message).toBe("Kết nối thời gian thực thành công!");
  });
});
