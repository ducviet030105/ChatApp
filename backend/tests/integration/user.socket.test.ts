import jwt from "jsonwebtoken";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import User from "../../src/modals/User.js";
import { createUser } from "../setup/factories.js";
import { emitAwait, startSocketServer, type SocketTestServer } from "../setup/socketServer.js";

let server: SocketTestServer;
beforeAll(async () => {
  server = await startSocketServer();
});
afterAll(async () => {
  await server.close();
});

describe("updateProfile", () => {
  it("UpdateProfile_DoiTenVaAvatar_LuuDBVaTraTokenMoi", async () => {
    // Arrange
    const u = await createUser({ name: "Cũ" });
    const client = await server.connect(u);

    // Act
    const res = await emitAwait(client, "updateProfile", { name: "Mới", avatar: "http://img/new.png" });

    // Assert
    expect(res.success).toBe(true);
    const payload = jwt.verify(res.data.token, process.env.JWT_SECRET!) as any;
    expect(payload.user).toMatchObject({ id: u.id, name: "Mới", avatar: "http://img/new.png" });
    expect(await User.findById(u.id)).toMatchObject({ name: "Mới", avatar: "http://img/new.png" });
  });

  it("UpdateProfile_ChiDoiTen_GiuNguyenAvatarCu", async () => {
    const u = await createUser({ name: "Cũ", avatar: "http://img/keep.png" });
    const client = await server.connect(u);

    await emitAwait(client, "updateProfile", { name: "Mới" });

    expect((await User.findById(u.id))!.avatar).toBe("http://img/keep.png");
  });

  it("UpdateProfile_UserKhongConTonTai_TraSuccessFalse", async () => {
    // Arrange
    const u = await createUser();
    const client = await server.connect(u);
    await User.deleteOne({ _id: u.id });

    // Act
    const res = await emitAwait(client, "updateProfile", { name: "X" });

    // Assert
    expect(res).toMatchObject({ success: false, message: "Không tìm thấy người dùng" });
  });
});

describe("getContacts", () => {
  it("GetContacts_CoNguoiKhac_TraVeTatCaTruBanThan", async () => {
    // Arrange
    const me = await createUser();
    const [o1, o2] = [await createUser({ password: "secret" }), await createUser()];
    const client = await server.connect(me);

    // Act
    const res = await emitAwait(client, "getContacts");

    // Assert
    expect(res.success).toBe(true);
    expect(res.data.map((c: any) => c.id).sort()).toEqual([o1.id, o2.id].sort());
  });

  it("GetContacts_MoiContact_ChiCoIdNameEmailAvatarKhongLoPassword", async () => {
    const me = await createUser();
    await createUser({ password: "secret" });
    const client = await server.connect(me);

    const res = await emitAwait(client, "getContacts");

    expect(Object.keys(res.data[0]).sort()).toEqual(["avatar", "email", "id", "name"]);
  });

  it("GetContacts_ChiCoMotMinh_TraVeMangRong", async () => {
    const client = await server.connect(await createUser());
    expect(await emitAwait(client, "getContacts")).toEqual({ success: true, data: [] });
  });
});
