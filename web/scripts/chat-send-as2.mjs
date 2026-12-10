import { io } from "socket.io-client";

const API = "http://localhost:3001";

const decode = (token) =>
  JSON.parse(
    Buffer.from(token.split(".")[1], "base64url").toString("utf8"),
  );

async function login(email, password) {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!data.token) throw new Error("login failed");
  return data.token;
}

function connect(token) {
  return new Promise((resolve, reject) => {
    const s = io(API, { auth: { token }, transports: ["websocket"] });
    s.on("connect", () => resolve(s));
    s.on("connect_error", reject);
  });
}

function once(s, event, timeout = 8000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      s.off(event, handler);
      reject(new Error(`timeout ${event}`));
    }, timeout);
    const handler = (res) => {
      clearTimeout(timer);
      s.off(event, handler);
      resolve(res);
    };
    s.on(event, handler);
  });
}

function req(s, event, payload, timeout = 8000) {
  const promise = once(s, event, timeout);
  s.emit(event, payload);
  return promise;
}

const token = await login("webtest2@tami.dev", "123456");
const me = decode(token).user;
const socket = await connect(token);

const convs = await req(socket, "getConversations");
const conv = convs.data?.find(
  (c) =>
    c.type === "direct" &&
    c.participants?.some((p) => p.email === "webtest@tami.dev"),
);
if (!conv) throw new Error("direct conversation not found");

const res = await req(socket, "newMessage", {
  conversationId: conv._id,
  sender: { id: me.id, name: me.name, avatar: me.avatar },
  content: "Tin nhắn realtime từ Web Test 2 🚀",
  attachment: null,
});

console.log(
  JSON.stringify({
    conversationId: conv._id,
    message: res.data,
  }),
);

setTimeout(() => {
  socket.disconnect();
  process.exit(0);
}, 300);
