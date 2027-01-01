import dotenv from "dotenv";
import { Server as SocketIOServer, type Socket } from "socket.io";
import jwt from "jsonwebtoken";
import { registerUserEvents } from "./UserEvent.js";
import { registerChatEvents } from "./chatEvent.js";
import Conversation from "../modals/Conversation.js";
import { registerFriendEvents } from "./friendEvent.js";
import { registerGroupEvents } from "./groupEvent.js";
import {
  notifyCallsOnUserOnline,
  registerCallEvents,
} from "./callEvent.js";

dotenv.config();

export function initializeSocket(server: any): SocketIOServer {
  const io = new SocketIOServer(server, {
    cors: {
      origin: "*",
    },
  });

  io.use((socket: Socket, next) => {
    const token = socket.handshake.auth.token;

    if (!token) {
      return next(new Error("Xác thực thất bại: Không tìm thấy token"));
    }

    jwt.verify(
      token,
      process.env.JWT_SECRET as string,
      (err: any, decode: any) => {
        if (err) {
          return next(new Error("Xác thực thất bại: Token không hợp lệ"));
        }

        const userData = decode.user;

        socket.data = {
          ...userData,
          userId: userData.id,
        };

        next();
      },
    );
  });


  io.on("connection", async (socket: Socket) => {
    const userId = socket.data.userId;

    console.log(
      `Người dùng đã kết nối: ${userId}, tên người dùng: ${socket.data.name}`,
    );

    registerUserEvents(io, socket);
    registerChatEvents(io, socket);
    registerFriendEvents(io, socket);
    registerGroupEvents(io, socket);
    registerCallEvents(io, socket);

    // Phòng riêng của user: các handler dùng `user:<id>` để gửi sự kiện cá nhân và
    // để cưỡng chế rời phòng chat khi bị xoá khỏi nhóm (socketsLeave). Trước đây
    // không socket nào join phòng này nên người bị xoá vẫn nhận được tin realtime.
    socket.join(`user:${userId}`);
    notifyCallsOnUserOnline(io, userId);

    try {
      const conversations = await Conversation.find({
        participants: userId,
      }).select("_id");

      conversations.forEach((conversation) => {
        socket.join(conversation._id.toString());
      });
    } catch (error: any) {
      console.error("Lỗi khi tham gia các phòng trò chuyện:", error);
    }

    socket.on("disconnect", () => {
      console.log(`Người dùng đã ngắt kết nối: ${userId}`);
    });
  });

  return io;
}
