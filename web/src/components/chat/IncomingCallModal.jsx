import { useEffect, useRef, useState } from "react";
import {
  Loader2Icon,
  MicIcon,
  MicOffIcon,
  PhoneIcon,
  PhoneOffIcon,
  VideoIcon,
  VideoOffIcon,
} from "lucide-react";
import Avatar from "../common/Avatar";
import { playIncomingRingtone } from "../../lib/notify";

/**
 * Hộp thoại cuộc gọi đến kiểu Messenger: đổ chuông, rung chuông,
 * cho phép chọn camera/micrô rồi Chấp nhận hoặc Từ chối.
 */
export default function IncomingCallModal({
  call,
  onRing,
  onAccept,
  onDecline,
}) {
  const isGroup =
    call?.conversation?.type === "group" ||
    call?.conversationType === "group";
  const caller = call?.caller || {};
  const conversation = call?.conversation || {};
  const displayName = isGroup
    ? conversation.name || call?.conversationName || "Nhóm"
    : caller.name || "Người dùng";
  const avatarSrc = isGroup
    ? conversation.avatar || call?.conversationAvatar || ""
    : caller.avatar || "";
  const video = call?.video !== false;

  const [cameraOn, setCameraOn] = useState(video);
  const [micOn, setMicOn] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const onRingRef = useRef(onRing);

  useEffect(() => {
    onRingRef.current = onRing;
  }, [onRing]);

  useEffect(() => {
    if (!call?.callId) return undefined;
    const stopRingtone = playIncomingRingtone();
    onRingRef.current?.(call.callId);
    return stopRingtone;
  }, [call?.callId]);

  const handleAccept = async () => {
    if (busy) return;
    setBusy("accept");
    setError("");
    try {
      await onAccept?.({ cameraOn, micOn });
    } catch (err) {
      setError(err?.message || "Không thể tham gia cuộc gọi");
      setBusy("");
    }
  };

  const handleDecline = async () => {
    if (busy) return;
    setBusy("decline");
    setError("");
    try {
      await onDecline?.();
    } catch (err) {
      setError(err?.message || "Không thể từ chối cuộc gọi");
      setBusy("");
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/70 px-4 text-white backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Cuộc gọi đến"
    >
      <div className="tami-glass w-full max-w-sm rounded-3xl border border-white/15 bg-base-200/95 p-6 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-28 w-28 items-center justify-center rounded-full bg-white/10 ring-4 ring-emerald-400/30 animate-pulse">
          <Avatar src={avatarSrc} name={displayName} size={104} isGroup={isGroup} />
        </div>

        <p className="text-xs font-medium uppercase tracking-wider text-emerald-300">
          {isGroup ? "Cuộc gọi nhóm đến" : "Cuộc gọi đến"}
        </p>
        <h2 className="mt-1 truncate text-xl font-semibold">{displayName}</h2>
        <p className="mt-1 text-sm text-base-content/65">
          {isGroup
            ? `${caller.name || "Một thành viên"} đang gọi ${video ? "video" : "thoại"} nhóm`
            : `Đang gọi ${video ? "video" : "thoại"} cho bạn...`}
        </p>

        <div className="mt-5 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setCameraOn((value) => !value)}
            aria-pressed={cameraOn}
            aria-label={cameraOn ? "Tắt camera" : "Bật camera"}
            className={`btn btn-sm gap-1.5 rounded-full border normal-case ${
              cameraOn
                ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-100"
                : "border-white/15 bg-white/10 text-white/65"
            }`}
          >
            {cameraOn ? (
              <VideoIcon className="h-4 w-4" />
            ) : (
              <VideoOffIcon className="h-4 w-4" />
            )}
            Camera
          </button>
          <button
            type="button"
            onClick={() => setMicOn((value) => !value)}
            aria-pressed={micOn}
            aria-label={micOn ? "Tắt micrô" : "Bật micrô"}
            className={`btn btn-sm gap-1.5 rounded-full border normal-case ${
              micOn
                ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-100"
                : "border-white/15 bg-white/10 text-white/65"
            }`}
          >
            {micOn ? (
              <MicIcon className="h-4 w-4" />
            ) : (
              <MicOffIcon className="h-4 w-4" />
            )}
            Micrô
          </button>
        </div>

        {error && <p className="mt-3 text-xs text-rose-300">{error}</p>}

        <div className="mt-6 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={handleDecline}
            disabled={Boolean(busy)}
            aria-label="Từ chối cuộc gọi"
            className="btn btn-error h-14 w-14 rounded-full p-0"
          >
            {busy === "decline" ? (
              <Loader2Icon className="h-5 w-5 animate-spin" />
            ) : (
              <PhoneOffIcon className="h-6 w-6" />
            )}
          </button>
          <button
            type="button"
            onClick={handleAccept}
            disabled={Boolean(busy)}
            className="btn btn-success h-14 gap-2 rounded-full px-6 normal-case"
          >
            {busy === "accept" ? (
              <Loader2Icon className="h-5 w-5 animate-spin" />
            ) : (
              <PhoneIcon className="h-5 w-5" />
            )}
            Chấp nhận
          </button>
        </div>
      </div>
    </div>
  );
}
