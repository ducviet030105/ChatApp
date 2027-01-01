import { useEffect, useState } from "react";
import {
  ExternalLinkIcon,
  FileTextIcon,
  PhoneIcon,
  PhoneMissedIcon,
  PhoneOffIcon,
  VideoIcon,
  BanIcon,
  Trash2Icon,
} from "lucide-react";
import Avatar from "../common/Avatar";
import {
  onCallSessionChange,
  resolveCallState,
} from "../../lib/callState";
import {
  fileNameFromUrl,
  formatClock,
  idOf,
  isImageUrl,
  parseCallMessage,
  systemText,
} from "../../lib/utils";

const CALL_STATUS = {
  ringing: {
    label: "Đang đổ chuông",
    dot: "bg-emerald-300 animate-pulse",
    text: "text-emerald-100",
    iconBox: "bg-white/15",
  },
  connecting: {
    label: "Đang kết nối",
    dot: "bg-sky-300 animate-pulse",
    text: "text-sky-100",
    iconBox: "bg-white/15",
  },
  ongoing: {
    label: "Cuộc gọi đang diễn ra",
    dot: "bg-emerald-400 animate-pulse",
    text: "text-emerald-200",
    iconBox: "bg-white/15",
    action: "Tham gia",
    actionClass: "bg-white/20 hover:bg-white/30",
  },
  completed: {
    label: "Cuộc gọi đã kết thúc",
    dot: "bg-white/60",
    text: "text-white/75",
    iconBox: "bg-white/15",
    action: "Gọi lại",
    actionClass: "bg-white/20 hover:bg-white/30",
  },
  ended: {
    label: "Cuộc gọi đã kết thúc",
    dot: "bg-red-400",
    text: "text-red-200",
    iconBox: "bg-red-500/25 text-red-200",
    bubble: "border border-red-400/50 bg-red-500/15 text-red-50",
    action: "Gọi lại",
    actionClass: "bg-red-500/25 text-red-50 hover:bg-red-500/35",
  },
  missed: {
    label: "Cuộc gọi bỏ lỡ",
    dot: "bg-orange-400",
    text: "text-orange-200",
    iconBox: "bg-orange-500/25 text-orange-200",
    bubble: "border border-orange-400/50 bg-orange-500/15 text-orange-50",
    action: "Gọi lại",
    actionClass: "bg-orange-500/25 text-orange-50 hover:bg-orange-500/35",
  },
  declined: {
    label: "Cuộc gọi đã bị từ chối",
    dot: "bg-red-400",
    text: "text-red-200",
    iconBox: "bg-red-500/25 text-red-200",
    bubble: "border border-red-400/50 bg-red-500/15 text-red-50",
    action: "Gọi lại",
    actionClass: "bg-red-500/25 text-red-50 hover:bg-red-500/35",
  },
};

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
  onCallAgain,
  onJoinCall,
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
  const call = !deleted && !attachment ? parseCallMessage(text) : null;
  const callUrl = call?.url || "";
  const callMessageId = call ? idOf(message?.id ?? message?._id) : "";

  // Cập nhật trạng thái cuộc gọi theo thời gian và phiên gọi trong web
  const [now, setNow] = useState(() => Date.now());
  const [, setSessionVersion] = useState(0);
  useEffect(() => {
    if (!callUrl) return undefined;
    const syncNow = () => setNow(Date.now());
    const unsubscribe = onCallSessionChange(() =>
      setSessionVersion((v) => v + 1),
    );
    const timer = window.setInterval(syncNow, 5_000);
    const onVisible = () => {
      if (typeof document !== "undefined" && !document.hidden) syncNow();
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisible);
    }
    return () => {
      unsubscribe();
      window.clearInterval(timer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisible);
      }
    };
  }, [callUrl]);

  const callState = call
    ? resolveCallState({
        isMine,
        createdAt: message?.createdAt,
        url: call.url,
        messageId: callMessageId,
        now,
      })
    : null;
  const callStatus = callState
    ? CALL_STATUS[callState] || CALL_STATUS.ongoing
    : null;
  const isOldCall =
    callState === "completed" ||
    callState === "ended" ||
    callState === "missed" ||
    callState === "declined";
  const handleJoinCall = () => {
    if (!call || typeof onJoinCall !== "function") return;
    onJoinCall({
      url: call.url,
      video: call.video,
      messageId: callMessageId,
    });
  };
  const handleCallAgain = () => {
    if (call && typeof onCallAgain === "function") {
      onCallAgain(call.video);
    }
  };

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
        ) : call ? (
          <div
            data-call-state={callState}
            className={`flex w-fit max-w-[min(100%,21rem)] items-center gap-3 rounded-[20px] px-3.5 py-3 text-white ${
              callStatus.bubble || (isMine ? mineBubble : otherBubble)
            }`}
          >
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${callStatus.iconBox}`}
            >
              {callState === "missed" ? (
                <PhoneMissedIcon className="h-5 w-5" />
              ) : callState === "ended" ||
                callState === "completed" ||
                callState === "declined" ? (
                <PhoneOffIcon className="h-5 w-5" />
              ) : call.video ? (
                <VideoIcon className="h-5 w-5" />
              ) : (
                <PhoneIcon className="h-5 w-5" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">
                {isGroup
                  ? call.video
                    ? "Cuộc gọi video nhóm"
                    : "Cuộc gọi thoại nhóm"
                  : call.video
                    ? "Cuộc gọi video"
                    : "Cuộc gọi thoại"}
              </span>
              <span
                className={`mt-0.5 flex items-center gap-1.5 text-[11px] ${callStatus.text}`}
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${callStatus.dot}`}
                />
                {callStatus.label}
              </span>
            </span>
            {isOldCall ? (
              typeof onCallAgain === "function" ? (
                <button
                  type="button"
                  onClick={handleCallAgain}
                  aria-label={`Gọi lại ${
                    call.video ? "cuộc gọi video" : "cuộc gọi thoại"
                  }`}
                  className={`btn btn-xs shrink-0 gap-1 rounded-full border-0 ${callStatus.actionClass}`}
                >
                  {callStatus.action}
                  {call.video ? (
                    <VideoIcon className="h-3.5 w-3.5" />
                  ) : (
                    <PhoneIcon className="h-3.5 w-3.5" />
                  )}
                </button>
              ) : (
                <a
                  href={call.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Gọi lại ${
                    call.video ? "cuộc gọi video" : "cuộc gọi thoại"
                  }`}
                  className={`btn btn-xs shrink-0 gap-1 rounded-full border-0 ${callStatus.actionClass}`}
                >
                  {callStatus.action}
                  <ExternalLinkIcon className="h-3.5 w-3.5" />
                </a>
              )
            ) : callState === "ongoing" ? (
              typeof onJoinCall === "function" ? (
                <button
                  type="button"
                  onClick={handleJoinCall}
                  aria-label={`${callStatus.action} ${
                    call.video ? "cuộc gọi video" : "cuộc gọi thoại"
                  }`}
                  className={`btn btn-xs shrink-0 gap-1 rounded-full border-0 ${callStatus.actionClass}`}
                >
                  {callStatus.action}
                  {call.video ? (
                    <VideoIcon className="h-3.5 w-3.5" />
                  ) : (
                    <PhoneIcon className="h-3.5 w-3.5" />
                  )}
                </button>
              ) : (
                <a
                  href={call.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${callStatus.action} ${
                    call.video ? "cuộc gọi video" : "cuộc gọi thoại"
                  }`}
                  className={`btn btn-xs shrink-0 gap-1 rounded-full border-0 ${callStatus.actionClass}`}
                >
                  {callStatus.action}
                  <ExternalLinkIcon className="h-3.5 w-3.5" />
                </a>
              )
            ) : null}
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
