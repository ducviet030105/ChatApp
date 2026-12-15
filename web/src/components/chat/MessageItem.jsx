import { BanIcon, FileTextIcon, Trash2Icon } from "lucide-react";
import Avatar from "../common/Avatar";
import {
  fileNameFromUrl,
  formatClock,
  isImageUrl,
  systemText,
} from "../../lib/utils";

function LinkifiedText({ text }) {
  const parts = String(text).split(/(https?:\/\/[^\s]+)/g);
  return (
    <>
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="underline break-all hover:opacity-80"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </a>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

export default function MessageItem({
  message,
  isMine,
  isGroup,
  showAvatar,
  showName,
  showTime = true,
  onImageClick,
  onDelete,
}) {
  const deleted = Boolean(message?.deleted);
  const attachment = deleted ? "" : message?.attachment || "";
  const isImage = !deleted && isImageUrl(attachment);
  const isFile = !deleted && Boolean(attachment) && !isImage;
  const text = deleted ? "" : message?.content || "";
  const sender = message?.sender || {};
  const fileLabel = fileNameFromUrl(attachment);
  const showText = !deleted && text && !(isFile && text === fileLabel);
  const timeLabel = showTime ? formatClock(message?.createdAt) : "";

  // Tin hệ thống (rời nhóm, bị xóa...) hiển thị như một nhãn ở giữa
  const system = systemText(text);
  if (system) {
    return (
      <div className="tami-msg-in flex justify-center my-1.5">
        <span className="rounded-full bg-base-300/50 px-3 py-1 text-center text-[11px] text-base-content/55">
          {system}
        </span>
      </div>
    );
  }

  const bubbleShape =
    "rounded-[20px] px-3.5 py-2.5 text-[15px] leading-relaxed";
  const mineBubble = "bg-[#1E88E5] text-white";
  const otherBubble = "bg-[#262626] text-[#F5F5F5]";

  return (
    <div
      className={`tami-msg-in group flex gap-2 ${
        isMine ? "justify-end" : "justify-start"
      }`}
    >
      {!isMine && isGroup && (
        <div className="w-8 shrink-0 self-end">
          {showAvatar ? (
            <Avatar src={sender.avatar} name={sender.name} size={32} />
          ) : null}
        </div>
      )}

      {isMine && !deleted && onDelete && (
        <button
          type="button"
          onClick={() => onDelete(message)}
          title="Thu hồi tin nhắn"
          className="mb-1 self-end rounded-full p-1.5 text-base-content/40 opacity-0 pointer-events-none transition hover:bg-base-300/60 hover:text-error focus:opacity-100 focus:pointer-events-auto group-hover:opacity-100 group-hover:pointer-events-auto max-sm:opacity-100 max-sm:pointer-events-auto"
        >
          <Trash2Icon className="w-3.5 h-3.5" />
        </button>
      )}

      <div
        className={`flex max-w-[min(78%,38rem)] flex-col ${
          isMine ? "items-end" : "items-start"
        }`}
      >
        {isGroup && !isMine && showName && (
          <span className="mb-0.5 px-1 text-[11px] text-white/55">
            {sender.name || "Người dùng"}
          </span>
        )}

        {deleted ? (
          <div
            className={`${bubbleShape} border border-dashed border-base-300 bg-base-300/40 text-base-content/50`}
          >
            <p className="flex items-center gap-1.5 text-sm italic">
              <BanIcon className="w-3.5 h-3.5 shrink-0" />
              Tin nhắn đã được thu hồi
            </p>
          </div>
        ) : isFile ? (
          <div
            className={`flex w-fit max-w-[min(100%,20rem)] flex-col gap-2 rounded-[20px] px-3 py-2.5 text-white ${
              isMine ? "bg-[#1E88E5]" : "bg-[#262626]"
            }`}
          >
            <a
              href={attachment}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-xl transition hover:opacity-80"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20">
                <FileTextIcon className="h-5 w-5 text-white/90" />
              </span>
              <span className="min-w-0 break-words text-[15px] leading-snug text-white/95">
                {fileLabel}
              </span>
            </a>
            {showText && (
              <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-white/95">
                <LinkifiedText text={text} />
              </p>
            )}
          </div>
        ) : isImage ? (
          <>
            <button
              type="button"
              onClick={() => onImageClick?.(attachment)}
              className="block w-fit max-w-[min(72vw,22rem)] overflow-hidden rounded-[18px]"
            >
              <img
                src={attachment}
                alt={fileLabel || "attachment"}
                loading="lazy"
                className="block max-h-80 w-auto max-w-full object-contain"
              />
            </button>
            {showText && (
              <div
                className={`${bubbleShape} mt-1.5 ${
                  isMine ? mineBubble : otherBubble
                }`}
              >
                <p className="whitespace-pre-wrap break-words">
                  <LinkifiedText text={text} />
                </p>
              </div>
            )}
          </>
        ) : (
          <div className={`${bubbleShape} ${isMine ? mineBubble : otherBubble}`}>
            <p className="whitespace-pre-wrap break-words">
              <LinkifiedText text={text} />
            </p>
          </div>
        )}

        {showTime && timeLabel && (
          <span
            className={`mt-1 px-1 text-[11px] leading-none text-white/45 ${
              isMine ? "text-right" : "text-left"
            }`}
          >
            {timeLabel}
          </span>
        )}
      </div>
    </div>
  );
}
