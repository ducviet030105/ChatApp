import type { Socket, Server as SocketIOServer } from "socket.io";
import User from "../modals/User.js";
import { generateToken } from "../utils/token.js";

export function registerUserEvents(io: SocketIOServer, socket: Socket) {
  socket.on("testSocket", (data) => {
    socket.emit("testSocket", {
      message: "Kết nối thời gian thực thành công!",
    });
  });

  socket.on(
    "updateProfile",
    async (data: { name: string; avatar?: string }) => {
      try {
        const userId = socket.data.userId;

        const updatedUser = await User.findByIdAndUpdate(
          userId,
          { name: data.name, avatar: data.avatar },
          { new: true },
        );

        if (!updatedUser) {
          return socket.emit("updateProfile", {
            success: false,
            message: "Không tìm thấy người dùng",
          });
        }

        const newToken = generateToken(updatedUser);

        socket.emit("updateProfile", {
          success: true,
          data: { token: newToken },
          message: "Cập nhật thông tin cá nhân thành công",
        });
      } catch (error) {
        console.error("Lỗi khi cập nhật thông tin cá nhân:", error);

        socket.emit("updateProfile", {
          success: false,
          message: "Không thể cập nhật thông tin cá nhân",
        });
      }
    },
  );

  socket.on("getContacts", async () => {
    try {
      const currentUserId = socket.data.userId;

      if (!currentUserId) {
        socket.emit("getContacts", {
          success: false,
          message: "Bạn chưa được xác thực",
        });
        return;
      }

      const users = await User.find(
        { _id: { $ne: currentUserId } },
        { password: 0 },
      ).lean();

      const contacts = users.map((user) => ({
        id: user._id.toString(),
        name: user.name,
        avatar: user.avatar || "",
        email: user.email,
      }));

      socket.emit("getContacts", {
        success: true,
        data: contacts,
      });
    } catch (error) {
      console.error("Lỗi khi lấy danh sách liên hệ:", error);

      socket.emit("getContacts", {
        success: false,
        message: "Không thể tải danh sách liên hệ",
      });
    }
  });

  return io;
}
