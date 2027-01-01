import { randomUUID } from "node:crypto";
import type { Socket, Server as SocketIOServer } from "socket.io";
import Conversation from "../modals/Conversation.js";
import User from "../modals/User.js";
import { authorizeConversation } from "../rbac/rbacService.js";
import { PERMISSIONS } from "../rbac/permissions.js";

const CALL_RING_TIMEOUT_MS =
  Number(process.env.CALL_RING_TIMEOUT_MS) > 0
    ? Number(process.env.CALL_RING_TIMEOUT_MS)
    : 30_000;

type TargetState =
  | "calling"
  | "ringing"
  | "offline"
  | "accepted"
  | "declined"
  | "missed"
  | "left";

type CallState = "connecting" | "ringing" | "ongoing" | "ended";

interface CallPerson {
  id: string;
  name: string;
  avatar: string;
}

interface CallTarget extends CallPerson {
  state: TargetState;
}

interface CallRecord {
  callId: string;
  conversationId: string;
  conversationType: "direct" | "group";
  conversationName: string;
  conversationAvatar: string;
  url: string;
  video: boolean;
  caller: CallPerson;
  participants: CallPerson[];
  targets: Map<string, CallTarget>;
  state: CallState;
  callerLeft: boolean;
  createdAt: number;
  timer: ReturnType<typeof setTimeout> | null;
}

type Ack = (response: { success: boolean; data?: unknown; message?: string }) => void;

const calls = new Map<string, CallRecord>();

function idOf(value: any): string {
  return String(value?._id ?? value?.id ?? value ?? "");
}

function isUserOnline(io: SocketIOServer, userId: string): boolean {
  const room = io.sockets.adapter.rooms.get(`user:${userId}`);
  return Boolean(room && room.size > 0);
}

function serializeTargets(call: CallRecord) {
  return Array.from(call.targets.values()).map((target) => ({
    id: target.id,
    name: target.name,
    avatar: target.avatar,
    state: target.state,
  }));
}

function serializeCall(call: CallRecord) {
  return {
    callId: call.callId,
    conversationId: call.conversationId,
    conversationType: call.conversationType,
    conversationName: call.conversationName,
    conversationAvatar: call.conversationAvatar,
    conversation: {
      id: call.conversationId,
      type: call.conversationType,
      name: call.conversationName,
      avatar: call.conversationAvatar,
      participants: call.participants,
    },
    url: call.url,
    video: call.video,
    caller: call.caller,
    participants: call.participants,
    targets: serializeTargets(call),
    state: call.state,
    createdAt: call.createdAt,
  };
}

function computeState(call: CallRecord): CallState {
  if (Array.from(call.targets.values()).some((t) => t.state === "accepted")) {
    return "ongoing";
  }
  if (Array.from(call.targets.values()).some((t) => t.state === "ringing")) {
    return "ringing";
  }
  return "connecting";
}

function broadcastToParticipants(
  io: SocketIOServer,
  call: CallRecord,
  event: string,
  data: unknown,
) {
  const ids = new Set<string>([call.caller.id]);
  call.participants.forEach((p) => ids.add(p.id));
  ids.forEach((userId) => {
    io.to(`user:${userId}`).emit(event, { success: true, data });
  });
}

function broadcastStatus(io: SocketIOServer, call: CallRecord) {
  call.state = computeState(call);
  broadcastToParticipants(io, call, "call:status", {
    callId: call.callId,
    conversationId: call.conversationId,
    url: call.url,
    video: call.video,
    callerId: call.caller.id,
    state: call.state,
    targets: serializeTargets(call),
    createdAt: call.createdAt,
  });
}

function clearCallTimer(call: CallRecord) {
  if (call.timer) {
    clearTimeout(call.timer);
    call.timer = null;
  }
}

