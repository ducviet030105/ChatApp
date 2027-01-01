import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "./authStore";
import { ChatContext } from "./chatStore";
import {
  connectSocket,
  disconnectSocket,
  emit,
  emitWithAck,
  getSocket,
  request,
} from "../lib/chatSocket";
import {
  getCallSession,
  isTerminalCallStatus,
  markCallState,
} from "../lib/callState";
import { idOf, isImageUrl, parseCallMessage } from "../lib/utils";
import {
  getNotifyPrefs,
  playNotificationSound,
  setUnreadTitle,
  showBrowserNotification,
} from "../lib/notify";

const activityTime = (c) =>
  new Date(
    c?.lastMessage?.createdAt ?? c?.updatedAt ?? c?.createdAt ?? 0,
  ).getTime();

const sortByRecent = (list) =>
  [...list].sort((a, b) => activityTime(b) - activityTime(a));

const GOOGLE_NOTICE =
  "Không thể khởi tạo phiên chat TaMi. " +
  "Vui lòng đăng nhập lại để tiếp tục.";

function markActiveCallState(url, state) {
  if (!url || !state) return;
  const existing = getCallSession({ url });
  if (existing && isTerminalCallStatus(existing.status)) return;
  markCallState(url, state);
}

const messagePreview = (msg) => {
  const call = parseCallMessage(msg?.content);
  if (call) return call.video ? "Cuộc gọi video" : "Cuộc gọi thoại";
  const content = String(msg?.content || "").trim();
  if (content) return content;
  const attachment = msg?.attachment || "";
  if (attachment) {
    return isImageUrl(attachment) ? "Đã gửi một ảnh" : "Đã gửi một tệp";
  }
  return "Tin nhắn mới";
};

