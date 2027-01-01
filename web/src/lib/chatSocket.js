import { io } from "socket.io-client";

const SOCKET_URL = (
  import.meta.env.VITE_SOCKET_URL ||
  import.meta.env.VITE_API_URL ||
  "http://localhost:3001"
).replace(/\/$/, "");

let socket = null;

export { SOCKET_URL };

export function getSocket() {
  return socket;
}

export function connectSocket(token) {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }

  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ["websocket"],
    autoConnect: true,
  });

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
}

export function emit(event, payload) {
  if (!socket?.connected) return false;
  socket.emit(event, payload);
  return true;
}

/** Gửi event kèm callback ack của Socket.IO (dùng cho signaling cuộc gọi). */
export function emitWithAck(event, payload, timeout = 8000) {
  return new Promise((resolve, reject) => {
    const s = socket;
    if (!s?.connected) {
      reject(new Error("Socket chưa kết nối"));
      return;
    }

    let done = false;
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      reject(new Error("Hết thời gian chờ phản hồi"));
    }, timeout);

    s.emit(event, payload, (res) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (res?.success === false) {
        reject(new Error(res.message || "Yêu cầu thất bại"));
        return;
      }
      resolve(res);
    });
  });
}

function requestOnce(event, payload, timeout) {
  return new Promise((resolve, reject) => {
    const s = socket;
    if (!s) {
      reject(new Error("Socket chưa kết nối"));
      return;
    }

    let done = false;
    const cleanup = () => {
      clearTimeout(timer);
      s.off(event, handler);
    };
    const handler = (res) => {
      if (done) return;
      done = true;
      cleanup();
      if (res?.success === false) {
        reject(new Error(res.message || "Yêu cầu thất bại"));
        return;
      }
      resolve(res);
    };
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      cleanup();
      reject(new Error("Hết thời gian chờ phản hồi"));
    }, timeout);

    s.on(event, handler);
    s.emit(event, payload);
  });
}

const pendingByEvent = new Map();

/**
 * Gửi 1 event và chờ phản hồi cùng tên event (backend TaMi dùng chung tên).
 * Các request cùng event được xếp hàng để response không bị nhầm handler.
 */
export function request(event, payload, timeout = 12000) {
  const previous = pendingByEvent.get(event) || Promise.resolve();
  const current = previous.then(
    () => requestOnce(event, payload, timeout),
    () => requestOnce(event, payload, timeout),
  );
  const tracked = current.finally(() => {
    if (pendingByEvent.get(event) === tracked) pendingByEvent.delete(event);
  });
  pendingByEvent.set(event, tracked);
  return tracked;
}
