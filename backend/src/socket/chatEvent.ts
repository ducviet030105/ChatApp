import type { Socket, Server as SocketIOServer } from "socket.io";
import Conversation from "../modals/Conversation.js";
import Message from "../modals/Message.js";

export function registerChatEvents(io: SocketIOServer, socket: Socket) {
  socket.on("newConversation", async (data) => {
    console.log("Sự kiện tạo cuộc trò chuyện mới:", data);

    try {
      if (data.type == "direct") {
        const existingConversation = await Conversation.findOne({
          type: "direct",
          participants: { $all: data.participants, $size: 2 },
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

      const conversation = await Conversation.create({
        type: data.type,
        participants: data.participants,
        name: data.name || "",
        avatar: data.avatar || "",
        createdBy: socket.data.userId,
        admins: [],
      });

      const connectedSockets = Array.from(io.sockets.sockets.values()).filter(
        (s) => data.participants.includes(s.data.userId),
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
        message: "Không thể tạo cuộc trò chuyện",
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
      const message = await Message.create({
        conversationId: data.conversationId,
        senderId: data.sender.id,
        content: data.content,
        attachment: data.attachment,
      });

      io.to(data.conversationId).emit("newMessage", {
        success: true,
        data: {
          id: message._id,
          content: data.content,
          sender: {
            id: data.sender.id,
            name: data.sender.name,
            avatar: data.sender.avatar,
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
      if (msg.senderId.toString() !== socket.data.userId)
        throw new Error("Forbidden");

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