function buildEndedPayload(call: CallRecord, reason: string, extra: object = {}) {
  return {
    callId: call.callId,
    conversationId: call.conversationId,
    conversationType: call.conversationType,
    conversationName: call.conversationName,
    url: call.url,
    video: call.video,
    callerId: call.caller.id,
    reason,
    targets: serializeTargets(call),
    createdAt: call.createdAt,
    ...extra,
  };
}

function endCall(
  io: SocketIOServer,
  call: CallRecord,
  reason: string,
  extra: object = {},
) {
  clearCallTimer(call);
  call.state = "ended";
  calls.delete(call.callId);
  broadcastToParticipants(
    io,
    call,
    "call:ended",
    buildEndedPayload(call, reason, extra),
  );
}

function sendIncoming(io: SocketIOServer, call: CallRecord, target: CallTarget) {
  io.to(`user:${target.id}`).emit("call:incoming", {
    success: true,
    data: serializeCall(call),
  });
}

function acknowledge(ack: unknown, response: { success: boolean; data?: unknown; message?: string }) {
  if (typeof ack === "function") {
    (ack as Ack)(response);
  }
}

function handleRingTimeout(io: SocketIOServer, call: CallRecord) {
  if (!calls.has(call.callId)) return;
  call.timer = null;

  const pending = Array.from(call.targets.values()).filter((t) =>
    ["calling", "ringing", "offline"].includes(t.state),
  );
  if (!pending.length) return;

  const hasAccepted = Array.from(call.targets.values()).some(
    (t) => t.state === "accepted",
  );

  if (!hasAccepted) {
    pending.forEach((target) => {
      target.state = "missed";
    });
    endCall(io, call, "timeout");
    return;
  }

  // Nhóm đã có người tham gia: những người chưa trả lời chuyển sang bỏ lỡ,
  // cuộc gọi nhóm vẫn tiếp tục với những người đã tham gia.
  pending.forEach((target) => {
    target.state = "missed";
    io.to(`user:${target.id}`).emit("call:ended", {
      success: true,
      data: buildEndedPayload(call, "timeout", {
        forTarget: true,
        targetUserId: target.id,
        state: "missed",
      }),
    });
  });
  broadcastStatus(io, call);
}

/**
 * Người dùng vừa online lại: gửi lời mời gọi đang chờ (nếu còn trong thời gian đổ chuông).
 */
export function notifyCallsOnUserOnline(io: SocketIOServer, userId: string) {
  calls.forEach((call) => {
    const target = call.targets.get(userId);
    if (!target || target.state !== "offline") return;
    target.state = "calling";
    sendIncoming(io, call, target);
    broadcastStatus(io, call);
  });
}

/**
 * Người dùng mất kết nối: các cuộc gọi đang đổ chuông tới họ chuyển sang offline.
 */
export function handleCallUserOffline(io: SocketIOServer, userId: string) {
  if (isUserOnline(io, userId)) return;
  calls.forEach((call) => {
    const target = call.targets.get(userId);
    if (!target) return;
    if (target.state === "calling" || target.state === "ringing") {
      target.state = "offline";
      broadcastStatus(io, call);
    }
  });
}

