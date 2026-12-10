import { useEffect, useState } from "react";
import {
  AlertCircleIcon,
  CrownIcon,
  ImageIcon,
  Loader2Icon,
  LogOutIcon,
  MessageSquareIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  UserMinusIcon,
  UserPlusIcon,
} from "lucide-react";
import Modal from "../common/Modal";
import Avatar from "../common/Avatar";
import AddMembersModal from "./AddMembersModal";
import ImageLightbox from "../common/ImageLightbox";
import { useChat } from "../../contexts/ChatContext";
import { idOf, SYSTEM_PREFIX } from "../../lib/utils";

export default function ConversationInfoModal({
  open,
  inline = false,
  conversationId,
  onClose,
  onLeft,
  onOpenChat,
}) {
  const {
    meId,
    getConversationInfo,
    conversationVersion,
    friendStatuses,
    fetchFriendStatus,
    sendFriendRequest,
    respondFriendRequest,
    createDirectConversation,
    removeMember,
    setAdmin,
    leaveGroup,
    sendMessage,
  } = useChat();

  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("photos");
  const [addOpen, setAddOpen] = useState(false);
  const [lightbox, setLightbox] = useState("");
  const [acting, setActing] = useState("");

  useEffect(() => {
    if (!open || !conversationId) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    getConversationInfo(conversationId)
      .then((data) => {
        if (cancelled) return;
        setInfo(data);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || "Không thể tải thông tin");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, conversationId, conversationVersion, getConversationInfo]);

  useEffect(() => {
    if (!open) return;
    setTab("photos");
    setLightbox("");
    setAddOpen(false);
    setActing("");
  }, [open, conversationId]);

  const isGroup = info?.type === "group";
  const members = info?.participants || [];
  const myName =
    members.find((p) => idOf(p.id) === idOf(meId))?.name || "Thành viên";
  const other = !isGroup
    ? members.find((p) => idOf(p.id) !== idOf(meId))
    : null;
  const statusInfo = other ? friendStatuses[idOf(other.id)] : null;
  const status = statusInfo?.status;

  const iAmLeader =
    isGroup && idOf(info?.createdBy) === idOf(meId);
  const iAmAdmin =
    isGroup &&
    (iAmLeader ||
      (info?.admins || []).some((a) => idOf(a) === idOf(meId)));
  const canAddMembers = iAmLeader || iAmAdmin;

  useEffect(() => {
    if (!open || !other?.id || status) return;
    fetchFriendStatus(other.id);
  }, [open, other?.id, status, fetchFriendStatus]);

  const handleFriendAction = async () => {
    if (!other) return;
    setActing("friend");
    setError("");
    try {
      if (status === "none") {
        await sendFriendRequest(other.id);
      } else if (status === "received" && statusInfo?.requestId) {
        await respondFriendRequest(statusInfo.requestId, true);
      }
    } catch (err) {
      setError(err?.message || "Không thể thực hiện");
    } finally {
      setActing("");
    }
  };

  const handleChat = async () => {
    if (!other) return;
    setActing("chat");
    setError("");
    try {
      const conv = await createDirectConversation(other.id);
      onOpenChat?.(conv);
      onClose?.();
    } catch (err) {
      setError(err?.message || "Không thể mở hội thoại");
    } finally {
      setActing("");
    }
  };

  const handleRemove = async (member) => {
    if (
      !window.confirm(
        `Xoá ${member.name || "thành viên này"} khỏi nhóm?`,
      )
    ) {
      return;
    }
    setActing(idOf(member.id));
    setError("");
    try {
      sendMessage(
        conversationId,
        `${SYSTEM_PREFIX}${member.name || "Thành viên"} đã bị xóa khỏi nhóm`,
      );
      await removeMember(conversationId, idOf(member.id));
    } catch (err) {
      setError(err?.message || "Không thể xoá thành viên");
    } finally {
      setActing("");
    }
  };

  const handleToggleAdmin = async (member, makeAdmin) => {
    setActing(idOf(member.id));
    setError("");
    try {
      await setAdmin(conversationId, idOf(member.id), makeAdmin);
    } catch (err) {
      setError(err?.message || "Không thể phân quyền");
    } finally {
      setActing("");
    }
  };

  const handleLeave = async () => {
    if (!window.confirm("Bạn chắc chắn muốn rời nhóm?")) return;
    setActing("leave");
    setError("");
    try {
      // Báo cho cả nhóm trước khi rời (tin nhắn hệ thống)
      sendMessage(
        conversationId,
        `${SYSTEM_PREFIX}${myName} đã rời nhóm`,
      );
      await new Promise((resolve) => setTimeout(resolve, 350));
      await leaveGroup(conversationId);
      onLeft?.();
      onClose?.();
    } catch (err) {
      setError(err?.message || "Không thể rời nhóm");
    } finally {
      setActing("");
    }
  };

  const roleOf = (p) => {
    const uid = idOf(p.id);
    if (idOf(info?.createdBy) === uid) return "leader";
    if ((info?.admins || []).some((a) => idOf(a) === uid)) {
      return "admin";
    }
    return "member";
  };

  const title = isGroup
    ? info?.name || "Nhóm"
    : other?.name || "Thông tin";
  const avatar = isGroup ? info?.avatar : other?.avatar;

  const photos = (
    <>
      {info?.images?.length ? (
        <div className="grid grid-cols-3 gap-2">
          {info.images.map((img) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setLightbox(img.url)}
              className="aspect-square rounded-xl overflow-hidden bg-base-300"
            >
              <img
                src={img.url}
                alt="media"
                loading="lazy"
                className="w-full h-full object-cover hover:scale-105 transition"
              />
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 py-10 text-center">
          <ImageIcon className="w-10 h-10 text-base-content/20" />
          <p className="text-sm text-base-content/60">
            Chưa có ảnh nào trong cuộc trò chuyện.
          </p>
        </div>
      )}
    </>
  );

  return (
    <>
      <Modal
        open={open}
        inline={inline}
        onClose={onClose}
        title={title}
        subtitle={
          isGroup
            ? `${members.length} thành viên`
            : other?.email || ""
        }
        wide={!inline}
        footer={
          isGroup ? (
            <button
              type="button"
              onClick={handleLeave}
              disabled={acting === "leave"}
              className="btn btn-error btn-outline btn-sm gap-1"
            >
              {acting === "leave" ? (
                <Loader2Icon className="w-4 h-4 animate-spin" />
              ) : (
                <LogOutIcon className="w-4 h-4" />
              )}
              Rời nhóm
            </button>
          ) : null
        }
      >
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2Icon className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : error && !info ? (
          <div className="flex items-start gap-2 text-sm text-error bg-error/10 border border-error/20 rounded-xl px-3 py-2">
            <AlertCircleIcon className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : !info ? (
          <p className="text-sm text-base-content/60 text-center py-8">
            Không có thông tin.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col items-center text-center gap-2">
              <Avatar
                src={avatar}
                name={title}
                size={88}
                isGroup={isGroup}
              />
              <div>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="text-xs text-base-content/50">
                  {isGroup
                    ? `${members.length} thành viên`
                    : other?.email}
                </p>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 text-sm text-error bg-error/10 border border-error/20 rounded-xl px-3 py-2">
                <AlertCircleIcon className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {!isGroup && (
              <div className="grid w-full grid-cols-2 gap-2">
                {status === "friend" && (
                  <span className="btn btn-success btn-sm pointer-events-none gap-1">
                    <UserCheckIcon className="w-4 h-4" /> Bạn bè
                  </span>
                )}
                {status === "sent" && (
                  <span className="btn btn-ghost btn-sm pointer-events-none">
                    Đã gửi lời mời
                  </span>
                )}
                {status === "self" && (
                  <span className="btn btn-ghost btn-sm pointer-events-none">
                    Đây là bạn
                  </span>
                )}
                {status === "none" && (
                  <button
                    type="button"
                    onClick={handleFriendAction}
                    disabled={acting === "friend"}
                    className="btn btn-outline btn-primary btn-sm gap-1"
                  >
                    {acting === "friend" ? (
                      <Loader2Icon className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserPlusIcon className="w-4 h-4" />
                    )}
                    Kết bạn
                  </button>
                )}
                {status === "received" && (
                  <button
                    type="button"
                    onClick={handleFriendAction}
                    disabled={acting === "friend"}
                    className="btn btn-primary btn-sm gap-1"
                  >
                    {acting === "friend" ? (
                      <Loader2Icon className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserCheckIcon className="w-4 h-4" />
                    )}
                    Chấp nhận lời mời
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleChat}
                  disabled={acting === "chat"}
                  className="btn btn-primary btn-sm gap-1"
                >
                  {acting === "chat" ? (
                    <Loader2Icon className="w-4 h-4 animate-spin" />
                  ) : (
                    <MessageSquareIcon className="w-4 h-4" />
                  )}
                  Nhắn tin
                </button>
              </div>
            )}

            {isGroup ? (
              <>
                <div
                  role="tablist"
                  className="tabs tabs-box bg-base-300/40"
                >
                  <button
                    type="button"
                    role="tab"
                    onClick={() => setTab("photos")}
                    className={`tab flex-1 ${
                      tab === "photos" ? "tab-active" : ""
                    }`}
                  >
                    Ảnh ({info.images?.length || 0})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    onClick={() => setTab("members")}
                    className={`tab flex-1 ${
                      tab === "members" ? "tab-active" : ""
                    }`}
                  >
                    Thành viên ({members.length})
                  </button>
                </div>

                {tab === "photos" ? (
                  photos
                ) : (
                  <div className="flex flex-col gap-1">
                    {canAddMembers && (
                      <button
                        type="button"
                        onClick={() => setAddOpen(true)}
                        className="flex items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-base-300/40 text-primary"
                      >
                        <span className="w-[42px] h-[42px] rounded-full bg-primary/15 flex items-center justify-center">
                          <UserPlusIcon className="w-5 h-5" />
                        </span>
                        <span className="text-sm font-semibold">
                          Thêm thành viên
                        </span>
                      </button>
                    )}

                    {members.map((p) => {
                      const uid = idOf(p.id);
                      const role = roleOf(p);
                      const isMe = uid === idOf(meId);
                      const busy = acting === uid;
                      const canRemove =
                        !isMe &&
                        role !== "leader" &&
                        (iAmLeader ||
                          (iAmAdmin && role === "member"));
                      const canToggleAdmin =
                        iAmLeader && !isMe && role !== "leader";

                      return (
                        <div
                          key={uid}
                          className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-base-300/40"
                        >
                          <Avatar
                            src={p.avatar}
                            name={p.name}
                            size={42}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-medium truncate">
                                {p.name}
                                {isMe ? " (Bạn)" : ""}
                              </p>
                              {role === "leader" && (
                                <span className="badge badge-warning badge-xs gap-0.5">
                                  <CrownIcon className="w-2.5 h-2.5" />
                                  Trưởng
                                </span>
                              )}
                              {role === "admin" && (
                                <span className="badge badge-info badge-xs gap-0.5">
                                  <ShieldCheckIcon className="w-2.5 h-2.5" />
                                  Phó
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-base-content/50 truncate">
                              {p.email}
                            </p>
                          </div>

                          {busy ? (
                            <Loader2Icon className="w-4 h-4 animate-spin text-primary" />
                          ) : (
                            <div className="flex items-center gap-1">
                              {canToggleAdmin && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleAdmin(
                                      p,
                                      role !== "admin",
                                    )
                                  }
                                  className="btn btn-ghost btn-xs"
                                  title={
                                    role === "admin"
                                      ? "Bỏ quyền phó nhóm"
                                      : "Đặt làm phó nhóm"
                                  }
                                >
                                  <ShieldCheckIcon
                                    className={`w-4 h-4 ${
                                      role === "admin"
                                        ? "text-info"
                                        : "text-base-content/40"
                                    }`}
                                  />
                                </button>
                              )}
                              {canRemove && (
                                <button
                                  type="button"
                                  onClick={() => handleRemove(p)}
                                  className="btn btn-ghost btn-xs text-error"
                                  title="Xoá khỏi nhóm"
                                >
                                  <UserMinusIcon className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              photos
            )}
          </div>
        )}
      </Modal>

      <AddMembersModal
        open={addOpen}
        conversationId={conversationId}
        existingIds={members.map((m) => m.id)}
        onClose={() => setAddOpen(false)}
        onAdded={() => setAddOpen(false)}
      />

      <ImageLightbox url={lightbox} onClose={() => setLightbox("")} />
    </>
  );
}
