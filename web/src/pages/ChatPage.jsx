import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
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
import ConversationItem from "../components/chat/ConversationItem";
import MessageItem from "../components/chat/MessageItem";
import FriendsModal from "../components/chat/FriendsModal";
import NewChatModal from "../components/chat/NewChatModal";
import ProfileModal from "../components/chat/ProfileModal";
import ConversationInfoModal from "../components/chat/ConversationInfoModal";
import { useAuth } from "../contexts/AuthContext";
import { useChat } from "../contexts/ChatContext";
import { formatDayLabel, idOf } from "../lib/utils";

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

    rows.push({
      type: "msg",
      key: idOf(m.id) || `m-${i}`,
      message: m,
      isMine: senderIdOf(m) === idOf(meId),
      showAvatar: !sameSender,
      showName: !sameSender,
    });
  }

  return rows;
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
    fetchFriendStatus,
    sendFriendRequest,
    respondFriendRequest,
  } = useChat();

  const [searchParams, setSearchParams] = useSearchParams();
  const activeId = searchParams.get("chat") || "";

  const [search, setSearch] = useState("");
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatMode, setNewChatMode] = useState("direct");
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(true);
  const [infoId, setInfoId] = useState("");
  const [lightbox, setLightbox] = useState("");
  const [actionError, setActionError] = useState("");
  const [acting, setActing] = useState(false);
  const [online, setOnline] = useState(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  const bottomRef = useRef(null);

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

  const activeFriendInfo =
    activeMeta?.isDirect && activeMeta.other
      ? friendStatuses[idOf(activeMeta.other)] || null
      : null;
  const activeFriendStatus = activeFriendInfo?.status || "";

  const messages = activeId
    ? messagesByConv[activeId] || []
    : [];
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

  useEffect(() => {
    if (!activeMeta?.isDirect || !activeMeta.other || !connected) {
      return;
    }
    const uid = idOf(activeMeta.other);
    if (!uid || friendStatuses[uid]) return;
    fetchFriendStatus(uid);
  }, [
    activeMeta?.isDirect,
    activeMeta?.other,
    connected,
    friendStatuses,
    fetchFriendStatus,
  ]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [activeId, rows.length, isMessagesLoading]);

  useEffect(() => {
    setActionError("");
  }, [activeId]);

  // Panel chi tiết luôn đi theo hội thoại đang mở
  useEffect(() => {
    setInfoId(activeId);
  }, [activeId]);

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

  const handleCreated = (conv) => {
    const cid = idOf(conv?._id || conv?.id);
    if (!cid) return;
    setSearchParams({ chat: cid });
    // Mở lại từ "Tin nhắn mới": luôn tải lại tin nhắn, kể cả người đã chat từ trước
    openConversation(cid, true);
  };

  const handleSend = async ({ content, attachment }) => {
    if (!activeId) return false;
    if (activeMeta?.isDirect && activeFriendStatus !== "friend") {
      return false;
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

  const handleCall = (video) => {
    if (!activeId || !activeMeta) return;
    const room = `TaMi-${String(activeId).slice(-8)}-${Date.now().toString(36)}`;
    const url = `https://meet.jit.si/${room}${
      video ? "" : "#config.startWithVideoMuted=true"
    }`;
    sendMessage(
      activeId,
      `${video ? "📹" : "📞"} Tham gia cuộc gọi: ${url}`,
    );
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const canSend =
    !activeMeta?.isDirect || activeFriendStatus === "friend";
  // Phải có mạng + socket kết nối mới được bật nút gửi
  const canSendMessage = canSend && connected && online;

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
              "Tài khoản Google (Clerk) chưa được hỗ trợ chat trên backend TaMi. Hãy đăng xuất và đăng nhập bằng email / mật khẩu."}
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
                onClick={() => selectConversation(c._id)}
              />
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-1 border-t border-white/5 p-2.5">
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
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
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center p-8">
            <img
              src="/LogoTaMi.png"
              alt="TaMi"
              className="w-20 h-20 rounded-2xl object-contain opacity-90"
            />
            <h2 className="text-2xl font-bold">
              Chào {user?.name?.split(" ").pop() || "bạn"}!
            </h2>
            <p className="text-sm text-base-content/60 max-w-sm">
              Chọn một hội thoại bên trái hoặc bắt đầu cuộc
              trò chuyện mới để nhắn tin, gửi ảnh và gọi
              video.
            </p>
            <button
              type="button"
              onClick={() => openNewChat("direct")}
              className="btn btn-primary gap-1 mt-1"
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
                onClick={() => {
                  setInfoId(activeId);
                  setInfoOpen(true);
                }}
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
                    Chưa có tin nhắn. Hãy gửi lời chào!
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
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
                        onImageClick={setLightbox}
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
                {actionError && (
                  <p className="mb-2 text-center text-xs text-error">
                    {actionError}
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
                      Kết bạn để bắt đầu trò chuyện.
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
            inline
            open={infoOpen}
            conversationId={infoId}
            onClose={() => setInfoOpen(false)}
            onLeft={() => setSearchParams({})}
            onOpenChat={handleCreated}
          />
        )}
      </main>

      <NewChatModal
        open={newChatOpen}
        initialMode={newChatMode}
        onClose={() => setNewChatOpen(false)}
        onCreated={handleCreated}
        onOpenFriends={() => setFriendsOpen(true)}
      />

      <FriendsModal
        open={friendsOpen}
        onClose={() => setFriendsOpen(false)}
        onOpenChat={handleCreated}
      />

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
      />

      <ImageLightbox
        url={lightbox}
        onClose={() => setLightbox("")}
      />
    </div>
  );
}

export default ChatPage;
