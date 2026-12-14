import { MessageSquareIcon, UserPlusIcon, XIcon } from "lucide-react";
import Avatar from "../common/Avatar";

/**
 * Các thẻ thông báo nổi ở góc phải màn hình.
 * items: [{ id, type: "message" | "friend_request", title, body, avatar, conversationId }]
 */
export default function NotificationStack({ items, onDismiss, onOpen }) {
  if (!items?.length) return null;

  return (
    <div className="pointer-events-none fixed right-3 top-3 z-[100] flex w-[min(92vw,22rem)] flex-col gap-2">
      {items.map((n) => (
        <div
          key={n.id}
          role="button"
          tabIndex={0}
          onClick={() => onOpen?.(n)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onOpen?.(n);
            }
          }}
          className="pointer-events-auto flex cursor-pointer items-start gap-3 rounded-2xl border border-base-300 bg-base-100/95 p-3 shadow-xl backdrop-blur transition hover:bg-base-200"
        >
          {n.avatar ? (
            <Avatar src={n.avatar} name={n.title} size={38} />
          ) : (
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                n.type === "friend_request"
                  ? "bg-secondary/15 text-secondary"
                  : "bg-primary/15 text-primary"
              }`}
            >
              {n.type === "friend_request" ? (
                <UserPlusIcon className="h-4 w-4" />
              ) : (
                <MessageSquareIcon className="h-4 w-4" />
              )}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">
              {n.title}
            </p>
            <p className="line-clamp-2 break-words text-xs text-base-content/60">
              {n.body}
            </p>
            <p className="mt-0.5 text-[10px] text-base-content/40">
              {n.type === "friend_request"
                ? "Lời mời kết bạn"
                : "Tin nhắn mới"}{" "}
              · Vừa xong
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDismiss?.(n.id);
            }}
            className="btn btn-ghost btn-xs btn-circle shrink-0"
            aria-label="Đóng thông báo"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
