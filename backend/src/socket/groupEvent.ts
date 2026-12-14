import type { Socket, Server as SocketIOServer } from "socket.io";
import Conversation from "../modals/Conversation.js";
import Message from "../modals/Message.js";
import { areFriends } from "./friendEvent.js";
import { PERMISSIONS } from "../rbac/permissions.js";
import { authorizeConversation } from "../rbac/rbacService.js";
import { ForbiddenError } from "../rbac/errors.js";

const idOf = (v: any) => (v?._id ?? v)?.toString();
const IMAGE_REGEX = /\.(jpe?g|png|gif|webp|heic)(\?.*)?$/i;

export function registerGroupEvents(io: SocketIOServer, socket: Socket) {
  const me = () => socket.data.userId as string;

  const notifyUpdated = (conversationId: string) =>
    io.to(conversationId).emit("conversationUpdated", {
      success: true,
      data: { conversationId },
    });

  // Mọi quyết định "được làm gì" đều đi qua RBAC (authorizeConversation),
  // không còn so sánh createdBy / admins rải rác trong từng handler.

  socket.on("getConversationInfo", async (data: { conversationId: string }) => {
    try {
      const auth = await authorizeConversation(
        data.conversationId,
        me(),
        PERMISSIONS.CONVERSATION_VIEW,
      );
      const conv: any = await Conversation.findById(data.conversationId)
        .populate({ path: "participants", select: "name avatar email" })
        .lean();
      const images = await Message.find({
        conversationId: data.conversationId,
        attachment: { $regex: IMAGE_REGEX },
      })
        .sort({ createdAt: -1 })
        .select("attachment createdAt")
        .lean();

      socket.emit("getConversationInfo", {
        success: true,
        data: {
          id: conv._id.toString(),
          type: conv.type,
          name: conv.name,
          avatar: conv.avatar,
          createdBy: idOf(conv.createdBy),
          admins: (conv.admins || []).map(idOf),
          // Mới (không ảnh hưởng client cũ): role & quyền của người đang xem,
          // để UI ẩn/hiện nút. Server vẫn kiểm quyền lại ở mỗi thao tác.
          myRole: auth.role,
          myPermissions: Array.from(auth.permissions),
          participants: conv.participants.map((p: any) => ({
            id: p._id.toString(),
            name: p.name,
            avatar: p.avatar,
            email: p.email,
          })),
          images: images.map((m: any) => ({
            id: m._id.toString(),
            url: m.attachment,
            createdAt: m.createdAt,
          })),
        },
      });
    } catch (error) {
      console.log("getConversationInfo error: ", error);
      socket.emit("getConversationInfo", {
        success: false,
        message: "Không thể tải thông tin",
      });
    }
  });

  socket.on(
    "removeMember",
    async (data: { conversationId: string; userId: string }) => {
      try {
        const auth = await authorizeConversation(
          data.conversationId,
          me(),
          PERMISSIONS.MEMBER_REMOVE,
        );
        if (auth.conv.type !== "group") throw new Error("Not a group");
        const target = String(data.userId);
        if (target === me()) throw new Error("User leaveGroup");
        if (!auth.roleOf(target)) throw new Error("Not a member");
        // Chỉ được xoá người có cấp THẤP HƠN mình:
        // Leader xoá được Admin/Member, Admin chỉ xoá được Member, không ai xoá được Leader.
        if (!auth.outranks(target)) throw new ForbiddenError();

        await Conversation.findByIdAndUpdate(data.conversationId, {
          $pull: { participants: target, admins: target },
        });
        io.to(`user:${target}`).emit("removedFromConversation", {
          success: true,
          data: { conversationId: data.conversationId },
        });
        io.in(`user:${target}`).socketsLeave(data.conversationId);
        notifyUpdated(data.conversationId);
        socket.emit("removeMember", { success: true });
      } catch (error) {
        console.log("removeMember error: ", error);
        socket.emit("removeMember", {
          success: false,
          message: "Bạn không có quyền thực hiện thao tác này",
        });
      }
    },
  );

  socket.on(
    "setAdmin",
    async (data: {
      conversationId: string;
      userId: string;
      isAdmin: boolean;
    }) => {
      try {
        const auth = await authorizeConversation(
          data.conversationId,
          me(),
          PERMISSIONS.MEMBER_SET_ADMIN,
        );
        if (auth.conv.type !== "group") throw new ForbiddenError();
        const target = String(data.userId);
        if (!auth.roleOf(target)) throw new Error("Not a member");
        if (!auth.outranks(target)) throw new Error("Leader is already top");

        await Conversation.findByIdAndUpdate(
          data.conversationId,
          data.isAdmin
            ? { $addToSet: { admins: target } }
            : { $pull: { admins: target } },
        );
        notifyUpdated(data.conversationId);
        socket.emit("setAdmin", { success: true });
      } catch (e) {
        console.log("setAdmin error:", e);
        socket.emit("setAdmin", {
          success: false,
          message: "Chỉ trưởng nhóm mới có quyền phân quyền",
        });
      }
    },
  );

  socket.on("leaveGroup", async (data: { conversationId: string }) => {
    try {
      const auth = await authorizeConversation(
        data.conversationId,
        me(),
        PERMISSIONS.GROUP_LEAVE,
      );
      const c = auth.conv;
      if (c.type !== "group") throw new Error("Not a group");
      const remaining = c.participants
        .map(idOf)
        .filter((p: string) => p !== me());

      if (remaining.length === 0) {
        await Message.deleteMany({ conversationId: data.conversationId });
        await Conversation.findByIdAndDelete(data.conversationId);
      } else {
        const update: any = { $pull: { participants: me() } };
        if (auth.role === "Leader") {
          // Trưởng nhóm rời: chuyển quyền cho admin còn lại, nếu không có thì thành viên đầu tiên.
          const adminIds = (c.admins || []).map(idOf);
          const newLeader =
            adminIds.find((a: string) => remaining.includes(a)) ?? remaining[0];
          update.$set = { createdBy: newLeader };
          update.$pullAll = { admins: [me(), newLeader] };
        } else {
          update.$pullAll = { admins: [me()] };
        }
        await Conversation.findByIdAndUpdate(data.conversationId, update);
        notifyUpdated(data.conversationId);
      }
      io.in(`user:${me()}`).socketsLeave(data.conversationId);
      socket.emit("leaveGroup", {
        success: true,
        data: { conversationId: data.conversationId },
      });
    } catch (e) {
      console.log("leaveGroup error:", e);
      socket.emit("leaveGroup", {
        success: false,
        message: "Không thể rời nhóm",
      });
    }
  });

  socket.on(
    "addMembers",
    async (data: { conversationId: string; userIds: string[] }) => {
      const fail = (message: string) => {
        socket.emit("addMembers", { success: false, message });
      };
      try {
        const auth = await authorizeConversation(
          data.conversationId,
          me(),
          PERMISSIONS.MEMBER_ADD,
        );
        const c = auth.conv;
        if (c.type !== "group") return fail("Đây không phải nhóm");

        const existing = new Set(c.participants.map(idOf));
        const ids = Array.from(
          new Set((data.userIds || []).map(String)),
        ).filter((id) => !existing.has(id));
        if (ids.length === 0) return fail("Không có thành viên mới để thêm");

        const ok = await Promise.all(ids.map((id) => areFriends(me(), id)));
        if (ok.some((v) => !v)) return fail("Chỉ có thể thêm bạn bè vào nhóm");

        await Conversation.findByIdAndUpdate(data.conversationId, {
          $addToSet: { participants: { $each: ids } },
        });

        ids.forEach((uid) => {
          io.in(`user:${uid}`).socketsJoin(data.conversationId);
          io.to(`user:${uid}`).emit("addedToConversation", {
            success: true,
            data: { conversationId: data.conversationId },
          });
        });
        notifyUpdated(data.conversationId);

        socket.emit("addMembers", {
          success: true,
          data: { added: ids.length },
        });
      } catch (error: any) {
        console.log("addMembers error:", error);
        fail(
          error instanceof ForbiddenError
            ? "Bạn không có quyền thêm thành viên"
            : "Không thể thêm thành viên",
        );
      }
    },
  );
}
