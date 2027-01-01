import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  BellIcon,
  BellOffIcon,
  ChevronDownIcon,
  InboxIcon,
  InfoIcon,
  Loader2Icon,
  LogOutIcon,
  MessageSquareIcon,
  PhoneIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  UserCheckIcon,
  UserPlusIcon,
  VideoIcon,
  WifiOffIcon,
} from "lucide-react";

import Avatar from "../components/common/Avatar";
import ImageLightbox from "../components/common/ImageLightbox";
import ChatComposer from "../components/chat/ChatComposer";
import CallOverlay from "../components/chat/CallOverlay";
import IncomingCallModal from "../components/chat/IncomingCallModal";
import ConversationItem from "../components/chat/ConversationItem";
import MessageItem from "../components/chat/MessageItem";
import FriendsModal from "../components/chat/FriendsModal";
import NewChatModal from "../components/chat/NewChatModal";
import ProfileModal from "../components/chat/ProfileModal";
import ConversationInfoModal from "../components/chat/ConversationInfoModal";
import NotificationStack from "../components/chat/NotificationStack";
import SettingsModal from "../components/chat/SettingsModal";
import { useAuth } from "../contexts/authStore";
import { useChat } from "../contexts/chatStore";
import useNotifyPrefs from "../hooks/useNotifyPrefs";
import {
  getCallSession,
  markCallCompleted,
  markCallConnecting,
  markCallEnded,
  markCallOngoing,
} from "../lib/callState";
import { buildJitsiUrl, resolveJitsiUrl } from "../lib/jitsi";
import { formatDayLabel, idOf, systemText } from "../lib/utils";
import {
  installAudioUnlock,
  requestNotificationPermission,
  showBrowserNotification,
} from "../lib/notify";

const getConvMeta = (conversation, meId) => {
  const isDirect = conversation?.type === "direct";
  const other = isDirect
    ? conversation.participants?.find(
        (p) => idOf(p) !== idOf(meId),
      )
    : null;

  return {
    isDirect,
    other,
    name: isDirect
      ? other?.name || "Người dùng"
      : conversation?.name || "Nhóm",
    avatar: isDirect ? other?.avatar : conversation?.avatar,
  };
};

const senderIdOf = (m) =>
  idOf(m?.sender?.id ?? m?.senderId);

function buildRows(messages, meId) {
  const rows = [];
  let lastDay = "";

  for (let i = 0; i < messages.length; i += 1) {
    const m = messages[i];
    const date = m?.createdAt ? new Date(m.createdAt) : null;
    const day = date ? date.toDateString() : "";

    if (day && day !== lastDay) {
      rows.push({
        type: "day",
        key: `day-${day}-${i}`,
        date: m.createdAt,
      });
      lastDay = day;
    }

    const prev = messages[i - 1];
    const prevDate = prev?.createdAt ? new Date(prev.createdAt) : null;
    const sameSender =
      prev &&
      senderIdOf(prev) === senderIdOf(m) &&
      date &&
      prevDate &&
      date.toDateString() === prevDate.toDateString() &&
      date.getTime() - prevDate.getTime() < 5 * 60 * 1000;

    // Chỉ hiện giờ ở tin cuối của một cụm (giống mobile): file card + ảnh
    // gửi liên tiếp sẽ chỉ có một mốc giờ bên dưới.
    const next = messages[i + 1];
    const nextDate = next?.createdAt ? new Date(next.createdAt) : null;
    const nextIsSystem = Boolean(next && systemText(next.content));
    const nextSameSender =
      !nextIsSystem &&
      next &&
      senderIdOf(next) === senderIdOf(m) &&
      date &&
      nextDate &&
      date.toDateString() === nextDate.toDateString() &&
      nextDate.getTime() - date.getTime() < 5 * 60 * 1000;

    rows.push({
      type: "msg",
      key: idOf(m.id) || `m-${i}`,
      message: m,
      isMine: senderIdOf(m) === idOf(meId),
      showAvatar: !sameSender,
      showName: !sameSender,
      showTime: !nextSameSender,
    });
  }

  return rows;
}

function isSuccessfulCall(call) {
  return Boolean(
    call &&
      (call.signalState === "ongoing" ||
        call.role === "receiver" ||
        call.role === "joiner"),
  );
}