export function registerCallEvents(io: SocketIOServer, socket: Socket) {
  const me = () => socket.data.userId as string;

  socket.on("call:start", async (data: any, ack?: unknown) => {
    try {
      const callerId = me();
      const conversationId = String(data?.conversationId || "");
      const url = String(data?.url || "").trim();
      const video = data?.video !== false;

      if (!url || !/^https?:\/\//i.test(url)) {
        throw new Error("Đường dẫn cuộc gọi không hợp lệ");
      }

      await authorizeConversation(
        conversationId,
        callerId,
        PERMISSIONS.MESSAGE_SEND,
      );

      const conversation: any = await Conversation.findById(conversationId)
        .populate({ path: "participants", select: "name avatar email" })
        .lean();
      if (!conversation) throw new Error("Không tìm thấy cuộc trò chuyện");

      const callerDoc: any = await User.findById(callerId)
        .select("name avatar")
        .lean();
      const caller: CallPerson = {
        id: callerId,
        name: callerDoc?.name || socket.data.name || "Người dùng",
        avatar: callerDoc?.avatar || socket.data.avatar || "",
      };

      const participants: CallPerson[] = (conversation.participants || []).map(
        (p: any) => ({
          id: idOf(p),
          name: p?.name || "Người dùng",
          avatar: p?.avatar || "",
        }),
      );
      const targets = new Map<string, CallTarget>();
      participants
        .filter((p) => p.id !== callerId)
        .forEach((person) => {
          targets.set(person.id, {
            ...person,
            state: isUserOnline(io, person.id) ? "calling" : "offline",
          });
        });

      if (!targets.size) throw new Error("Không có người nhận cuộc gọi");

      const call: CallRecord = {
        callId: `call_${randomUUID()}`,
        conversationId,
        conversationType: conversation.type === "group" ? "group" : "direct",
        conversationName: conversation.name || "",
        conversationAvatar: conversation.avatar || "",
        url,
        video,
        caller,
        participants,
        targets,
        state: "connecting",
        callerLeft: false,
        createdAt: Date.now(),
        timer: null,
      };

      calls.set(call.callId, call);
      call.state = computeState(call);

      call.timer = setTimeout(() => handleRingTimeout(io, call), CALL_RING_TIMEOUT_MS);
      call.timer.unref?.();

      // Gửi lời mời tới các thành viên đang online (kể cả thành viên mới online sau đó
      // sẽ được gửi bù bởi notifyCallsOnUserOnline).
      call.targets.forEach((target) => {
        if (target.state === "calling") sendIncoming(io, call, target);
      });

      acknowledge(ack, { success: true, data: serializeCall(call) });
      broadcastStatus(io, call);
    } catch (error: any) {
      acknowledge(ack, {
        success: false,
        message: error?.message || "Không thể bắt đầu cuộc gọi",
      });
    }
  });

  socket.on("call:ringing", (data: any, ack?: unknown) => {
    try {
      const call = calls.get(String(data?.callId || ""));
      if (!call) throw new Error("Cuộc gọi đã kết thúc");
      const target = call.targets.get(me());
      if (!target) throw new Error("Bạn không phải người nhận cuộc gọi");
      if (["accepted", "declined", "left", "missed"].includes(target.state)) {
        throw new Error("Cuộc gọi đã được xử lý");
      }
      target.state = "ringing";
      broadcastStatus(io, call);
      acknowledge(ack, {
        success: true,
        data: { callId: call.callId, state: call.state },
      });
    } catch (error: any) {
      acknowledge(ack, {
        success: false,
        message: error?.message || "Không thể báo đổ chuông",
      });
    }
  });

  socket.on("call:accept", (data: any, ack?: unknown) => {
    try {
      const call = calls.get(String(data?.callId || ""));
      if (!call) throw new Error("Cuộc gọi đã kết thúc");
      const target = call.targets.get(me());
      if (!target) throw new Error("Bạn không phải người nhận cuộc gọi");
      if (["declined", "left", "missed"].includes(target.state)) {
        throw new Error("Cuộc gọi đã được xử lý");
      }

      target.state = "accepted";
      call.state = computeState(call);

      const payload = serializeCall(call);
      acknowledge(ack, { success: true, data: payload });

      broadcastToParticipants(io, call, "call:accepted", {
        callId: call.callId,
        conversationId: call.conversationId,
        conversationType: call.conversationType,
        conversationName: call.conversationName,
        conversationAvatar: call.conversationAvatar,
        conversation: payload.conversation,
        url: call.url,
        video: call.video,
        userId: me(),
        caller: call.caller,
        participants: call.participants,
        targets: serializeTargets(call),
        state: call.state,
        createdAt: call.createdAt,
      });
      broadcastStatus(io, call);
    } catch (error: any) {
      acknowledge(ack, {
        success: false,
        message: error?.message || "Không thể chấp nhận cuộc gọi",
      });
    }
  });

  socket.on("call:decline", (data: any, ack?: unknown) => {
    try {
      const call = calls.get(String(data?.callId || ""));
      if (!call) {
        acknowledge(ack, { success: true });
        return;
      }
      const target = call.targets.get(me());
      if (!target) throw new Error("Bạn không phải người nhận cuộc gọi");

      const reason = String(data?.reason || "declined");
      target.state = "declined";

      acknowledge(ack, { success: true });
      broadcastToParticipants(io, call, "call:declined", {
        callId: call.callId,
        conversationId: call.conversationId,
        url: call.url,
        userId: me(),
        name: target.name,
        reason,
      });

      const hasAccepted = Array.from(call.targets.values()).some(
        (t) => t.state === "accepted",
      );
      const hasPending = Array.from(call.targets.values()).some((t) =>
        ["calling", "ringing", "offline"].includes(t.state),
      );

      if (!hasAccepted && !hasPending) {
        endCall(io, call, "declined", { declinedBy: me(), declineReason: reason });
      } else {
        broadcastStatus(io, call);
      }
    } catch (error: any) {
      acknowledge(ack, {
        success: false,
        message: error?.message || "Không thể từ chối cuộc gọi",
      });
    }
  });

  socket.on("call:leave", (data: any, ack?: unknown) => {
    try {
      const call = calls.get(String(data?.callId || ""));
      if (!call) {
        acknowledge(ack, { success: true });
        return;
      }
      const userId = me();

      if (userId === call.caller.id) {
        call.callerLeft = true;
        const hasAccepted = Array.from(call.targets.values()).some(
          (t) => t.state === "accepted",
        );
        if (call.conversationType !== "group" || !hasAccepted) {
          acknowledge(ack, { success: true });
          endCall(io, call, hasAccepted ? "ended" : "cancelled", {
            leftBy: userId,
          });
          return;
        }
        acknowledge(ack, { success: true });
        broadcastToParticipants(io, call, "call:participant-left", {
          callId: call.callId,
          conversationId: call.conversationId,
          url: call.url,
          userId,
        });
        broadcastStatus(io, call);
        return;
      }

      const target = call.targets.get(userId);
      if (!target) {
        acknowledge(ack, { success: true });
        return;
      }

      if (target.state === "accepted") {
        target.state = "left";
        const hasAccepted = Array.from(call.targets.values()).some(
          (t) => t.state === "accepted",
        );
        if (!hasAccepted) {
          acknowledge(ack, { success: true });
          endCall(io, call, "ended", { leftBy: userId });
          return;
        }
        acknowledge(ack, { success: true });
        broadcastToParticipants(io, call, "call:participant-left", {
          callId: call.callId,
          conversationId: call.conversationId,
          url: call.url,
          userId,
        });
        broadcastStatus(io, call);
        return;
      }

      if (["calling", "ringing", "offline"].includes(target.state)) {
        target.state = "declined";
        const hasAccepted = Array.from(call.targets.values()).some(
          (t) => t.state === "accepted",
        );
        const hasPending = Array.from(call.targets.values()).some((t) =>
          ["calling", "ringing", "offline"].includes(t.state),
        );
        if (!hasAccepted && !hasPending) {
          acknowledge(ack, { success: true });
          endCall(io, call, call.callerLeft ? "cancelled" : "declined", {
            declinedBy: userId,
          });
          return;
        }
        acknowledge(ack, { success: true });
        broadcastStatus(io, call);
        return;
      }

      acknowledge(ack, { success: true });
    } catch (error: any) {
      acknowledge(ack, {
        success: false,
        message: error?.message || "Không thể kết thúc cuộc gọi",
      });
    }
  });

  socket.on("disconnect", () => {
    const userId = me();
    const timer = setTimeout(() => {
      handleCallUserOffline(io, userId);
    }, 0);
    timer.unref?.();
  });
}