export function ChatProvider({ children }) {
  const { isSignedIn, isJwt, getToken, user, updateToken } = useAuth();

  const [connected, setConnected] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState([]);
  const [messagesByConv, setMessagesByConv] = useState({});
  const [messagesLoading, setMessagesLoading] = useState({});
  const [friendStatuses, setFriendStatuses] = useState({});
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [chatError, setChatError] = useState("");
  const [conversationVersion, setConversationVersion] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [unreadByConv, setUnreadByConv] = useState({});
  const [incomingCall, setIncomingCall] = useState(null);
  const incomingCallRef = useRef(null);

  const callListenersRef = useRef(new Set());
  const emitCallEvent = useCallback((event) => {
    callListenersRef.current.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // Một listener lỗi không được làm hỏng luồng socket
      }
    });
  }, []);

  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Luôn giữ danh sách mới nhất để tái dùng hội thoại 1-1 đã tồn tại
  const conversationsRef = useRef(conversations);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  // Những hội thoại đã từng tải tin nhắn (tránh fetch lại vô hạn)
  const loadedRef = useRef(new Set());

  // Hội thoại đang mở + các id lời mời kết bạn đã biết (để phát hiện lời mời mới)
  const activeConvRef = useRef("");
  const knownRequestIdsRef = useRef(new Set());
  const requestsInitRef = useRef(false);
  const requestsSigRef = useRef("");
  // Những user đang được hủy kết bạn: tạm dừng poll trạng thái để UI
  // không nhảy về "friend" trong lúc server đang xử lý.
  const unfriendPendingRef = useRef(new Set());

  const getTokenRef = useRef(getToken);
  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  const bumpConversationVersion = useCallback(
    () => setConversationVersion((v) => v + 1),
    [],
  );

  // Đánh dấu 1 tin nhắn đã bị thu hồi (đồng bộ state tin nhắn + preview hội thoại)
  const markMessageDeleted = useCallback((messageId, conversationId) => {
    const mid = idOf(messageId);
    if (!mid) return;
    const targetCid = conversationId ? idOf(conversationId) : "";

    setMessagesByConv((prev) => {
      let changed = false;
      const next = {};
      Object.entries(prev).forEach(([cid, list]) => {
        if (targetCid && cid !== targetCid) {
          next[cid] = list;
          return;
        }
        next[cid] = list.map((m) => {
          if (idOf(m.id) !== mid) return m;
          changed = true;
          return { ...m, deleted: true, content: "", attachment: null };
        });
      });
      return changed ? next : prev;
    });

    setConversations((prev) =>
      prev.map((c) => {
        const lm = c?.lastMessage;
        if (idOf(lm?.id ?? lm?._id) !== mid) return c;
        return {
          ...c,
          lastMessage: { ...lm, content: "", attachment: null, deleted: true },
        };
      }),
    );
  }, []);

  // Thông báo nổi cho tin nhắn mới / lời mời kết bạn
  const pushNotification = useCallback((notif) => {
    // Người dùng đã tắt thông báo trong Cài đặt
    if (!getNotifyPrefs().notifications) return;

    const id = `n-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const item = { id, ...notif };
    setNotifications((prev) => [...prev.slice(-3), item]);
    playNotificationSound();

    if (typeof document !== "undefined") {
      const away = document.hidden || !document.hasFocus();
      if (away) {
        showBrowserNotification({
          title: item.title,
          body: item.body,
          tag: item.conversationId || item.requestId || "tami",
          onClick: item.onClick,
        });
      }
    }

    window.setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 8000);
  }, []);

  const dismissNotification = useCallback((id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const markConversationRead = useCallback((conversationId) => {
    const cid = idOf(conversationId);
    if (!cid) return;
    setUnreadByConv((prev) => {
      if (!prev[cid]) return prev;
      const next = { ...prev };
      delete next[cid];
      return next;
    });
  }, []);

  // ChatPage gọi mỗi khi đổi hội thoại đang mở
  const setActiveConversation = useCallback(
    (conversationId) => {
      const cid = idOf(conversationId);
      activeConvRef.current = cid;
      if (cid) markConversationRead(cid);
    },
    [markConversationRead],
  );

  const bumpUnread = useCallback((cid) => {
    if (!cid) return;
    setUnreadByConv((prev) => ({
      ...prev,
      [cid]: (prev[cid] || 0) + 1,
    }));
  }, []);

  const unreadTotal = useMemo(
    () =>
      Object.values(unreadByConv).reduce(
        (sum, n) => sum + (Number(n) || 0),
        0,
      ),
    [unreadByConv],
  );

  // Tiêu đề tab hiển thị số tin chưa đọc
  useEffect(() => {
    setUnreadTitle(unreadTotal);
  }, [unreadTotal]);

  // Quay lại tab đang mở hội thoại nào thì coi như đã đọc hội thoại đó
  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const onVisible = () => {
      if (!document.hidden) markConversationRead(activeConvRef.current);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () =>
      document.removeEventListener("visibilitychange", onVisible);
  }, [markConversationRead]);

  const refreshConversations = useCallback(async () => {
    if (!getSocket()) {
      setLoadingConversations(false);
      return;
    }
    try {
      const res = await request("getConversations");
      setConversations(
        sortByRecent(Array.isArray(res.data) ? res.data : []),
      );
      setChatError("");
    } catch (err) {
      setChatError(err?.message || "Không tải được danh sách hội thoại");
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  const refreshFriends = useCallback(async () => {
    if (!getSocket()) return;
    try {
      const res = await request("getFriends");
      setFriends(Array.isArray(res.data) ? res.data : []);
    } catch {
      // im lặng, UI sẽ hiển thị danh sách rỗng
    }
  }, []);

  const refreshRequests = useCallback(async () => {
    if (!getSocket()) return;
    try {
      const res = await request("getFriendRequests");
      const list = Array.isArray(res.data) ? res.data : [];
      const ids = list
        .map((r) => idOf(r.requestId))
        .filter(Boolean);

      // Lần tải đầu tiên chỉ ghi nhận, không báo cho lời mời đã có sẵn
      if (requestsInitRef.current) {
        const known = knownRequestIdsRef.current;
        list.forEach((r) => {
          const rid = idOf(r.requestId);
          if (!rid || known.has(rid)) return;
          pushNotification({
            type: "friend_request",
            requestId: rid,
            title: r.user?.name || "Lời mời kết bạn",
            body: "đã gửi lời mời kết bạn cho bạn",
            avatar: r.user?.avatar || "",
            onClick: () => {
              window.dispatchEvent(new CustomEvent("tami:open-friends"));
            },
          });
        });
      }
      knownRequestIdsRef.current = new Set(ids);
      requestsInitRef.current = true;

      const sig = ids.join(",");
      if (sig !== requestsSigRef.current) {
        requestsSigRef.current = sig;
        setRequests(list);
      }
    } catch {
      // im lặng
    }
  }, [pushNotification]);

  // Kết nối socket + đăng ký các event realtime
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect --
       Đồng bộ state phiên chat với trạng thái đăng nhập (đăng xuất hoặc
       chưa có JWT) là chủ ý, không phải cascading render. */
    if (!isSignedIn) {
      disconnectSocket();
      loadedRef.current.clear();
      setConnected(false);
      setConversations([]);
      setFriends([]);
      setRequests([]);
      setMessagesByConv({});
      setMessagesLoading({});
      setFriendStatuses({});
      setNotifications([]);
      setUnreadByConv({});
      incomingCallRef.current = null;
      setIncomingCall(null);
      activeConvRef.current = "";
      knownRequestIdsRef.current = new Set();
      requestsInitRef.current = false;
      requestsSigRef.current = "";
      setLoadingConversations(false);
      setChatError("");
      return;
    }

    if (!isJwt) {
      disconnectSocket();
      setConnected(false);
      setLoadingConversations(false);
      setChatError(GOOGLE_NOTICE);
      return;
    }
    /* eslint-enable react-hooks/set-state-in-effect */

    let cancelled = false;
    let socket = null;
    let poll = null;

    (async () => {
      const token = await getTokenRef.current();
      if (cancelled) return;
      if (!token) {
        setLoadingConversations(false);
        setChatError("Không lấy được phiên đăng nhập");
        return;
      }

      socket = connectSocket(token);

      const onConnect = () => {
        setConnected(true);
        setChatError("");
        refreshConversations();
        refreshFriends();
        refreshRequests();
      };
      const onDisconnect = () => {
        setConnected(false);
        setLoadingConversations(false);
      };
      const onConnectError = (err) => {
        setConnected(false);
        setLoadingConversations(false);
        setChatError(err?.message || "Không thể kết nối realtime");
      };

      const onNewConversation = (res) => {
        if (!res?.success || !res.data) return;
        const conv = res.data;
        const cid = idOf(conv._id);
        setConversations((prev) => {
          const exists = prev.some((c) => idOf(c._id) === cid);
          const next = exists
            ? prev.map((c) =>
                idOf(c._id) === cid ? { ...c, ...conv } : c,
              )
            : [conv, ...prev];
          return sortByRecent(next);
        });
        bumpConversationVersion();
      };

      const onNewMessage = (res) => {
        if (!res?.success || !res.data) return;
        const msg = res.data;
        const cid = idOf(msg.conversationId);
        if (!cid) return;

        const exists = conversationsRef.current.some(
          (c) => idOf(c._id) === cid,
        );

        setMessagesByConv((prev) => {
          const list = Array.isArray(prev[cid]) ? prev[cid] : [];
          if (list.some((m) => idOf(m.id) === idOf(msg.id))) return prev;
          return { ...prev, [cid]: [...list, msg] };
        });

        setConversations((prev) =>
          sortByRecent(
            prev.map((c) =>
              idOf(c._id) === cid
                ? {
                    ...c,
                    lastMessage: { ...msg },
                    updatedAt: msg.createdAt,
                  }
                : c,
            ),
          ),
        );

        // Tin từ hội thoại chưa có trong danh sách -> tải lại để có tên/avatar
        if (!exists) refreshConversations();

        // Báo cho người nhận (không báo tin của chính mình)
        const meId = idOf(userRef.current?._id ?? userRef.current?.id);
        const senderId = idOf(msg.sender?.id ?? msg.senderId);
        const fromOther = Boolean(senderId) && senderId !== meId;
        if (!fromOther) return;

        const visible =
          typeof document === "undefined" ? true : !document.hidden;
        const convActive = activeConvRef.current === cid;
        const readNow = convActive && visible;
        if (readNow) return;

        const conv = conversationsRef.current.find(
          (c) => idOf(c._id) === cid,
        );
        const isGroup = conv?.type === "group";
        const senderName = msg.sender?.name || "Ai đó";
        const preview = messagePreview(msg);
        const title = isGroup
          ? conv?.name || "Nhóm"
          : senderName;

        bumpUnread(cid);
        pushNotification({
          type: "message",
          conversationId: cid,
          title,
          body: isGroup ? `${senderName}: ${preview}` : preview,
          avatar: isGroup ? conv?.avatar || "" : msg.sender?.avatar || "",
          onClick: () => {
            window.dispatchEvent(
              new CustomEvent("tami:open-conversation", {
                detail: { conversationId: cid },
              }),
            );
          },
        });
      };

      const onConversationUpdated = () => {
        refreshConversations();
        bumpConversationVersion();
      };
      const onAdded = () => {
        refreshConversations();
        bumpConversationVersion();
      };
      const onRemoved = (res) => {
        if (!res?.success) return;
        const cid = idOf(res.data?.conversationId);
        loadedRef.current.delete(cid);
        setConversations((prev) =>
          prev.filter((c) => idOf(c._id) !== cid),
        );
        setMessagesByConv((prev) => {
          const next = { ...prev };
          delete next[cid];
          return next;
        });
        setUnreadByConv((prev) => {
          if (!prev[cid]) return prev;
          const next = { ...prev };
          delete next[cid];
          return next;
        });
        bumpConversationVersion();
      };
      const onFriendRequestReceived = () => refreshRequests();
      const onFriendStatusChanged = (res) => {
        if (res?.success && res.data?.userId) {
          const uid = idOf(res.data.userId);
          setFriendStatuses((prev) => ({
            ...prev,
            [uid]: {
              status: res.data.status,
              requestId: res.data.requestId,
            },
          }));
        }
        refreshFriends();
        refreshRequests();
      };
      const onMessageDeleted = (res) => {
        if (!res?.success || !res.data?.messageId) return;
        markMessageDeleted(res.data.messageId, res.data.conversationId);
      };

      const onCallIncoming = (res) => {
        const call = res?.data;
        if (!call?.callId) return;
        const meId = idOf(userRef.current?._id ?? userRef.current?.id);
        if (idOf(call.caller?.id) === meId) return;

        const previousIncoming = incomingCallRef.current;
        if (previousIncoming && previousIncoming.callId !== call.callId) {
          emitWithAck("call:decline", {
            callId: previousIncoming.callId,
            reason: "busy",
          }).catch(() => {});
        } else if (previousIncoming?.callId === call.callId) {
          emitWithAck("call:ringing", { callId: call.callId }).catch(() => {});
        }

        markActiveCallState(call.url, call.state || "connecting");
        incomingCallRef.current = call;
        setIncomingCall(call);
        emitCallEvent({ type: "incoming", ...call });

        if (
          typeof document !== "undefined" &&
          (document.hidden || !document.hasFocus())
        ) {
          const isGroup =
            call.conversation?.type === "group" ||
            call.conversationType === "group";
          showBrowserNotification({
            title: isGroup
              ? `Cuộc gọi nhóm: ${call.conversationName || call.conversation?.name || "Nhóm"}`
              : `Cuộc gọi đến từ ${call.caller?.name || "Người dùng"}`,
            body:
              call.video !== false
                ? "Cuộc gọi video đang đổ chuông"
                : "Cuộc gọi thoại đang đổ chuông",
            tag: `call-${call.callId}`,
            onClick: () => {
              try {
                window.focus();
              } catch {
                // ignore
              }
            },
          });
        }
      };

      const onCallStatus = (res) => {
        const payload = res?.data;
        if (!payload?.callId || !payload?.url) return;
        if (["connecting", "ringing", "ongoing"].includes(payload.state)) {
          markActiveCallState(payload.url, payload.state);
        }
        emitCallEvent({ type: "status", ...payload });
      };

      const onCallAccepted = (res) => {
        const payload = res?.data;
        if (!payload?.callId || !payload?.url) return;
        markActiveCallState(payload.url, "ongoing");
        if (incomingCallRef.current?.callId === payload.callId) {
          incomingCallRef.current = null;
          setIncomingCall(null);
        }
        emitCallEvent({ type: "accepted", ...payload });
      };

      const onCallDeclined = (res) => {
        const payload = res?.data;
        if (!payload?.callId) return;
        const meId = idOf(userRef.current?._id ?? userRef.current?.id);
        if (idOf(payload.userId) === meId && payload.url) {
          markCallState(
            payload.url,
            payload.reason === "busy" ? "missed" : "declined",
          );
        }
        emitCallEvent({ type: "declined", ...payload });
      };

      const onCallEnded = (res) => {
        const payload = res?.data;
        if (!payload?.callId || !payload?.url) return;
        const meId = idOf(userRef.current?._id ?? userRef.current?.id);
        const isCaller = idOf(payload.callerId) === meId;
        const declinedByMe =
          Boolean(payload.declinedBy) && idOf(payload.declinedBy) === meId;
        const existingStatus = getCallSession({ url: payload.url })?.status;

        let localStatus = "ended";
        if (payload.forTarget) {
          localStatus = "missed";
        } else if (
          payload.reason === "cancelled" ||
          payload.reason === "timeout"
        ) {
          localStatus = isCaller ? "ended" : "missed";
        } else if (payload.reason === "declined") {
          localStatus =
            payload.declineReason === "busy" && declinedByMe
              ? "missed"
              : isCaller || declinedByMe
                ? "declined"
                : "missed";
        } else if (payload.reason === "ended") {
          // Cuộc gọi đã từng ở trạng thái ongoing (có người nghe máy) thì
          // kết thúc bình thường; ngược lại vẫn là cuộc gọi thất bại.
          localStatus = existingStatus === "ongoing" ? "completed" : "ended";
        }

        // Không ghi đè trạng thái cuối đã chốt (bỏ lỡ/từ chối/thành công)
        // bằng các sự kiện kết thúc đến muộn của cả nhóm.
        if (existingStatus && isTerminalCallStatus(existingStatus)) {
          localStatus = existingStatus;
        }

        markCallState(payload.url, localStatus);
        if (incomingCallRef.current?.callId === payload.callId) {
          incomingCallRef.current = null;
          setIncomingCall(null);
        }
        emitCallEvent({ type: "ended", ...payload, localStatus });
      };

      socket.on("connect", onConnect);
      socket.on("disconnect", onDisconnect);
      socket.on("connect_error", onConnectError);
      socket.on("newConversation", onNewConversation);
      socket.on("newMessage", onNewMessage);
      socket.on("conversationUpdated", onConversationUpdated);
      socket.on("addedToConversation", onAdded);
      socket.on("removedFromConversation", onRemoved);
      socket.on("messageDeleted", onMessageDeleted);
      socket.on("friendRequestReceived", onFriendRequestReceived);
      socket.on("friendStatusChanged", onFriendStatusChanged);
      socket.on("call:incoming", onCallIncoming);
      socket.on("call:status", onCallStatus);
      socket.on("call:accepted", onCallAccepted);
      socket.on("call:declined", onCallDeclined);
      socket.on("call:ended", onCallEnded);

      if (socket.connected) onConnect();

      // Dự phòng: backend hiện không đẩy friendRequestReceived tới room user,
      // nên hỏi lại danh sách lời mời định kỳ để vẫn báo được lời mời mới.
      poll = window.setInterval(() => {
        if (socket?.connected) refreshRequests();
      }, 10000);
    })();

    return () => {
      cancelled = true;
      if (poll) window.clearInterval(poll);
      disconnectSocket();
      setConnected(false);
    };
  }, [
    isSignedIn,
    isJwt,
    refreshConversations,
    refreshFriends,
    refreshRequests,
    bumpConversationVersion,
    markMessageDeleted,
    pushNotification,
    bumpUnread,
    emitCallEvent,
  ]);

  // Lấy messages của 1 hội thoại. force=true dùng khi mở lại từ "Tin nhắn mới"
  const openConversation = useCallback(async (conversationId, force = false) => {
    if (!conversationId || !getSocket()) return;
    const cid = idOf(conversationId);
    if (!cid) return;
    if (!force && loadedRef.current.has(cid)) return;
    loadedRef.current.add(cid);

    setMessagesLoading((prev) => ({ ...prev, [cid]: true }));
    try {
      const res = await request("getMessages", {
        conversationId: cid,
      });
      const fetched = Array.isArray(res.data)
        ? [...res.data].reverse()
        : [];

      setMessagesByConv((prev) => {
        const existing = prev[cid] || [];
        const map = new Map();
        [...existing, ...fetched].forEach((m) => {
          map.set(idOf(m.id), m);
        });
        const merged = [...map.values()].sort(
          (a, b) =>
            new Date(a.createdAt).getTime() -
            new Date(b.createdAt).getTime(),
        );
        return { ...prev, [cid]: merged };
      });
    } catch {
      // Cho phép fetch lại lần sau nếu lần này lỗi
      loadedRef.current.delete(cid);
      setMessagesByConv((prev) => ({
        ...prev,
        [cid]: prev[cid] || [],
      }));
    } finally {
      setMessagesLoading((prev) => ({ ...prev, [cid]: false }));
    }
  }, []);

  const sendMessage = useCallback(
    (conversationId, content, attachment = null) => {
      const u = userRef.current;
      if (!u || !conversationId) return false;
      return emit("newMessage", {
        conversationId: idOf(conversationId),
        sender: {
          id: u._id || u.id,
          name: u.name || "",
          avatar: u.avatar || "",
        },
        content: content || "",
        attachment: attachment || null,
      });
    },
    [],
  );

  // Thu hồi tin nhắn của chính mình (giống mobile)
  const deleteMessage = useCallback(
    async (messageId) => {
      const mid = idOf(messageId);
      if (!mid) throw new Error("Thiếu mã tin nhắn");
      const res = await request("deleteMessage", { messageId: mid });
      if (res?.success !== false) {
        markMessageDeleted(
          res?.data?.messageId || mid,
          res?.data?.conversationId,
        );
      }
      return res;
    },
    [markMessageDeleted],
  );

  // ---------- Signaling cuộc gọi (Socket.IO ack) ----------
  const startCall = useCallback(async ({ conversationId, url, video = true }) => {
    const res = await emitWithAck("call:start", {
      conversationId: idOf(conversationId),
      url,
      video: video !== false,
    });
    const data = res?.data || null;
    if (data?.url && data?.state) {
      markCallState(data.url, data.state);
    }
    return data;
  }, []);

  const ringCall = useCallback(async (callId) => {
    if (!callId) return null;
    try {
      const res = await emitWithAck("call:ringing", { callId });
      return res?.data || null;
    } catch {
      return null;
    }
  }, []);

  const acceptCall = useCallback(async (callId) => {
    const res = await emitWithAck("call:accept", { callId });
    const data = res?.data || null;
    if (data?.url) markCallState(data.url, "ongoing");
    if (incomingCallRef.current?.callId === callId) {
      incomingCallRef.current = null;
      setIncomingCall(null);
    }
    return data;
  }, []);

  const declineCall = useCallback(async (callId, reason = "declined") => {
    if (!callId) return;
    if (incomingCallRef.current?.callId === callId) {
      incomingCallRef.current = null;
      setIncomingCall(null);
    }
    try {
      await emitWithAck("call:decline", { callId, reason });
    } catch {
      // Cuộc gọi có thể đã kết thúc ở phía server
    }
  }, []);

  const endCall = useCallback(async (callId) => {
    if (!callId) return;
    try {
      await emitWithAck("call:leave", { callId });
    } catch {
      // Bỏ qua: cuộc gọi có thể đã kết thúc
    }
  }, []);

  const clearIncomingCall = useCallback(() => {
    incomingCallRef.current = null;
    setIncomingCall(null);
  }, []);

  const subscribeCallEvents = useCallback((listener) => {
    if (typeof listener !== "function") return () => {};
    callListenersRef.current.add(listener);
    return () => {
      callListenersRef.current.delete(listener);
    };
  }, []);

  const createDirectConversation = useCallback(async (otherUserId) => {
    const u = userRef.current;
    if (!u) throw new Error("Bạn chưa đăng nhập");

    // Nếu đã có hội thoại 1-1 với người này thì dùng lại, không tạo mới.
    const me = idOf(u._id || u.id);
    const other = idOf(otherUserId);
    const existing = conversationsRef.current.find(
      (c) =>
        c?.type === "direct" &&
        Array.isArray(c.participants) &&
        c.participants.some((p) => idOf(p) === other) &&
        c.participants.some((p) => idOf(p) === me),
    );
    if (existing) return existing;

    const res = await request("newConversation", {
      type: "direct",
      participants: [me, other],
      name: "",
      avatar: "",
    });
    return res.data;
  }, []);

  const createGroup = useCallback(
    async ({ name, avatar = "", participantIds }) => {
      const u = userRef.current;
      if (!u) throw new Error("Bạn chưa đăng nhập");
      const res = await request("newConversation", {
        type: "group",
        participants: [u._id || u.id, ...participantIds],
        name,
        avatar,
      });
      return res.data;
    },
    [],
  );

  const fetchFriendStatus = useCallback(async (userId) => {
    if (!userId || !getSocket()) return null;
    try {
      const res = await request("getFriendStatus", { userId });
      if (res.data) {
        setFriendStatuses((prev) => ({
          ...prev,
          [idOf(userId)]: {
            status: res.data.status,
            requestId: res.data.requestId,
          },
        }));
        return res.data;
      }
    } catch {
      // Không lấy được trạng thái (mạng chậm/timeout) thì giữ nguyên trạng
      // thái đã biết. Trước đây gán "none" khiến người đang là bạn bè bị
      // chặn nhắn tin oan khi backend chậm.
    }
    return null;
  }, []);

  const searchUserByEmail = useCallback(async (email) => {
    const res = await request("searchUserByEmail", { email });
    return res.data;
  }, []);

  const searchFriendByEmail = useCallback(async (email) => {
    const res = await request("searchFriendByEmail", { email });
    return res.data;
  }, []);

  const sendFriendRequest = useCallback(async (userId) => {
    const res = await request("sendFriendRequest", { userId });
    if (res.data?.status) {
      setFriendStatuses((prev) => ({
        ...prev,
        [idOf(userId)]: {
          status: res.data.status,
          requestId: res.data.requestId,
        },
      }));
    }
    return res.data;
  }, []);

  const respondFriendRequest = useCallback(
    async (requestId, accept) => {
      const res = await request("respondFriendRequest", {
        requestId,
        accept,
      });
      refreshFriends();
      refreshRequests();
      return res.data;
    },
    [refreshFriends, refreshRequests],
  );

  // Hủy kết bạn (giống mobile)
  const unfriend = useCallback(
    async (userId) => {
      const uid = idOf(userId);
      if (!uid) throw new Error("Thiếu người dùng");

      // Cập nhật ngay trên UI, không chờ server: MongoDB Atlas đôi khi mất
      // 1-2 giây cho thao tác xoá, khiến nút xác nhận quay mãi.
      const previous = friendStatuses[uid];
      setFriendStatuses((prev) => ({
        ...prev,
        [uid]: { status: "none" },
      }));
      setFriends((prev) => prev.filter((f) => idOf(f.id) !== uid));

      // Tạm dừng poll trạng thái của user này trong lúc chờ server, tránh
      // UI nhảy về "friend" rồi lại "none" gây nhấp nháy.
      unfriendPendingRef.current.add(uid);
      try {
        let res = null;
        let reqErr = null;
        try {
          res = await request("unfriend", { userId: uid }, 12000);
        } catch (err) {
          reqErr = err;
        }

        if (res && res.success !== false) {
          refreshFriends();
          refreshRequests();
          return res;
        }

        // Server có thể đã xoá nhưng phản hồi bị lỗi/mất: kiểm tra thật.
        const actual = await fetchFriendStatus(uid).catch(() => null);
        if (actual && actual.status !== "friend") {
          refreshFriends();
          refreshRequests();
          return { success: true, data: { userId: uid, status: "none" } };
        }

        // Không xác minh được (mất mạng) → trả lại trạng thái cũ.
        if (!actual) {
          setFriendStatuses((prev) => {
            if (previous) return { ...prev, [uid]: previous };
            const next = { ...prev };
            delete next[uid];
            return next;
          });
        }
        refreshFriends();
        throw reqErr
          ? new Error("Máy chủ chưa phản hồi. Bạn thử lại sau.")
          : new Error(res?.message || "Không thể hủy kết bạn");
      } finally {
        unfriendPendingRef.current.delete(uid);
      }
    },
    [fetchFriendStatus, friendStatuses, refreshFriends, refreshRequests],
  );

  const isUnfriendPending = useCallback(
    (id) => unfriendPendingRef.current.has(idOf(id)),
    [],
  );

  const getConversationInfo = useCallback(async (conversationId) => {
    const res = await request("getConversationInfo", {
      conversationId: idOf(conversationId),
    });
    return res.data;
  }, []);

  const addMembers = useCallback(
    async (conversationId, userIds) => {
      const res = await request("addMembers", {
        conversationId: idOf(conversationId),
        userIds,
      });
      refreshConversations();
      bumpConversationVersion();
      return res.data;
    },
    [refreshConversations, bumpConversationVersion],
  );

  const removeMember = useCallback(
    async (conversationId, userId) => {
      const res = await request("removeMember", {
        conversationId: idOf(conversationId),
        userId,
      });
      refreshConversations();
      bumpConversationVersion();
      return res;
    },
    [refreshConversations, bumpConversationVersion],
  );

  const setAdmin = useCallback(
    async (conversationId, userId, isAdmin) => {
      const res = await request("setAdmin", {
        conversationId: idOf(conversationId),
        userId,
        isAdmin,
      });
      bumpConversationVersion();
      return res;
    },
    [bumpConversationVersion],
  );

  const leaveGroup = useCallback(
    async (conversationId) => {
      const cid = idOf(conversationId);
      const res = await request("leaveGroup", { conversationId: cid });
      setConversations((prev) =>
        prev.filter((c) => idOf(c._id) !== cid),
      );
      setMessagesByConv((prev) => {
        const next = { ...prev };
        delete next[cid];
        return next;
      });
      setUnreadByConv((prev) => {
        if (!prev[cid]) return prev;
        const next = { ...prev };
        delete next[cid];
        return next;
      });
      refreshConversations();
      bumpConversationVersion();
      return res;
    },
    [refreshConversations, bumpConversationVersion],
  );

  const updateProfile = useCallback(
    async ({ name, avatar }) => {
      const res = await request("updateProfile", { name, avatar });
      if (res.data?.token) updateToken(res.data.token);
      return res;
    },
    [updateToken],
  );

  const value = useMemo(
    () => ({
      connected,
      conversations,
      friends,
      requests,
      messagesByConv,
      messagesLoading,
      friendStatuses,
      loadingConversations,
      chatError,
      conversationVersion,
      chatUnavailable: Boolean(isSignedIn && !isJwt),
      meId: user?._id || user?.id || "",
      notifications,
      dismissNotification,
      unreadByConv,
      unreadTotal,
      setActiveConversation,
      markConversationRead,
      openConversation,
      sendMessage,
      deleteMessage,
      createDirectConversation,
      createGroup,
      fetchFriendStatus,
      searchUserByEmail,
      searchFriendByEmail,
      sendFriendRequest,
      respondFriendRequest,
      unfriend,
      isUnfriendPending,
      getConversationInfo,
      addMembers,
      removeMember,
      setAdmin,
      leaveGroup,
      updateProfile,
      refreshConversations,
      refreshFriends,
      refreshRequests,
      incomingCall,
      clearIncomingCall,
      startCall,
      ringCall,
      acceptCall,
      declineCall,
      endCall,
      subscribeCallEvents,
    }),
    [
      connected,
      conversations,
      friends,
      requests,
      messagesByConv,
      messagesLoading,
      friendStatuses,
      loadingConversations,
      chatError,
      conversationVersion,
      isSignedIn,
      isJwt,
      user,
      notifications,
      dismissNotification,
      unreadByConv,
      unreadTotal,
      setActiveConversation,
      markConversationRead,
      openConversation,
      sendMessage,
      deleteMessage,
      createDirectConversation,
      createGroup,
      fetchFriendStatus,
      searchUserByEmail,
      searchFriendByEmail,
      sendFriendRequest,
      respondFriendRequest,
      unfriend,
      isUnfriendPending,
      getConversationInfo,
      addMembers,
      removeMember,
      setAdmin,
      leaveGroup,
      updateProfile,
      refreshConversations,
      refreshFriends,
      refreshRequests,
      incomingCall,
      clearIncomingCall,
      startCall,
      ringCall,
      acceptCall,
      declineCall,
      endCall,
      subscribeCallEvents,
    ],
  );

  return (
    <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
  );
}
