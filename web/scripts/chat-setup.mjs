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
  if (!data.token) {
    throw new Error(`login ${email} failed: ${JSON.stringify(data)}`);
  }
  return data.token;
}

function connect(token) {
  return new Promise((resolve, reject) => {
    const s = io(API, {
      auth: { token },
      transports: ["websocket"],
    });
    s.on("connect", () => resolve(s));
    s.on("connect_error", (err) => reject(err));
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

const log = (...args) => console.log(...args);

const t1 = await login("webtest@tami.dev", "123456");
const t2 = await login("webtest2@tami.dev", "123456");
const u1 = decode(t1).user;
const u2 = decode(t2).user;

log("users", {
  u1: { id: u1.id, name: u1.name },
  u2: { id: u2.id, name: u2.name },
});

const s1 = await connect(t1);
const s2 = await connect(t2);
log("connected", s1.id, s2.id);

const search = await req(s1, "searchUserByEmail", {
  email: "webtest2@tami.dev",
});
log("search status:", search.data?.status);

if (search.data?.status === "none") {
  const receivedPromise = once(s2, "friendRequestReceived", 2500)
    .then(() => "USER_ROOM_OK")
    .catch(() => "USER_ROOM_MISSING");

  const sent = await req(s1, "sendFriendRequest", {
    userId: u2.id,
  });
  log("sendFriendRequest", JSON.stringify(sent));

  const roomCheck = await receivedPromise;
  log("friendRequestReceived:", roomCheck);

  const requests = await req(s2, "getFriendRequests");
  const target = requests.data?.find(
    (r) => r.user?.email === "webtest@tami.dev",
  );
  if (target) {
    const responded = await req(s2, "respondFriendRequest", {
      requestId: target.requestId,
      accept: true,
    });
    log("respondFriendRequest", JSON.stringify(responded));
  }
} else if (search.data?.status === "received") {
  const requests = await req(s2, "getFriendRequests");
  const target = requests.data?.find(
    (r) => r.user?.email === "webtest@tami.dev",
  );
  if (target) {
    const responded = await req(s2, "respondFriendRequest", {
      requestId: target.requestId,
      accept: true,
    });
    log("respondFriendRequest", JSON.stringify(responded));
  }
} else {
  log("already friends, skip request flow");
}

const friends = await req(s1, "getFriends");
log(
  "friends:",
  friends.data?.map((f) => f.email),
);

const convRes = await req(s1, "newConversation", {
  type: "direct",
  participants: [u1.id, u2.id],
  name: "",
  avatar: "",
});
const cid = convRes.data?._id;
log("direct conversation:", cid, "isNew:", convRes.data?.isNew);

const image =
  "https://res.cloudinary.com/demo/image/upload/sample.jpg";

const send = (s, sender, content, attachment = null) =>
  req(s, "newMessage", {
    conversationId: cid,
    sender: {
      id: sender.id,
      name: sender.name,
      avatar: sender.avatar,
    },
    content,
    attachment,
  });

await send(s1, u1, "Xin chào! Đây là tin nhắn đầu tiên từ web.");
await new Promise((r) => setTimeout(r, 150));
await send(s2, u2, "Chào cậu 👋 Mình thấy tin nhắn rồi.");
await new Promise((r) => setTimeout(r, 150));
await send(s1, u1, "Gửi cậu tấm ảnh nè", image);
log("sent 3 direct messages");

const messages = await req(s1, "getMessages", {
  conversationId: cid,
});
log("messages count:", messages.data?.length);

const groupRes = await req(s1, "newConversation", {
  type: "group",
  participants: [u1.id, u2.id],
  name: "Nhóm test web",
  avatar: image,
});
const gid = groupRes.data?._id;
log("group conversation:", gid);

await req(s1, "newMessage", {
  conversationId: gid,
  sender: {
    id: u1.id,
    name: u1.name,
    avatar: u1.avatar,
  },
  content: "Chào cả nhà! Đây là nhóm test.",
  attachment: null,
});

const info = await req(s1, "getConversationInfo", {
  conversationId: gid,
});
log("group info:", {
  id: info.data?.id,
  name: info.data?.name,
  members: info.data?.participants?.length,
  leader: info.data?.createdBy,
  images: info.data?.images?.length,
});

const convs = await req(s1, "getConversations");
log(
  "conversations:",
  convs.data?.map((c) => ({
    id: c._id,
    type: c.type,
    name: c.name,
    last: c.lastMessage?.content,
    at: c.lastMessage?.createdAt,
  })),
);

s1.disconnect();
s2.disconnect();
process.exit(0);
