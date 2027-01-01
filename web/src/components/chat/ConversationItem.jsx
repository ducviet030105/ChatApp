import { FileTextIcon, ImageIcon, UsersIcon } from "lucide-react";
import Avatar from "../common/Avatar";
import {
  formatConversationTime,
  idOf,
  isImageUrl,
  parseCallMessage,
  systemText,
} from "../../lib/utils";

export default function ConversationItem({
  conversation,
  meId,
  active,
  unread = 0,
  onClick,
}) {
  const isDirect = conversation.type === "direct";
  const other = isDirect
    ? conversation.participants?.find(
        (p) => idOf(p) !== idOf(meId),
      )
    : null;

  const name = isDirect
    ? other?.name || "Người dùng"
    : conversation.name || "Nhóm";
  const avatar = isDirect ? other?.avatar : conversation.avatar;
  const last = conversation.lastMessage;
  const call = parseCallMessage(last?.content);

  const preview = last?.deleted
    ? "Tin nhắn đã được thu hồi"
    : call
      ? call.video
        ? "Cuộc gọi video"
        : "Cuộc gọi thoại"
      : systemText(last?.content) ||
        last?.content?.trim() ||
        (last?.attachment
          ? isImageUrl(last.attachment)
            ? "Đã gửi một ảnh"
            : "Đã gửi một tệp"
          : "Chưa có tin nhắn");

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left transition border ${
        active
          ? "bg-primary/12 border-primary/25 shadow-sm shadow-primary/10"
          : "hover:bg-white/5 border-transparent"
      }`}
    >
      <Avatar
        src={avatar}
        name={name}
        isGroup={!isDirect}
        size={46}
      />

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5">
            {!isDirect && (
              <UsersIcon className="h-3.5 w-3.5 shrink-0 text-base-content/40" />
            )}
            <span
              className={`font-medium text-sm truncate ${
                active ? "text-primary" : "text-base-content/95"
              }`}
            >
              {name}
            </span>
          </span>
          <span className="text-[11px] text-base-content/40 shrink-0">
            {formatConversationTime(
              last?.createdAt || conversation.updatedAt,
            )}
          </span>
        </div>
        <div className="flex items-center gap-1 text-xs text-base-content/50 mt-0.5">
          {last?.attachment &&
            (isImageUrl(last.attachment) ? (
              <ImageIcon className="w-3 h-3 shrink-0" />
            ) : (
              <FileTextIcon className="w-3 h-3 shrink-0" />
            ))}
          <span
            className={`truncate flex-1 ${
              unread > 0
                ? "font-semibold text-base-content/85"
                : ""
            }`}
          >
            {preview}
          </span>
          {unread > 0 && (
            <span className="badge badge-primary badge-xs shrink-0 font-semibold">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
