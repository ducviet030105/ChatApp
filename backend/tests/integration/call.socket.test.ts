import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { io as ioc, type Socket as ClientSocket } from "socket.io-client";
import {
  createDirect,
  createGroup,
  createUser,
  makeFriends,
} from "../setup/factories.js";
import {
  emitAck,
  startSocketServer,
  type SocketTestServer,
} from "../setup/socketServer.js";

let server: SocketTestServer;

beforeAll(async () => {
  server = await startSocketServer();
});

afterAll(async () => {
  await server.close();
});

function waitForEvent<T = any>(
  client: ClientSocket,
  event: string,
  predicate: (data: T) => boolean = () => true,
  timeout = 3000,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      client.off(event, handler);
      reject(new Error(`Timeout: không nhận được event "${event}" phù hợp`));
    }, timeout);
    const handler = (data: T) => {
      if (!predicate(data)) return;
      clearTimeout(timer);
      client.off(event, handler);
      resolve(data);
    };
    client.on(event, handler);
  });
}

const callUrl = (name: string) => `https://jitsi.riot.im/${name}`;

async function setupDirect() {
  const [a, b] = await Promise.all([
    createUser({ name: "An" }),
    createUser({ name: "Bình" }),
  ]);
  await makeFriends(a, b);
  const conv = await createDirect(a, b);
  return { a, b, conversationId: conv._id.toString() };
}

describe("cuộc gọi 1-1", () => {
  it("CallStart_Ringing_Accept_Leave_CapNhatTrangThaiVaKetThuc", async () => {
    const { a, b, conversationId } = await setupDirect();
    const [ca, cb] = await Promise.all([server.connect(a), server.connect(b)]);

    const incomingP = waitForEvent(cb, "call:incoming");
    const ack = await emitAck(ca, "call:start", {
      conversationId,
      url: callUrl("TaMi-direct-1"),
      video: true,
    });
    expect(ack.success).toBe(true);
    const callId = ack.data.callId;
    expect(ack.data.state).toBe("connecting");
    expect(ack.data.targets[0]).toMatchObject({ id: b.id, state: "calling" });

    const incoming = await incomingP;
    expect(incoming.data.callId).toBe(callId);
    expect(incoming.data.caller.id).toBe(a.id);
    expect(incoming.data.url).toBe(callUrl("TaMi-direct-1"));

    const ringingStatusP = waitForEvent(
      ca,
      "call:status",
      (res) => res?.data?.state === "ringing",
    );
    const ringAck = await emitAck(cb, "call:ringing", { callId });
    expect(ringAck.success).toBe(true);
    const ringingStatus = await ringingStatusP;
    expect(ringingStatus.data.state).toBe("ringing");

    const acceptedP = waitForEvent(ca, "call:accepted");
    const ongoingP = waitForEvent(
      ca,
      "call:status",
      (res) => res?.data?.state === "ongoing",
    );
    const acceptAck = await emitAck(cb, "call:accept", { callId });
    expect(acceptAck.success).toBe(true);
    expect(acceptAck.data.state).toBe("ongoing");
    const accepted = await acceptedP;
    expect(accepted.data.userId).toBe(b.id);
    expect((await ongoingP).data.state).toBe("ongoing");

    const endedP = waitForEvent(ca, "call:ended");
    const leaveAck = await emitAck(cb, "call:leave", { callId });
    expect(leaveAck.success).toBe(true);
    const ended = await endedP;
    expect(ended.data.reason).toBe("ended");
  });

  it("CallDecline_NguoiNhanTuChoi_CuocGoiKetThucVaBaoDeclined", async () => {
    const { a, b, conversationId } = await setupDirect();
    const [ca, cb] = await Promise.all([server.connect(a), server.connect(b)]);

    const ack = await emitAck(ca, "call:start", {
      conversationId,
      url: callUrl("TaMi-decline"),
      video: false,
    });
    const callId = ack.data.callId;

    const declinedP = waitForEvent(ca, "call:declined");
    const endedP = waitForEvent(ca, "call:ended");
    const declineAck = await emitAck(cb, "call:decline", {
      callId,
      reason: "declined",
    });
    expect(declineAck.success).toBe(true);

    const declined = await declinedP;
    expect(declined.data.userId).toBe(b.id);
    const ended = await endedP;
    expect(ended.data.reason).toBe("declined");
    expect(ended.data.declinedBy).toBe(b.id);
  });

  it("CallCancel_NguoiGoiHuyTruocKhiNhan_TinNhanBenKiaNhanCancelled", async () => {
    const { a, b, conversationId } = await setupDirect();
    const [ca, cb] = await Promise.all([server.connect(a), server.connect(b)]);

    const ack = await emitAck(ca, "call:start", {
      conversationId,
      url: callUrl("TaMi-cancel"),
      video: true,
    });
    const callId = ack.data.callId;

    const endedP = waitForEvent(cb, "call:ended");
    await emitAck(ca, "call:leave", { callId });
    const ended = await endedP;
    expect(ended.data.reason).toBe("cancelled");
  });

  it("CallStart_NguoiNhanOffline_TargetOfflineVaTrangThaiConnecting", async () => {
    const { a, b, conversationId } = await setupDirect();
    const ca = await server.connect(a);

    const ack = await emitAck(ca, "call:start", {
      conversationId,
      url: callUrl("TaMi-offline"),
      video: true,
    });
    expect(ack.success).toBe(true);
    expect(ack.data.state).toBe("connecting");
    expect(ack.data.targets[0]).toMatchObject({
      id: b.id,
      state: "offline",
    });

    await emitAck(ca, "call:leave", { callId: ack.data.callId });
  });

  it("NguoiNhanOnlineLaiTrongLucDangDoChuong_NhanDuocCallIncoming", async () => {
    const { a, b, conversationId } = await setupDirect();
    const ca = await server.connect(a);

    const ack = await emitAck(ca, "call:start", {
      conversationId,
      url: callUrl("TaMi-offline-reconnect"),
      video: true,
    });
    expect(ack.success).toBe(true);
    expect(ack.data.targets[0].state).toBe("offline");
    const callId = ack.data.callId;

    const cb = ioc(server.url, {
      auth: { token: b.token },
      transports: ["websocket"],
      autoConnect: false,
    });
    const incomingP = waitForEvent(cb, "call:incoming");
    cb.connect();
    const incoming = await incomingP;
    expect(incoming.data.callId).toBe(callId);
    expect(incoming.data.caller.id).toBe(a.id);

    const ringingStatusP = waitForEvent(
      ca,
      "call:status",
      (res) => res?.data?.state === "ringing",
    );
    const ringAck = await emitAck(cb, "call:ringing", { callId });
    expect(ringAck.success).toBe(true);
    await ringingStatusP;

    const endedP = waitForEvent(cb, "call:ended");
    await emitAck(ca, "call:leave", { callId });
    expect((await endedP).data.reason).toBe("cancelled");
    cb.disconnect();
  });
});

