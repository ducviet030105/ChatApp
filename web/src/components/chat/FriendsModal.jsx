import { useEffect, useRef, useState } from "react";
import {
  AlertCircleIcon,
  CheckIcon,
  Loader2Icon,
  MailIcon,
  MessageSquareIcon,
  SearchIcon,
  UserCheckIcon,
  UserMinusIcon,
  UserPlusIcon,
  XIcon,
} from "lucide-react";
import Modal from "../common/Modal";
import Avatar from "../common/Avatar";
import { useChat } from "../../contexts/chatStore";
import { idOf } from "../../lib/utils";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function StatusButton({ status, busy, onSend, onAccept, onChat }) {
  if (status === "friend") {
    return (
      <button
        type="button"
        onClick={onChat}
        disabled={busy}
        className="btn btn-primary btn-xs gap-1"
      >
        {busy ? (
          <Loader2Icon className="w-3 h-3 animate-spin" />
        ) : (
          <MessageSquareIcon className="w-3 h-3" />
        )}
        Nhắn tin
      </button>
    );
  }
  if (status === "sent") {
    return (
      <span className="badge badge-ghost badge-sm gap-1 text-base-content/60">
        <CheckIcon className="w-3 h-3" /> Đã gửi lời mời
      </span>
    );
  }
  if (status === "received") {
    return (
      <button
        type="button"
        onClick={onAccept}
        disabled={busy}
        className="btn btn-primary btn-xs gap-1"
      >
        {busy ? (
          <Loader2Icon className="w-3 h-3 animate-spin" />
        ) : (
          <UserCheckIcon className="w-3 h-3" />
        )}
        Chấp nhận
      </button>
    );
  }
  if (status === "self") {
    return <span className="badge badge-ghost badge-sm">Bạn</span>;
  }
  return (
    <button
      type="button"
      onClick={onSend}
      disabled={busy}
      className="btn btn-outline btn-primary btn-xs gap-1"
    >
      {busy ? (
        <Loader2Icon className="w-3 h-3 animate-spin" />
      ) : (
        <UserPlusIcon className="w-3 h-3" />
      )}
      Kết bạn
    </button>
  );
}