function ChatPage() {
  const { user, signOut } = useAuth();
  const {
    connected,
    conversations,
    requests,
    messagesByConv,
    messagesLoading,
    friendStatuses,
    loadingConversations,
    chatError,
    chatUnavailable,
    meId,
    openConversation,
    sendMessage,
    deleteMessage,
    fetchFriendStatus,
    isUnfriendPending,
    sendFriendRequest,
    respondFriendRequest,
    notifications,
    dismissNotification,
    unreadByConv,
    setActiveConversation,
    incomingCall,
    startCall,
    ringCall,
    acceptCall,
    declineCall,
    endCall,
    subscribeCallEvents,
  } = useChat();

  const [searchParams, setSearchParams] = useSearchParams();
  const activeId = searchParams.get("chat") || "";

  const [search, setSearch] = useState("");
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatMode, setNewChatMode] = useState("direct");
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(true);
  const [lightbox, setLightbox] = useState("");
  const [actionError, setActionErrorState] = useState({
    id: "",
    message: "",
  });
  const [acting, setActing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeCall, setActiveCall] = useState(null);
  const { prefs: notifyPrefs, updatePrefs: updateNotifyPrefs } =
    useNotifyPrefs();
  const [online, setOnline] = useState(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  const bottomRef = useRef(null);
  const activeCallRef = useRef(null);
  const startingCallRef = useRef(false);

  const activeConversation = useMemo(
    () =>
      conversations.find(
        (c) => idOf(c._id) === idOf(activeId),
      ) || null,
    [conversations, activeId],
  );

  const activeMeta = useMemo(
    () =>
      activeConversation
        ? getConvMeta(activeConversation, meId)
        : null,
    [activeConversation, meId],
  );

  const activeOtherId =
    activeMeta?.isDirect && activeMeta.other
      ? idOf(activeMeta.other)
      : "";

  const activeFriendInfo = activeOtherId
    ? friendStatuses[activeOtherId] || null
    : null;
  const activeFriendStatus = activeFriendInfo?.status || "";

  const messages = useMemo(
    () => (activeId ? messagesByConv[activeId] || [] : []),
    [activeId, messagesByConv],
  );
  const isMessagesLoading = activeId
    ? Boolean(messagesLoading[activeId])
    : false;
  const rows = useMemo(
    () => buildRows(messages, meId),
    [messages, meId],
  );

  useEffect(() => {
    if (!activeId || !connected) return;
    openConversation(activeId);
  }, [activeId, connected, openConversation]);

  // Kiểm tra lại trạng thái bạn bè của chat đang mở. Backend chưa đẩy
  // friendStatusChanged tới room user, nên web poll nhanh (1s khi tab đang
  // xem, 8s khi ẩn tab) để hủy kết bạn phía bên kia gần như tức thì.
  useEffect(() => {
    if (!activeOtherId || !connected) return undefined;

    let cancelled = false;
    let timer = 0;
    let busy = false;

    const refresh = async () => {
      if (cancelled || busy) return;
      // Đang hủy kết bạn: bỏ qua poll để không kéo trạng thái về "friend"
      // trước khi server xác nhận xoá xong.
      if (isUnfriendPending(activeOtherId)) return;
      busy = true;
      try {
        await fetchFriendStatus(activeOtherId);
      } finally {
        busy = false;
      }
    };

    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(
        () => {
          refresh();
          schedule();
        },
        document.hidden ? 8000 : 1000,
      );
    };

    refresh();
    schedule();

    const onFocus = () => {
      refresh();
      schedule();
    };
    const onVisible = () => {
      refresh();
      schedule();
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [activeOtherId, connected, fetchFriendStatus, isUnfriendPending]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [activeId, rows.length, isMessagesLoading]);

  // Lỗi thao tác chỉ hiển thị ở đúng hội thoại đã phát sinh lỗi,
  // không cần effect reset mỗi khi đổi chat.
  const setActionError = (message) => {
    setActionErrorState({ id: activeId, message });
  };
  const actionErrorMessage =
    actionError.id === activeId ? actionError.message : "";

  // Theo dõi trạng thái mạng của trình duyệt để khoá nút Gửi khi offline
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // Đồng bộ hội thoại đang mở (để không báo tin nhắn của chính hội thoại đó)
  useEffect(() => {
    setActiveConversation(activeId);
  }, [activeId, setActiveConversation]);

  // Nhiều trình duyệt chặn âm thanh cho tới lần tương tác đầu tiên
  useEffect(() => installAudioUnlock(), []);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  // Lắng nghe tín hiệu cuộc gọi để cập nhật trạng thái/đóng overlay đang mở
  useEffect(
    () =>
      subscribeCallEvents((event) => {
        const current = activeCallRef.current;
        if (!current) return;
        // Chỉ áp dụng tín hiệu cuộc gọi cho phiên có cùng callId;
        // người tham gia qua bong bóng tin nhắn (callId null) tự quản lý trong Jitsi.
        const sameCall = Boolean(
          current.callId && event.callId && event.callId === current.callId,
        );
        if (!sameCall) return;

        if (
          event.type === "status" &&
          ["connecting", "ringing", "ongoing"].includes(event.state)
        ) {
          setActiveCall((prev) =>
            prev && prev.callId === event.callId
              ? { ...prev, signalState: event.state }
              : prev,
          );
          return;
        }

        if (event.type === "accepted") {
          setActiveCall((prev) =>
            prev && prev.callId === event.callId
              ? { ...prev, signalState: "ongoing" }
              : prev,
          );
          return;
        }

        if (event.type === "ended") {
          activeCallRef.current = null;
          setActiveCall((prev) =>
            prev && prev.callId === event.callId ? null : prev,
          );
        }
      }),
    [subscribeCallEvents],
  );

  // Đang ở trong cuộc gọi khác mà có cuộc gọi mới tới -> tự từ chối (bận)
  useEffect(() => {
    if (!incomingCall) return;
    if (!activeCallRef.current) return;
    declineCall(incomingCall.callId, "busy").catch(() => {});
  }, [incomingCall, declineCall]);

  // Rời trang khi đang gọi thì kết thúc cuộc gọi phía server
  useEffect(
    () => () => {
      const current = activeCallRef.current;
      if (current?.callId) endCall(current.callId).catch(() => {});
      if (current?.key) {
        if (isSuccessfulCall(current)) markCallCompleted(current.key);
        else markCallEnded(current.key);
      }
      activeCallRef.current = null;
    },
    [endCall],
  );

  // Bấm vào thông báo hệ thống (Notification API) -> mở đúng hội thoại/modal
  useEffect(() => {
    const openConversation = (event) => {
      const cid = idOf(event?.detail?.conversationId);
      if (!cid) return;
      setSearchParams({ chat: cid });
      setSearch("");
    };
    const openFriends = () => setFriendsOpen(true);
    window.addEventListener("tami:open-conversation", openConversation);
    window.addEventListener("tami:open-friends", openFriends);
    return () => {
      window.removeEventListener("tami:open-conversation", openConversation);
      window.removeEventListener("tami:open-friends", openFriends);
    };
  }, [setSearchParams]);

  const selectConversation = (id) => {
    const cid = idOf(id);
    if (!cid) return;
    setSearchParams({ chat: cid });
    setSearch("");
  };

  const clearConversation = () => setSearchParams({});

  const openNewChat = (mode = "direct") => {
    setNewChatMode(mode);
    setNewChatOpen(true);
  };

  const handleTogglePush = async () => {
    if (notifyPrefs.notifications) {
      updateNotifyPrefs({ notifications: false });
      return;
    }

    const permission = await requestNotificationPermission();
    updateNotifyPrefs({ notifications: true });

    if (permission === "granted") {
      showBrowserNotification({
        title: "TaMi",
        body: "Đã bật thông báo tin nhắn mới và lời mời kết bạn.",
      });
    }
  };

  const handleOpenNotification = (notif) => {
    if (!notif) return;
    dismissNotification(notif.id);
    setFriendsOpen(false);
    setNewChatOpen(false);
    setProfileOpen(false);
    setInfoOpen(false);
    if (notif.type === "friend_request") {
      setFriendsOpen(true);
      return;
    }
    if (notif.conversationId) {
      selectConversation(notif.conversationId);
    }
  };

  const handleCreated = (conv) => {
    const cid = idOf(conv?._id || conv?.id);
    if (!cid) return;
    setSearchParams({ chat: cid });
    // Mở lại từ "Tin nhắn mới": luôn tải lại tin nhắn, kể cả người đã chat từ trước
    openConversation(cid, true);
  };

  const handleSend = async ({ content, attachment }) => {
    if (!activeId) return false;

    // Kiểm tra lại quan hệ bạn bè ngay trước khi gửi (giống "block" của Messenger):
    // nếu người kia vừa hủy kết bạn, tin nhắn sẽ không được gửi đi.
    if (activeMeta?.isDirect) {
      if (!activeOtherId) return false;
      setActionError("");
      const fresh = await fetchFriendStatus(activeOtherId);
      const status =
        fresh?.status || friendStatuses[activeOtherId]?.status || "none";
      if (status !== "friend") {
        setActionError("Bạn cần kết bạn với người này để nhắn tin.");
        return false;
      }
    }

    return sendMessage(activeId, content, attachment);
  };

  const handleFriendRequest = async () => {
    if (!activeMeta?.other || acting) return;
    setActing(true);
    setActionError("");
    try {
      await sendFriendRequest(idOf(activeMeta.other));
    } catch (err) {
      setActionError(
        err?.message || "Không thể gửi lời mời kết bạn",
      );
    } finally {
      setActing(false);
    }
  };

  const handleAcceptFriend = async () => {
    if (!activeFriendInfo?.requestId || acting) return;
    setActing(true);
    setActionError("");
    try {
      await respondFriendRequest(
        activeFriendInfo.requestId,
        true,
      );
    } catch (err) {
      setActionError(
        err?.message || "Không thể chấp nhận lời mời",
      );
    } finally {
      setActing(false);
    }
  };

  const handleDeleteMessage = async (message) => {
    const mid = idOf(message?.id);
    if (!mid) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm("Tin nhắn sẽ bị thu hồi với tất cả mọi người.")
    ) {
      return;
    }
    setActionError("");
    try {
      await deleteMessage(mid);
    } catch (err) {
      if (typeof window !== "undefined") {
        window.alert(err?.message || "Không thể thu hồi tin nhắn");
      }
    }
  };

  const handleCall = async (video) => {
    if (!activeId || !activeMeta) return;
    if (activeMeta.isDirect && activeFriendStatus !== "friend") {
      setActionError("Bạn cần kết bạn với người này để gọi.");
      return;
    }
    if (activeCallRef.current) {
      setActionError("Bạn đang trong một cuộc gọi khác.");
      return;
    }
    if (startingCallRef.current) return;

    const url = buildJitsiUrl({ video, conversationId: activeId });
    const sent = sendMessage(
      activeId,
      `${video ? "📹" : "📞"} Tham gia cuộc gọi: ${url}`,
    );
    if (sent === false) {
      setActionError("Mất kết nối, không thể bắt đầu cuộc gọi.");
      return;
    }

    startingCallRef.current = true;
    markCallConnecting(url);
    try {
      const data = await startCall({ conversationId: activeId, url, video });
      if (!data?.callId) throw new Error("Không thể bắt đầu cuộc gọi");
      const latestSession = getCallSession({ url });
      const signalState = ["connecting", "ringing", "ongoing"].includes(
        latestSession?.status,
      )
        ? latestSession.status
        : data.state || "connecting";

      const nextCall = {
        key: url,
        callId: data.callId,
        conversationId: activeId,
        url,
        video,
        title: activeMeta.name || "",
        role: "caller",
        signalState,
        isGroup: !activeMeta.isDirect,
      };
      activeCallRef.current = nextCall;
      setActiveCall(nextCall);
    } catch (err) {
      markCallEnded(url);
      setActionError(err?.message || "Không thể bắt đầu cuộc gọi.");
    } finally {
      startingCallRef.current = false;
    }
  };

  const handleJoinCall = ({ url, video, messageId }) => {
    if (!url) return;
    if (activeCallRef.current) {
      setActionError("Bạn đang trong một cuộc gọi khác.");
      return;
    }
    const key = messageId || url;
    const session = getCallSession({ messageId, url });
    markCallOngoing(key);
    const nextCall = {
      key,
      callId: session?.callId || null,
      conversationId: activeId,
      url: resolveJitsiUrl(url),
      video: video !== false,
      title: activeMeta?.name || "",
      role: "joiner",
      signalState: "ongoing",
      isGroup: !activeMeta?.isDirect,
    };
    activeCallRef.current = nextCall;
    setActiveCall(nextCall);
  };

  const handleAcceptIncoming = async ({ cameraOn, micOn }) => {
    const call = incomingCall;
    if (!call?.callId) return;
    const data = await acceptCall(call.callId);
    const isGroup =
      call.conversation?.type === "group" ||
      call.conversationType === "group";
    const originalUrl = call.url || data?.url || "";
    const nextCall = {
      key: originalUrl,
      callId: call.callId,
      conversationId: call.conversationId,
      url: resolveJitsiUrl(originalUrl),
      video: call.video !== false,
      title: isGroup
        ? call.conversationName || call.conversation?.name || "Nhóm"
        : call.caller?.name || "Người dùng",
      role: "receiver",
      autoStart: true,
      initialCameraOn: Boolean(cameraOn),
      initialMicOn: Boolean(micOn),
      signalState: "ongoing",
      isGroup,
    };
    activeCallRef.current = nextCall;
    setActiveCall(nextCall);
  };

  const handleDeclineIncoming = async () => {
    if (!incomingCall?.callId) return;
    await declineCall(incomingCall.callId, "declined");
  };

  const handleCloseCall = () => {
    const current = activeCallRef.current;
    activeCallRef.current = null;
    if (current?.callId) endCall(current.callId).catch(() => {});
    if (current?.key) {
      if (isSuccessfulCall(current)) markCallCompleted(current.key);
      else markCallEnded(current.key);
    }
    setActiveCall(null);
  };

  const canSend =
    !activeMeta?.isDirect || activeFriendStatus === "friend";
  // Phải có mạng + socket kết nối mới được bật nút gửi
  const canSendMessage = canSend && connected && online;

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 11) return { text: "Chào buổi sáng", emoji: "☀️" };
    if (hour < 14) return { text: "Chào buổi trưa", emoji: "🌤️" };
    if (hour < 18) return { text: "Chào buổi chiều", emoji: "🌇" };
    return { text: "Chào buổi tối", emoji: "🌙" };
  })();

  const q = search.trim().toLowerCase();

  // Chat thường và nhóm chung một danh sách
  const filtered = conversations.filter((c) => {
    if (!q) return true;
    const meta = getConvMeta(c, meId);
    return (
      meta.name.toLowerCase().includes(q) ||
      (c.lastMessage?.content || "")
        .toLowerCase()
        .includes(q)
    );
  });

  if (chatUnavailable) {
    return (
      <div className="min-h-screen bg-base-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl border border-white/10 tami-glass p-6 text-center flex flex-col items-center gap-3">
          <img
            src="/LogoTaMi.png"
            alt="TaMi"
            className="w-16 h-16 rounded-2xl object-contain"
          />
          <h1 className="text-xl font-bold">
            Chat cần tài khoản TaMi
          </h1>
          <p className="text-sm text-base-content/60">
            {chatError ||
              "Không thể khởi tạo phiên chat TaMi. Vui lòng đăng nhập lại để tiếp tục."}
          </p>
          <div className="flex gap-2 mt-1">
            <Link to="/" className="btn btn-ghost btn-sm">
              Về trang chủ
            </Link>
            <button
              type="button"
              onClick={() => signOut()}
              className="btn btn-primary btn-sm"
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-base-100">
      <NotificationStack
        items={notifications}
        onDismiss={dismissNotification}
        onOpen={handleOpenNotification}
      />

      {/* Sidebar */}
      <aside
        className={`tami-glass w-full md:w-[300px] lg:w-[320px] shrink-0 flex-col border-r border-white/5 ${
          activeId ? "hidden md:flex" : "flex"
        }`}
      >
        <div className="border-b border-white/5 p-3">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2">
              <img
                src="/LogoTaMi.png"
                alt="TaMi"
                className="h-9 w-9 rounded-xl object-contain"
              />
            </Link>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleTogglePush}
                className={`btn btn-ghost btn-sm btn-circle ${
                  notifyPrefs.notifications
                    ? "text-primary"
                    : "text-base-content/50"
                }`}
                title={
                  notifyPrefs.notifications
                    ? "Đang bật thông báo — bấm để tắt"
                    : "Đang tắt thông báo — bấm để bật"
                }
                aria-label={
                  notifyPrefs.notifications
                    ? "Tắt thông báo"
                    : "Bật thông báo"
                }
              >
                {notifyPrefs.notifications ? (
                  <BellIcon className="w-5 h-5" />
                ) : (
                  <BellOffIcon className="w-5 h-5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setFriendsOpen(true)}
                className="btn btn-ghost btn-sm btn-circle relative"
                title="Bạn bè"
                aria-label="Bạn bè"
              >
                <UserPlusIcon className="w-5 h-5" />
                {requests.length > 0 && (
                  <span className="badge badge-error badge-xs absolute -top-1 -right-1">
                    {requests.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="mt-3 flex w-full items-center gap-2.5 rounded-2xl border border-white/5 bg-base-100/30 p-2 text-left transition hover:bg-white/5"
            title="Hồ sơ của bạn"
          >
            <Avatar
              src={user?.avatar}
              name={user?.name}
              size={40}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold truncate">
                {user?.name || "Người dùng"}
              </p>
              <p className="text-[11px] text-base-content/50 truncate">
                {user?.email}
              </p>
            </div>
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                connected ? "bg-success" : "bg-error"
              }`}
              title={connected ? "Đã kết nối" : "Mất kết nối"}
            />
            <ChevronDownIcon className="h-4 w-4 shrink-0 text-base-content/40" />
          </button>

          <button
            type="button"
            onClick={() => openNewChat("direct")}
            className="btn btn-primary mt-3 w-full gap-1.5 rounded-2xl shadow-lg shadow-primary/20"
          >
            <PlusIcon className="w-4 h-4" />
            Chat mới
          </button>

          <div className="relative mt-3">
            <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-base-content/40" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm cuộc trò chuyện"
              className="input input-sm w-full rounded-2xl border border-white/5 bg-base-100/50 pl-9 backdrop-blur"
            />
          </div>

          {!connected && (
            <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-warning/10 px-2 py-1.5 text-[11px] text-warning">
              <WifiOffIcon className="w-3.5 h-3.5 shrink-0" />
              Đang kết nối lại...
            </div>
          )}

          {chatError && (
            <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-error/10 px-2 py-1.5 text-[11px] text-error">
              <AlertCircleIcon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{chatError}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-4 pb-1 pt-4">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-base-content/45">
            Tất cả tin nhắn
          </span>
          <span className="text-[11px] text-base-content/45">
            {filtered.length} hội thoại
          </span>
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-3 pt-1 flex flex-col gap-1">
          {loadingConversations ? (
            <div className="flex items-center justify-center py-10">
              <Loader2Icon className="w-5 h-5 animate-spin text-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center px-4">
              <InboxIcon className="w-10 h-10 text-base-content/20" />
              <p className="text-sm text-base-content/50">
                {conversations.length === 0
                  ? "Chưa có cuộc trò chuyện nào."
                  : "Không tìm thấy hội thoại."}
              </p>
            </div>
          ) : (
            filtered.map((c) => (
              <ConversationItem
                key={idOf(c._id)}
                conversation={c}
                meId={meId}
                active={idOf(c._id) === idOf(activeId)}
                unread={unreadByConv[idOf(c._id)] || 0}
                onClick={() => selectConversation(c._id)}
              />
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-1 border-t border-white/5 p-2.5">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-base-content/70 transition hover:bg-base-300/50 hover:text-base-content"
          >
            <SettingsIcon className="w-4 h-4" />
            Cài đặt
          </button>
          <button
            type="button"
            onClick={() => signOut()}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-base-content/60 transition hover:bg-base-300/50 hover:text-error"
          >
            <LogOutIcon className="w-4 h-4" />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Main */}
      <main
        className={`tami-pattern relative flex-1 min-w-0 ${
          activeId ? "flex" : "hidden md:flex"
        }`}
      >
        <div className="flex min-w-0 flex-1 flex-col">
        {!activeId ? (
          <div className="relative flex-1 flex flex-col items-center justify-center gap-3 overflow-hidden text-center p-8">
            <span className="pointer-events-none absolute left-[12%] top-[18%] h-44 w-44 animate-pulse rounded-full bg-primary/10 blur-3xl [animation-duration:6s]" />
            <span className="pointer-events-none absolute bottom-[16%] right-[12%] h-56 w-56 animate-pulse rounded-full bg-info/10 blur-3xl [animation-duration:8s]" />

            <img
              src="/LogoTaMi.png"
              alt="TaMi"
              className="relative w-20 h-20 rounded-2xl object-contain opacity-90"
            />
            <h2 className="text-2xl font-bold">
              {greeting.text},{" "}
              {user?.name?.split(" ").pop() || "bạn"}!{" "}
              <span className="inline-block animate-bounce [animation-duration:2.2s]">
                {greeting.emoji}
              </span>
            </h2>
            <p className="text-sm text-base-content/60 max-w-sm">
              Chọn một hội thoại bên trái hoặc bắt đầu cuộc
              trò chuyện mới để nhắn tin, gửi ảnh và gọi
              video.
            </p>
            <button
              type="button"
              onClick={() => openNewChat("direct")}
              className="btn btn-primary gap-1 mt-1 transition hover:scale-[1.02]"
            >
              <PlusIcon className="w-4 h-4" />
              Bắt đầu trò chuyện
            </button>
          </div>
        ) : !activeConversation ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-8">
            {loadingConversations ? (
              <Loader2Icon className="w-6 h-6 animate-spin text-primary" />
            ) : (
              <>
                <InboxIcon className="w-12 h-12 text-base-content/20" />
                <p className="text-sm text-base-content/60">
                  Không tìm thấy hội thoại.
                </p>
                <button
                  type="button"
                  onClick={clearConversation}
                  className="btn btn-ghost btn-sm"
                >
                  Quay lại danh sách
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            {/* Chat header */}
            <header className="tami-glass h-16 px-3 md:px-4 border-b border-white/5 flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={clearConversation}
                className="btn btn-ghost btn-sm btn-circle md:hidden"
                title="Quay lại"
                aria-label="Quay lại"
              >
                <ArrowLeftIcon className="w-5 h-5" />
              </button>

              <Avatar
                src={activeMeta.avatar}
                name={activeMeta.name}
                size={42}
                isGroup={!activeMeta.isDirect}
              />

              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">
                  {activeMeta.name}
                </p>
                <p className="text-xs text-base-content/50 truncate">
                  {activeMeta.isDirect
                    ? activeFriendStatus === "friend"
                      ? "Bạn bè"
                      : activeFriendStatus === "sent"
                        ? "Đã gửi lời mời kết bạn"
                        : activeFriendStatus === "received"
                          ? "Đã nhận lời mời kết bạn"
                          : activeFriendStatus === "self"
                            ? "Đây là bạn"
                            : "Chưa kết bạn"
                    : `${activeConversation.participants?.length || 0} thành viên`}
                </p>
              </div>

              {canSend && (
                <>
                  <button
                    type="button"
                    onClick={() => handleCall(false)}
                    className="btn btn-ghost btn-sm btn-circle"
                    title="Gọi thoại"
                  >
                    <PhoneIcon className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCall(true)}
                    className="btn btn-ghost btn-sm btn-circle"
                    title="Gọi video"
                  >
                    <VideoIcon className="w-5 h-5" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                className="btn btn-ghost btn-sm btn-circle"
                title="Thông tin hội thoại"
              >
                <InfoIcon className="w-5 h-5" />
              </button>
            </header>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-3 md:px-4 py-4">
              {isMessagesLoading && messages.length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2Icon className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-2 text-center">
                  <MessageSquareIcon className="w-12 h-12 text-base-content/15" />
                  <p className="text-sm text-base-content/50">
                    Chưa có tin nhắn. Hãy gửi lời chào 👋
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {rows.map((row) =>
                    row.type === "day" ? (
                      <div
                        key={row.key}
                        className="flex justify-center my-2"
                      >
                        <span className="badge badge-ghost badge-sm">
                          {formatDayLabel(row.date)}
                        </span>
                      </div>
                    ) : (
                      <MessageItem
                        key={row.key}
                        message={row.message}
                        isMine={row.isMine}
                        isGroup={!activeMeta.isDirect}
                        showAvatar={row.showAvatar}
                        showName={row.showName}
                        showTime={row.showTime}
                        onImageClick={setLightbox}
                        onDelete={handleDeleteMessage}
                        onCallAgain={handleCall}
                        onJoinCall={handleJoinCall}
                      />
                    ),
                  )}
                  <div ref={bottomRef} />
                </div>
              )}
            </div>

            {/* Composer / friend gate */}
            {activeMeta.isDirect &&
            !activeFriendStatus ? (
              <div className="tami-glass border-t border-white/5 px-4 py-4 flex items-center justify-center gap-2 text-xs text-base-content/50">
                <Loader2Icon className="w-4 h-4 animate-spin" />
                Đang kiểm tra bạn bè...
              </div>
            ) : !canSend ? (
              <div className="tami-glass border-t border-white/5 px-4 py-4">
                {actionErrorMessage && (
                  <p className="mb-2 text-center text-xs text-error">
                    {actionErrorMessage}
                  </p>
                )}

                {activeFriendStatus === "sent" ? (
                  <p className="text-center text-sm text-base-content/60">
                    Đã gửi lời mời kết bạn. Chờ họ chấp nhận
                    để trò chuyện.
                  </p>
                ) : activeFriendStatus === "received" ? (
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                    <p className="text-sm text-base-content/60">
                      Họ đã gửi lời mời kết bạn cho bạn.
                    </p>
                    <button
                      type="button"
                      onClick={handleAcceptFriend}
                      disabled={acting}
                      className="btn btn-primary btn-sm gap-1"
                    >
                      {acting ? (
                        <Loader2Icon className="w-4 h-4 animate-spin" />
                      ) : (
                        <UserCheckIcon className="w-4 h-4" />
                      )}
                      Chấp nhận lời mời
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                    <p className="text-sm text-base-content/60">
                      Bạn cần kết bạn với người này để nhắn tin.
                    </p>
                    <button
                      type="button"
                      onClick={handleFriendRequest}
                      disabled={acting}
                      className="btn btn-primary btn-sm gap-1"
                    >
                      {acting ? (
                        <Loader2Icon className="w-4 h-4 animate-spin" />
                      ) : (
                        <UserPlusIcon className="w-4 h-4" />
                      )}
                      Kết bạn
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <ChatComposer
                onSend={handleSend}
                disabled={!canSendMessage}
                placeholder={`Nhắn tin cho ${activeMeta.name}...`}
              />
            )}
          </>
        )}
        </div>

        {/* Panel chi tiết nằm ngay cạnh khung chat */}
        {infoOpen && activeConversation && (
          <ConversationInfoModal
            key={activeId}
            inline
            open={infoOpen}
            conversationId={activeId}
            onClose={() => setInfoOpen(false)}
            onLeft={() => setSearchParams({})}
            onOpenChat={handleCreated}
          />
        )}
      </main>

      <NewChatModal
        key={`${newChatOpen ? "open" : "closed"}-${newChatMode}`}
        open={newChatOpen}
        initialMode={newChatMode}
        onClose={() => setNewChatOpen(false)}
        onCreated={handleCreated}
        onOpenFriends={() => setFriendsOpen(true)}
      />

      <FriendsModal
        key={friendsOpen ? "friends-open" : "friends-closed"}
        open={friendsOpen}
        onClose={() => setFriendsOpen(false)}
        onOpenChat={handleCreated}
      />

      <ProfileModal
        key={profileOpen ? "profile-open" : "profile-closed"}
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
      />

      <SettingsModal
        key={settingsOpen ? "settings-open" : "settings-closed"}
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onEditProfile={() => {
          setSettingsOpen(false);
          setProfileOpen(true);
        }}
      />

      <ImageLightbox
        url={lightbox}
        onClose={() => setLightbox("")}
      />

      {activeCall && (
        <CallOverlay
          key={activeCall.key}
          url={activeCall.url}
          video={activeCall.video}
          title={activeCall.title}
          userName={user?.name}
          userEmail={user?.email}
          autoStart={Boolean(activeCall.autoStart)}
          initialCameraOn={activeCall.initialCameraOn}
          initialMicOn={activeCall.initialMicOn}
          signalState={activeCall.signalState}
          isGroup={Boolean(activeCall.isGroup)}
          onClose={handleCloseCall}
        />
      )}

      {incomingCall && !activeCall && (
        <IncomingCallModal
          key={incomingCall.callId}
          call={incomingCall}
          onRing={ringCall}
          onAccept={handleAcceptIncoming}
          onDecline={handleDeclineIncoming}
        />
      )}
    </div>
  );
}

export default ChatPage;
