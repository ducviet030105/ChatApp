import {
  BanIcon,
  DownloadIcon,
  FileTextIcon,
  Trash2Icon,
} from "lucide-react";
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

  return (
    <div
      className={`tami-msg-in group flex gap-2 ${
        isMine ? "justify-end" : "justify-start"
      }`}
    >
      {!isMine && (
        <div className="w-8 shrink-0 self-end">
          {showAvatar ? (
            <Avatar
              src={sender.avatar}
              name={sender.name}
              size={32}
            />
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
        className={`flex flex-col max-w-[min(72%,40rem)] ${
          isMine ? "items-end" : "items-start"
        }`}
      >
        {isGroup && !isMine && showName && (
          <span className="text-[11px] text-base-content/50 mb-0.5 px-1">
            {sender.name || "Người dùng"}
          </span>
        )}

        <div
          className={`px-3 py-2 rounded-2xl shadow-sm ${
            deleted
              ? "bg-base-300/40 text-base-content/50 rounded-br-md border border-dashed border-base-300"
              : isMine
                ? "bg-[#2065EC] text-white rounded-br-md shadow-[#2065EC]/20"
                : "bg-base-300/50 text-base-content/95 rounded-bl-md"
          }`}
        >
          {deleted && (
            <p className="flex items-center gap-1.5 text-sm italic">
              <BanIcon className="w-3.5 h-3.5 shrink-0" />
              Tin nhắn đã được thu hồi
            </p>
          )}

          {isImage && (
            <button
              type="button"
              onClick={() => onImageClick?.(attachment)}
              className="block mb-1"
            >
              <img
                src={attachment}
                alt="attachment"
                loading="lazy"
                className="max-h-64 max-w-full rounded-xl object-cover bg-base-300/50"
              />
            </button>
          )}

          {isFile && (
            <a
              href={attachment}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center gap-2 text-sm rounded-lg px-2 py-1.5 ${
                isMine
                  ? "bg-black/10 hover:bg-black/20"
                  : "bg-base-100/60 hover:bg-base-100"
              }`}
            >
              <FileTextIcon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-[15rem]">
                {fileLabel}
              </span>
              <DownloadIcon className="w-4 h-4 shrink-0 opacity-70" />
            </a>
          )}

          {showText && (
            <p
              className={`text-sm whitespace-pre-wrap break-words ${
                isImage || isFile ? "mt-1" : ""
              }`}
            >
              <LinkifiedText text={text} />
            </p>
          )}

          <p
            className={`text-[10px] mt-1 text-right ${
              isMine && !deleted
                ? "text-white/75"
                : "text-base-content/50"
            }`}
          >
            {formatClock(message?.createdAt)}
          </p>
        </div>
      </div>
    </div>
  );
}