export default function FriendsModal({ open, onClose, onOpenChat }) {
  const {
    friends,
    requests,
    refreshFriends,
    refreshRequests,
    searchUserByEmail,
    sendFriendRequest,
    respondFriendRequest,
    unfriend,
    createDirectConversation,
  } = useChat();

  const [tab, setTab] = useState("friends");
  const [email, setEmail] = useState("");
  const [found, setFound] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [confirmFriend, setConfirmFriend] = useState(null);
  const pendingUnfriendRef = useRef(false);
  const pollingRef = useRef(false);

  useEffect(() => {
    if (!open) return undefined;
    refreshFriends();
    refreshRequests();

    // Backend chưa fan-out sự kiện bạn bè realtime, nên khi mở Bạn bè
    // poll ngắn để danh sách tự cập nhật khi đối phương hủy kết bạn.
    const timer = window.setInterval(async () => {
      // Bỏ qua khi đang chờ server xoá, tránh dòng vừa xoá lạc quan
      // bị thêm lại trước khi thao tác hoàn tất.
      if (pendingUnfriendRef.current || pollingRef.current) return;
      pollingRef.current = true;
      try {
        await Promise.all([refreshFriends(), refreshRequests()]);
      } finally {
        pollingRef.current = false;
      }
    }, 2000);

    return () => window.clearInterval(timer);
  }, [open, refreshFriends, refreshRequests]);

  const q = email.trim().toLowerCase();
  const isEmail = EMAIL_RE.test(q);

  useEffect(() => {
    if (!open || !isEmail) return undefined;

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await searchUserByEmail(q);
        if (cancelled) return;
        setFound(data);
        setSearchError("");
      } catch (err) {
        if (cancelled) return;
        setFound(null);
        setSearchError(err?.message || "Không tìm thấy người dùng");
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, isEmail, open, searchUserByEmail]);

  const handleEmailChange = (event) => {
    const value = event.target.value;
    setEmail(value);

    if (EMAIL_RE.test(value.trim().toLowerCase())) {
      setSearching(true);
      setSearchError("");
    } else {
      setFound(null);
      setSearching(false);
      setSearchError("");
    }
  };

  const handleClearSearch = () => {
    setEmail("");
    setFound(null);
    setSearching(false);
    setSearchError("");
  };

  const handleSend = async (userId) => {
    setBusyId(idOf(userId));
    setError("");
    try {
      const data = await sendFriendRequest(userId);
      setFound((prev) =>
        prev && idOf(prev.id) === idOf(userId)
          ? {
              ...prev,
              status: data?.status || "sent",
              requestId: data?.requestId || prev.requestId,
            }
          : prev,
      );
    } catch (err) {
      setError(err?.message || "Không thể gửi lời mời");
    } finally {
      setBusyId("");
    }
  };

  const handleAcceptFound = async () => {
    if (!found?.requestId) return;
    setBusyId(idOf(found.id));
    setError("");
    try {
      await respondFriendRequest(found.requestId, true);
      // Kết bạn xong thì tạo luôn hội thoại trong danh sách (không tự mở)
      try {
        await createDirectConversation(found.id);
      } catch {
        // bỏ qua, có thể đã tồn tại hội thoại
      }
      setFound((prev) =>
        prev ? { ...prev, status: "friend", requestId: null } : prev,
      );
      refreshFriends();
    } catch (err) {
      setError(err?.message || "Không thể chấp nhận lời mời");
    } finally {
      setBusyId("");
    }
  };

  const handleRespond = async (requestId, accept, userId) => {
    setBusyId(requestId);
    setError("");
    try {
      await respondFriendRequest(requestId, accept);
      if (accept && userId) {
        try {
          await createDirectConversation(userId);
        } catch {
          // bỏ qua nếu đã có hội thoại
        }
      }
      refreshRequests();
      refreshFriends();
    } catch (err) {
      setError(err?.message || "Không thể xử lý lời mời");
    } finally {
      setBusyId("");
    }
  };

  const handleChat = async (userId) => {
    setBusyId(idOf(userId));
    setError("");
    try {
      const conv = await createDirectConversation(userId);
      onOpenChat?.(conv);
      onClose?.();
    } catch (err) {
      setError(err?.message || "Không thể mở hội thoại");
    } finally {
      setBusyId("");
    }
  };

  const askUnfriend = (friend) => {
    setError("");
    setConfirmFriend(friend);
  };

  const handleUnfriend = async () => {
    const friend = confirmFriend;
    const uid = idOf(friend?.id);
    if (!uid) return;
    // Đóng hộp thoại và cập nhật danh sách ngay, không chờ server.
    setConfirmFriend(null);
    setError("");
    pendingUnfriendRef.current = true;
    setFound((prev) =>
      prev && idOf(prev.id) === uid
        ? { ...prev, status: "none", requestId: null }
        : prev,
    );
    try {
      await unfriend(uid);
    } catch (err) {
      setError(err?.message || "Không thể hủy kết bạn");
    } finally {
      pendingUnfriendRef.current = false;
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Bạn bè"
        subtitle={`${friends.length} bạn bè · ${requests.length} lời mời`}
        wide
      >
      <div className="relative mb-3">
        <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-base-content/40" />
        <input
          type="text"
          value={email}
          onChange={handleEmailChange}
          placeholder="Tìm người dùng bằng email"
          className="input input-bordered w-full rounded-xl bg-base-100 pl-9 pr-9"
        />
        {email && (
          <button
            type="button"
            onClick={handleClearSearch}
            className="absolute right-2 top-1/2 -translate-y-1/2 btn btn-ghost btn-xs btn-circle"
            aria-label="Xóa"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {error && (
        <div className="mb-3 flex items-start gap-2 text-sm text-error bg-error/10 border border-error/20 rounded-xl px-3 py-2">
          <AlertCircleIcon className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isEmail && (
        <div className="mb-3">
          {searching ? (
            <div className="flex items-center justify-center py-4">
              <Loader2Icon className="w-5 h-5 animate-spin text-primary" />
            </div>
          ) : searchError ? (
            <div className="flex items-start gap-2 rounded-xl bg-base-300/40 px-3 py-2 text-xs text-base-content/60">
              <AlertCircleIcon className="w-4 h-4 shrink-0" />
              <span>{searchError}</span>
            </div>
          ) : found ? (
            <div className="flex items-center gap-3 rounded-xl border border-base-300 bg-base-100/60 p-2.5">
              <Avatar
                src={found.avatar}
                name={found.name}
                size={44}
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">
                  {found.name || "Người dùng"}
                </p>
                <p className="text-xs text-base-content/50 truncate flex items-center gap-1">
                  <MailIcon className="w-3 h-3" /> {found.email}
                </p>
              </div>
              <StatusButton
                status={found.status}
                busy={busyId === idOf(found.id)}
                onSend={() => handleSend(found.id)}
                onAccept={handleAcceptFound}
                onChat={() => handleChat(found.id)}
              />
            </div>
          ) : null}
        </div>
      )}

      <div role="tablist" className="tabs tabs-box bg-base-300/40 mb-3">
        <button
          type="button"
          role="tab"
          onClick={() => setTab("friends")}
          className={`tab flex-1 ${tab === "friends" ? "tab-active" : ""}`}
        >
          Bạn bè ({friends.length})
        </button>
        <button
          type="button"
          role="tab"
          onClick={() => setTab("requests")}
          className={`tab flex-1 ${tab === "requests" ? "tab-active" : ""}`}
        >
          Lời mời ({requests.length})
        </button>
      </div>

      {tab === "friends" &&
        (friends.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <UserPlusIcon className="w-10 h-10 text-base-content/20" />
            <p className="text-sm text-base-content/60">
              Chưa có bạn bè. Tìm bằng email ở trên để kết bạn.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {friends.map((f) => (
              <div
                key={idOf(f.id)}
                className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-base-300/40"
              >
                <Avatar src={f.avatar} name={f.name} size={42} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {f.name || "Người dùng"}
                  </p>
                  <p className="text-xs text-base-content/50 truncate">
                    {f.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleChat(f.id)}
                  disabled={busyId === idOf(f.id)}
                  className="btn btn-primary btn-xs gap-1"
                >
                  {busyId === idOf(f.id) ? (
                    <Loader2Icon className="w-3 h-3 animate-spin" />
                  ) : (
                    <MessageSquareIcon className="w-3 h-3" />
                  )}
                  Nhắn tin
                </button>
                <button
                  type="button"
                  onClick={() => askUnfriend(f)}
                  disabled={busyId === idOf(f.id)}
                  title="Hủy kết bạn"
                  aria-label={`Hủy kết bạn với ${f.name || "người này"}`}
                  className="btn btn-error btn-outline btn-xs gap-1"
                >
                  <UserMinusIcon className="w-3 h-3" />
                  Hủy kết bạn
                </button>
              </div>
            ))}
          </div>
        ))}

      {tab === "requests" &&
        (requests.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center">
            <UserCheckIcon className="w-10 h-10 text-base-content/20" />
            <p className="text-sm text-base-content/60">
              Không có lời mời kết bạn nào.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {requests.map((r) => (
              <div
                key={r.requestId}
                className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-base-300/40"
              >
                <Avatar
                  src={r.user?.avatar}
                  name={r.user?.name}
                  size={42}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {r.user?.name || "Người dùng"}
                  </p>
                  <p className="text-xs text-base-content/50 truncate">
                    {r.user?.email}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleRespond(r.requestId, true, r.user?.id)
                    }
                    disabled={busyId === r.requestId}
                    className="btn btn-primary btn-xs"
                  >
                    {busyId === r.requestId ? (
                      <Loader2Icon className="w-3 h-3 animate-spin" />
                    ) : (
                      "Chấp nhận"
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRespond(r.requestId, false)}
                    disabled={busyId === r.requestId}
                    className="btn btn-ghost btn-xs"
                  >
                    Từ chối
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))}
      </Modal>

      <Modal
        open={Boolean(confirmFriend)}
        onClose={() => setConfirmFriend(null)}
        title="Hủy kết bạn"
        subtitle="Bạn và người này sẽ không thể nhắn tin cho nhau cho đến khi kết bạn lại."
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmFriend(null)}
              className="btn btn-ghost btn-sm"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleUnfriend}
              className="btn btn-error btn-sm gap-1"
            >
              <UserMinusIcon className="w-4 h-4" />
              Hủy kết bạn
            </button>
          </>
        }
      >
        <div className="flex items-center gap-3 rounded-2xl border border-white/5 bg-base-200/50 p-3">
          <Avatar
            src={confirmFriend?.avatar}
            name={confirmFriend?.name}
            size={48}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {confirmFriend?.name || "Người dùng"}
            </p>
            <p className="truncate text-xs text-base-content/50">
              {confirmFriend?.email}
            </p>
          </div>
        </div>
        <p className="mt-3 text-sm text-base-content/70">
          Bạn có chắc chắn muốn hủy kết bạn với{" "}
          <strong>{confirmFriend?.name || "người này"}</strong>?
        </p>
      </Modal>
    </>
  );
}
