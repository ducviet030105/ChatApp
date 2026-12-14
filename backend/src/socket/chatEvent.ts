import type { Socket, Server as SocketIOServer } from "socket.io";
import Conversation from "../modals/Conversation.js";
import Message from "../modals/Message.js";
import User from "../modals/User.js";
import { PERMISSIONS } from "../rbac/permissions.js";
import { authorizeConversation } from "../rbac/rbacService.js";
import { ForbiddenError } from "../rbac/errors.js";
import { areFriends } from "./friendEvent.js";

export function registerChatEvents(io: SocketIOServer, socket: Socket) {
  socket.on("newConversation", async (data) => {
    console.log("Sự kiện tạo cuộc trò chuyện mới:", data);

    try {
      const creator = socket.data.userId as string;
      if (data?.type !== "direct" && data?.type !== "group") {
        throw new Error("Invalid conversation type");
      }
      // Người tạo luôn là thành viên; không tin hoàn toàn danh sách client gửi lên.
      const participants: string[] = Array.from(
        new Set([creator, ...(data.participants || []).map(String)]),
      );
      if (data.type === "direct" && participants.length !== 2) {
        throw new ForbiddenError("Direct conversation needs exactly 2 users");
      }
      if (data.type === "group") {
        if (participants.length < 2) throw new Error("Group needs members");
        // Giống addMembers: chỉ được kéo BẠN BÈ vào nhóm.
        const others = participants.filter((id) => id !== creator);
        const ok = await Promise.all(others.map((id) => areFriends(creator, id)));
        if (ok.some((v) => !v)) {
          throw new ForbiddenError("Chỉ có thể thêm bạn bè vào nhóm");
        }
      }

      if (data.type == "direct") {
        const existingConversation = await Conversation.findOne({
          type: "direct",
          participants: { $all: participants, $size: 2 },
        })
          .populate({
            path: "participants",
            select: "name avatar email",
          })
          .lean();

        if (existingConversation) {
          socket.emit("newConversation", {
            success: true,
            data: { ...existingConversation, isNew: false },
          });
          return;
        }
      }

      // createdBy = người tạo -> role Leader trong nhóm (xem rbacCore.resolveConversationRole)
      const conversation = await Conversation.create({
        type: data.type,
        participants,
        name: data.name || "",
        avatar: data.avatar || "",
        createdBy: creator,
        admins: [],
      });

      const connectedSockets = Array.from(io.sockets.sockets.values()).filter(
        (s) => participants.includes(s.data.userId),
      );

      connectedSockets.forEach((participantSocket) => {
        participantSocket.join(conversation._id.toString());
      });

      const populatedConversation = await Conversation.findById(
        conversation._id,
      )
        .populate({
          path: "participants",
          select: "name avatar email",
        })
        .lean();

      if (!populatedConversation) {
        throw new Error("Không thể lấy thông tin cuộc trò chuyện");
      }

      io.to(conversation._id.toString()).emit("newConversation", {
        success: true,
        data: { ...populatedConversation, isNew: true },
      });
    } catch (error) {
      console.error("Lỗi khi tạo cuộc trò chuyện:", error);

      socket.emit("newConversation", {
        success: false,
        message:
          error instanceof ForbiddenError
            ? error.message
            : "Không thể tạo cuộc trò chuyện",
      });
    }
  });

  socket.on("getConversations", async () => {
    try {
      const userId = socket.data.userId;

      if (!userId) {
        socket.emit("getConversations", {
          success: false,
          message: "Bạn chưa được xác thực",
        });
        return;
      }

      const conversations = await Conversation.find({
        participants: userId,
      })
        .sort({ updatedAt: -1 })
        .populate({
          path: "lastMessage",
          select: "content senderId attachment createAt deleted",
        })
        .populate({
          path: "participants",
          select: "name avatar email",
        })
        .lean();

      socket.emit("getConversations", {
        success: true,
        data: conversations,
      });
    } catch (error) {
      console.error("Lỗi khi lấy danh sách cuộc trò chuyện:", error);

      socket.emit("getConversations", {
        success: false,
        message: "Không thể tải danh sách cuộc trò chuyện",
      });
    }
  });

  socket.on("newMessage", async (data) => {
    try {
      // Người gửi LUÔN lấy từ token đã xác thực, không tin data.sender từ client
      // (tránh giả mạo người gửi), và phải có quyền message.send trong cuộc trò chuyện.
      const senderId = socket.data.userId as string;
      await authorizeConversation(
        data.conversationId,
        senderId,
        PERMISSIONS.MESSAGE_SEND,
      );
      const senderDoc: any = await User.findById(senderId)
        .select("name avatar")
        .lean();

      const message = await Message.create({
        conversationId: data.conversationId,
        senderId,
        content: data.content,
        attachment: data.attachment,
      });

      io.to(data.conversationId).emit("newMessage", {
        success: true,
        data: {
          id: message._id,
          content: data.content,
          sender: {
            id: senderId,
            name: senderDoc?.name ?? socket.data.name,
            avatar: senderDoc?.avatar ?? socket.data.avatar,
          },
          attachment: data.attachment,
          createdAt: new Date().toISOString(),
          conversationId: data.conversationId,
        },
      });

      await Conversation.findByIdAndUpdate(data.conversationId, {
        lastMessage: message._id,
        updatedAt: new Date(),
      });
    } catch (error) {
      console.error("Lỗi khi gửi tin nhắn:", error);

      socket.emit("newMessage", {
        success: false,
        message: "Không thể gửi tin nhắn",
      });
    }
  });

  socket.on("getMessages", async (data: { conversationId: string }) => {
    try {
      await authorizeConversation(
        data.conversationId,
        socket.data.userId,
        PERMISSIONS.MESSAGE_READ,
      );
      const messages = await Message.find({
        conversationId: data.conversationId,
      })
        .sort({ createdAt: -1 })
        .populate<{ senderId: { _id: string; name: string; avatar: string } }>({
          path: "senderId",
          select: "name avatar",
        })
        .lean();

      const messageWithSender = messages.map((message) => {
        return {
          ...message,
          id: message._id,
          sender: {
            id: message.senderId._id,
            name: message.senderId.name,
            avatar: message.senderId.avatar,
          },
        };
      });

      socket.emit("getMessages", {
        success: true,
        data: messageWithSender,
      });
    } catch (error) {
      console.error("Lỗi khi lấy danh sách tin nhắn:", error);

      socket.emit("getMessages", {
        success: false,
        message: "Không thể tải danh sách tin nhắn",
      });
    }
  });
  socket.on("deleteMessage", async (data: { messageId: string }) => {
    try {
      const msg = await Message.findById(data?.messageId);
      if (!msg) throw new Error("Not found");
      // RBAC: còn là thành viên & có quyền thu hồi tin của mình ...
      await authorizeConversation(
        msg.conversationId.toString(),
        socket.data.userId,
        PERMISSIONS.MESSAGE_DELETE_OWN,
      );
      // ... + kiểm tra mức bản ghi (row-level): chỉ thu hồi tin do CHÍNH MÌNH gửi.
      if (msg.senderId.toString() !== socket.data.userId)
        throw new ForbiddenError();

      msg.deleted = true;
      msg.content = "";
      msg.attachment = null;
      await msg.save();

      const conv = await Conversation.findById(msg.conversationId).select(
        "participants",
      );
      const payload = {
        success: true,
        data: {
          messageId: msg._id.toString(),
          conversationId: msg.conversationId.toString(),
        },
      };
      conv?.participants.forEach((p: any) => {
        io.to(`user:${p.toString()}`).emit("messageDeleted", payload);
      });
      socket.emit("deleteMessage", payload);
    } catch (error) {
      console.log("deleteMessage error:", error);
      socket.emit("deleteMessage", {
        success: false,
        message: "Không thể thu hồi tin nhắn",
      });
    }
  });
}
