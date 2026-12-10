import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import {
  connectSocket,
  disconnectSocket,
  emit,
  getSocket,
  request,
} from "../lib/chatSocket";
import { idOf } from "../lib/utils";

const ChatContext = createContext(null);

const activityTime = (c) =>
  new Date(
    c?.lastMessage?.createdAt ?? c?.updatedAt ?? c?.createdAt ?? 0,
  ).getTime();

const sortByRecent = (list) =>
  [...list].sort((a, b) => activityTime(b) - activityTime(a));

const GOOGLE_NOTICE =
  "Tài khoản Google (Clerk) chưa được hỗ trợ chat trên backend TaMi. " +
  "Hãy đăng xuất và đăng nhập bằng email / mật khẩu để dùng chat.";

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

  const getTokenRef = useRef(getToken);
  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  const bumpConversationVersion = useCallback(
    () => setConversationVersion((v) => v + 1),
    [],
  );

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
      setRequests(Array.isArray(res.data) ? res.data : []);
    } catch {
      // im lặng
    }
  }, []);

  // Kết nối socket + đăng ký các event realtime
  useEffect(() => {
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

    let cancelled = false;
    let socket = null;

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

      socket.on("connect", onConnect);
      socket.on("disconnect", onDisconnect);
      socket.on("connect_error", onConnectError);
      socket.on("newConversation", onNewConversation);
      socket.on("newMessage", onNewMessage);
      socket.on("conversationUpdated", onConversationUpdated);
      socket.on("addedToConversation", onAdded);
      socket.on("removedFromConversation", onRemoved);
      socket.on("friendRequestReceived", onFriendRequestReceived);
      socket.on("friendStatusChanged", onFriendStatusChanged);

      if (socket.connected) onConnect();
    })();

    return () => {
      cancelled = true;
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
      // Nếu không lấy được trạng thái, mặc định coi như chưa kết bạn để
      // UI không bị treo ở trạng thái "đang kiểm tra".
      setFriendStatuses((prev) =>
        prev[idOf(userId)]
          ? prev
          : { ...prev, [idOf(userId)]: { status: "none" } },
      );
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
      openConversation,
      sendMessage,
      createDirectConversation,
      createGroup,
      fetchFriendStatus,
      searchUserByEmail,
      searchFriendByEmail,
      sendFriendRequest,
      respondFriendRequest,
      getConversationInfo,
      addMembers,
      removeMember,
      setAdmin,
      leaveGroup,
      updateProfile,
      refreshConversations,
      refreshFriends,
      refreshRequests,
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
      openConversation,
      sendMessage,
      createDirectConversation,
      createGroup,
      fetchFriendStatus,
      searchUserByEmail,
      searchFriendByEmail,
      sendFriendRequest,
      respondFriendRequest,
      getConversationInfo,
      addMembers,
      removeMember,
      setAdmin,
      leaveGroup,
      updateProfile,
      refreshConversations,
      refreshFriends,
      refreshRequests,
    ],
  );

  return (
    <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used within <ChatProvider>");
  return ctx;
}
