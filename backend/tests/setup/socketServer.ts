import http from "node:http";
import type { AddressInfo } from "node:net";
import { io as ioc, type Socket as ClientSocket } from "socket.io-client";
import type { Server as SocketIOServer } from "socket.io";
import Conversation from "../../src/modals/Conversation.js";
import { initializeSocket } from "../../src/socket/socket.js";
import type { TestUser } from "./factories.js";

export interface SocketTestServer {
  io: SocketIOServer;
  url: string;
  /** Kết nối client với token của user; đợi server join xong các room hội thoại. */
  connect(user: TestUser | string): Promise<ClientSocket>;
  /** Thử kết nối, trả về thông báo lỗi nếu bị middleware từ chối. */
  connectExpectError(auth: Record<string, unknown>): Promise<string>;
  close(): Promise<void>;
}

export async function startSocketServer(): Promise<SocketTestServer> {
  const httpServer = http.createServer();
  const io = initializeSocket(httpServer);
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const url = `http://localhost:${(httpServer.address() as AddressInfo).port}`;
  const clients: ClientSocket[] = [];

  const newClient = (auth: Record<string, unknown>) => {
    const c = ioc(url, {
      auth,
      transports: ["websocket"],
      forceNew: true,
      reconnection: false,
    });
    clients.push(c);
    return c;
  };

  return {
    io,
    url,

    async connect(user) {
      const token = typeof user === "string" ? user : user.token;
      const client = newClient({ token });
      await new Promise<void>((resolve, reject) => {
        client.once("connect", () => resolve());
        client.once("connect_error", (e) => reject(e));
      });

      // server join room bất đồng bộ sau khi connect → đợi cho tới khi xong
      if (typeof user !== "string") {
        const convs = await Conversation.find({ participants: user.id }).select("_id");
        const expected = convs.map((c) => c._id.toString());
        const deadline = Date.now() + 3000;
        while (Date.now() < deadline) {
          const rooms = io.sockets.sockets.get(client.id!)?.rooms;
          if (rooms && expected.every((id) => rooms.has(id))) break;
          await new Promise((r) => setTimeout(r, 10));
        }
      }
      return client;
    },

    async connectExpectError(auth) {
      const client = newClient(auth);
      return new Promise<string>((resolve, reject) => {
        client.once("connect", () => reject(new Error("Đáng lẽ phải bị từ chối")));
        client.once("connect_error", (e) => resolve(e.message));
      });
    },

    async close() {
      clients.forEach((c) => c.disconnect());
      await io.close();
    },
  };
}

/** Gửi event và đợi event cùng tên server trả về (server dùng pattern này). */
export function emitAwait<T = any>(
  client: ClientSocket,
  event: string,
  payload?: unknown,
  timeout = 3000,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      client.off(event, handler);
      reject(new Error(`Timeout: không nhận được event "${event}"`));
    }, timeout);
    const handler = (data: T) => {
      clearTimeout(timer);
      resolve(data);
    };
    client.once(event, handler);
    client.emit(event, payload);
  });
}

/** Gửi event có callback ack của Socket.IO (dùng cho signaling cuộc gọi). */
export function emitAck<T = any>(
  client: ClientSocket,
  event: string,
  payload?: unknown,
  timeout = 3000,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout: không nhận được ack cho "${event}"`));
    }, timeout);
    client.emit(event, payload, (res: T) => {
      clearTimeout(timer);
      resolve(res);
    });
  });
}

/** Đợi 1 event (đăng ký listener TRƯỚC khi hành động gây ra event). */
export function waitFor<T = any>(client: ClientSocket, event: string, timeout = 3000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      client.off(event, handler);
      reject(new Error(`Timeout: không nhận được event "${event}"`));
    }, timeout);
    const handler = (data: T) => {
      clearTimeout(timer);
      resolve(data);
    };
    client.once(event, handler);
  });
}

/** Khẳng định client KHÔNG nhận event trong khoảng thời gian ngắn. */
export function expectNoEvent(client: ClientSocket, event: string, ms = 300): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const handler = () => {
      clearTimeout(timer);
      reject(new Error(`Không được nhận event "${event}" nhưng đã nhận`));
    };
    const timer = setTimeout(() => {
      client.off(event, handler);
      resolve();
    }, ms);
    client.once(event, handler);
  });
}