describe("cuộc gọi nhóm", () => {
  it("CallGroup_NhieuNguoiNhan_ChapNhanVaRoiDi_KhongNgatCuocGoiKhiConNguoiKhac", async () => {
    const [a, b, c] = await Promise.all([
      createUser({ name: "Leader" }),
      createUser({ name: "Member B" }),
      createUser({ name: "Member C" }),
    ]);
    const group = await createGroup({
      leader: a,
      admins: [a],
      members: [b, c],
    });
    const conversationId = group._id.toString();
    const [ca, cb, cc] = await Promise.all([
      server.connect(a),
      server.connect(b),
      server.connect(c),
    ]);

    const incomingBP = waitForEvent(cb, "call:incoming");
    const incomingCP = waitForEvent(cc, "call:incoming");
    const ack = await emitAck(ca, "call:start", {
      conversationId,
      url: callUrl("TaMi-group-1"),
      video: true,
    });
    expect(ack.success).toBe(true);
    expect(ack.data.conversationType).toBe("group");
    const callId = ack.data.callId;

    const [incomingB, incomingC] = await Promise.all([incomingBP, incomingCP]);
    expect(incomingB.data.callId).toBe(callId);
    expect(incomingC.data.callId).toBe(callId);
    expect(incomingB.data.targets).toHaveLength(2);
    expect(incomingC.data.targets).toHaveLength(2);

    const ringingP = waitForEvent(
      ca,
      "call:status",
      (res) => res?.data?.state === "ringing",
    );
    await emitAck(cb, "call:ringing", { callId });
    await ringingP;

    const acceptedBP = waitForEvent(
      ca,
      "call:accepted",
      (res) => res?.data?.userId === b.id,
    );
    await emitAck(cb, "call:accept", { callId });
    expect((await acceptedBP).data.state).toBe("ongoing");

    const acceptedCP = waitForEvent(
      ca,
      "call:accepted",
      (res) => res?.data?.userId === c.id,
    );
    await emitAck(cc, "call:accept", { callId });
    await acceptedCP;

    const leftP = waitForEvent(
      ca,
      "call:participant-left",
      (res) => res?.data?.userId === b.id,
    );
    const stillOngoingP = waitForEvent(
      ca,
      "call:status",
      (res) => res?.data?.state === "ongoing",
    );
    const leaveBAck = await emitAck(cb, "call:leave", { callId });
    expect(leaveBAck.success).toBe(true);
    await leftP;
    await stillOngoingP;

    const endedP = waitForEvent(ca, "call:ended");
    await emitAck(cc, "call:leave", { callId });
    const ended = await endedP;
    expect(ended.data.reason).toBe("ended");
  });
});
