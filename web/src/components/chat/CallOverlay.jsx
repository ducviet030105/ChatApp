import { useCallback, useEffect, useRef, useState } from "react";
import {
  Loader2Icon,
  MicIcon,
  MicOffIcon,
  PhoneOffIcon,
  VideoIcon,
  VideoOffIcon,
} from "lucide-react";
import {
  getJitsiDomainForUrl,
  getRoomNameFromUrl,
  resolveJitsiUrl,
} from "../../lib/jitsi";

const jitsiScriptPromises = new Map();

function loadJitsiApi(domain) {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Không hỗ trợ cuộc gọi"));
  }
  if (window.JitsiMeetExternalAPI) {
    return Promise.resolve(window.JitsiMeetExternalAPI);
  }
  if (jitsiScriptPromises.has(domain)) return jitsiScriptPromises.get(domain);

  const promise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://${domain}/external_api.js`;
    script.async = true;
    script.dataset.tamiJitsi = "true";
    script.onload = () => {
      if (window.JitsiMeetExternalAPI) {
        resolve(window.JitsiMeetExternalAPI);
      } else {
        reject(new Error("Không tải được dịch vụ gọi"));
      }
    };
    script.onerror = () => reject(new Error("Không thể kết nối dịch vụ gọi"));
    document.head.appendChild(script);
  }).catch((error) => {
    jitsiScriptPromises.delete(domain);
    throw error;
  });

  jitsiScriptPromises.set(domain, promise);
  return promise;
}

function formatDuration(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Cuộc gọi ngay trong web bằng Jitsi Meet nhúng iframe (không mở tab ngoài).
 * Trước khi vào phòng có màn hình thiết lập để bật/tắt camera và micrô.
 * Khi đóng/hangup sẽ gọi onClose để ChatPage kết thúc phiên gọi.
 */
export default function CallOverlay({
  url,
  video = true,
  title,
  userName,
  userEmail,
  onClose,
  autoStart = false,
  initialCameraOn,
  initialMicOn,
  signalState = "connecting",
  isGroup = false,
}) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const closedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const [started, setStarted] = useState(autoStart);
  const [cameraOn, setCameraOn] = useState(() =>
    typeof initialCameraOn === "boolean" ? initialCameraOn : video !== false,
  );
  const [micOn, setMicOn] = useState(() =>
    typeof initialMicOn === "boolean" ? initialMicOn : true,
  );
  const [status, setStatus] = useState(autoStart ? "loading" : "setup");
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);

  const domain = getJitsiDomainForUrl(url);
  const roomName = getRoomNameFromUrl(url);
  const invalidUrl = !domain || !roomName;
  const fallbackUrl = resolveJitsiUrl(url);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const closeOverlay = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    try {
      apiRef.current?.dispose?.();
    } catch {
      // bỏ qua lỗi dispose
    }
    apiRef.current = null;
    onCloseRef.current?.();
  }, []);

  useEffect(() => {
    if (!started) return undefined;
    const targetDomain = getJitsiDomainForUrl(url);
    const targetRoom = getRoomNameFromUrl(url);
    if (!targetDomain || !targetRoom) return undefined;

    let cancelled = false;
    let timer = 0;

    loadJitsiApi(targetDomain)
      .then((JitsiMeetExternalAPI) => {
        if (cancelled || !containerRef.current) return;

        const api = new JitsiMeetExternalAPI(targetDomain, {
          roomName: targetRoom,
          parentNode: containerRef.current,
          width: "100%",
          height: "100%",
          configOverwrite: {
            startWithAudioMuted: !micOn,
            startWithVideoMuted: !cameraOn,
            prejoinPageEnabled: false,
            prejoinConfig: { enabled: false },
            disableDeepLinking: true,
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
            DISABLE_JOIN_LEAVE_NOTIFICATIONS: true,
          },
          userInfo: {
            displayName: userName || "TaMi",
            email: userEmail || undefined,
          },
        });

        apiRef.current = api;
        api.on("videoConferenceJoined", () => {
          if (cancelled) return;
          setStatus("joined");
          timer = window.setInterval(
            () => setSeconds((value) => value + 1),
            1000,
          );
        });
        api.on("videoConferenceLeft", closeOverlay);
        api.on("readyToClose", closeOverlay);
        api.on("errorOccurred", (event) => {
          if (cancelled) return;
          setStatus("error");
          setError(
            event?.error?.message ||
              event?.message ||
              "Không thể bắt đầu cuộc gọi",
          );
        });
        if (!cancelled) setStatus("connecting");
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus("error");
        setError(err?.message || "Không thể kết nối dịch vụ gọi");
      });

    return () => {
      cancelled = true;
      if (timer) window.clearInterval(timer);
      try {
        apiRef.current?.dispose?.();
      } catch {
        // ignore
      }
      apiRef.current = null;
    };
  }, [started, url, cameraOn, micOn, userName, userEmail, closeOverlay]);

  const handleStart = () => {
    if (invalidUrl) return;
    setStatus("loading");
    setStarted(true);
  };

  const handleHangUp = () => {
    try {
      apiRef.current?.executeCommand?.("hangup");
    } catch {
      // ignore
    }
    closeOverlay();
  };

  const effectiveStatus = invalidUrl ? "error" : status;
  const effectiveError = invalidUrl
    ? "Đường dẫn cuộc gọi không hợp lệ"
    : error;
  const ringing = signalState === "ringing";
  const callTitle = isGroup
    ? video
      ? "Cuộc gọi video nhóm"
      : "Cuộc gọi thoại nhóm"
    : video
      ? "Cuộc gọi video"
      : "Cuộc gọi thoại";

  const statusLabel =
    effectiveStatus === "setup"
      ? ringing
        ? "Đang đổ chuông"
        : signalState === "connecting"
          ? "Đang kết nối"
          : "Chọn camera và micrô"
      : effectiveStatus === "joined"
        ? `Đang diễn ra · ${formatDuration(seconds)}`
        : effectiveStatus === "error"
          ? "Không thể kết nối"
          : ringing
            ? "Đang đổ chuông..."
            : "Đang kết nối...";

  return (
    <div className="fixed inset-0 z-[120] flex flex-col bg-[#0f0d0c] text-white">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-base-200/80 px-4 py-3 backdrop-blur">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {callTitle}
            {title ? ` · ${title}` : ""}
          </p>
          <p
            className={`mt-0.5 flex items-center gap-1.5 text-xs ${
              effectiveStatus === "joined"
                ? "text-emerald-400"
                : effectiveStatus === "error"
                  ? "text-rose-300"
                  : "text-base-content/55"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                effectiveStatus === "joined"
                  ? "animate-pulse bg-emerald-400"
                  : effectiveStatus === "error"
                    ? "bg-rose-400"
                    : "animate-pulse bg-base-content/50"
              }`}
            />
            {statusLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={handleHangUp}
          className="btn btn-error btn-sm shrink-0 gap-1.5 rounded-full normal-case"
        >
          <PhoneOffIcon className="h-4 w-4" />
          {effectiveStatus === "setup" ? "Hủy" : "Kết thúc"}
        </button>
      </header>

      <div className="relative min-h-0 flex-1">
        <div ref={containerRef} className="absolute inset-0 h-full w-full" />

        {effectiveStatus === "setup" && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-6 bg-[#0f0d0c] px-4 text-center">
            <div>
              <p className="text-base font-semibold">Thiết lập cuộc gọi</p>
              <p className="mt-1 text-xs text-white/55">
                Chọn bật hoặc tắt camera và micrô trước khi vào phòng
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setCameraOn((value) => !value)}
                aria-pressed={cameraOn}
                aria-label={cameraOn ? "Tắt camera" : "Bật camera"}
                className={`btn btn-sm gap-2 rounded-full border normal-case ${
                  cameraOn
                    ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                    : "border-white/15 bg-white/10 text-white/70 hover:bg-white/15"
                }`}
              >
                {cameraOn ? (
                  <VideoIcon className="h-4 w-4" />
                ) : (
                  <VideoOffIcon className="h-4 w-4" />
                )}
                Camera {cameraOn ? "đang bật" : "đang tắt"}
              </button>

              <button
                type="button"
                onClick={() => setMicOn((value) => !value)}
                aria-pressed={micOn}
                aria-label={micOn ? "Tắt micrô" : "Bật micrô"}
                className={`btn btn-sm gap-2 rounded-full border normal-case ${
                  micOn
                    ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
                    : "border-white/15 bg-white/10 text-white/70 hover:bg-white/15"
                }`}
              >
                {micOn ? (
                  <MicIcon className="h-4 w-4" />
                ) : (
                  <MicOffIcon className="h-4 w-4" />
                )}
                Micrô {micOn ? "đang bật" : "đang tắt"}
              </button>
            </div>

            <button
              type="button"
              onClick={handleStart}
              className="btn btn-primary rounded-full px-6 normal-case"
            >
              Vào cuộc gọi
            </button>
          </div>
        )}

        {effectiveStatus !== "joined" &&
          effectiveStatus !== "error" &&
          effectiveStatus !== "setup" && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0f0d0c] text-sm text-white/70">
              <Loader2Icon className="h-7 w-7 animate-spin text-primary" />
              {ringing ? "Đang đổ chuông cuộc gọi..." : "Đang kết nối cuộc gọi..."}
            </div>
          )}

        {effectiveStatus === "error" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0f0d0c] px-4 text-center">
            <p className="text-sm font-semibold text-rose-300">
              Không thể mở cuộc gọi trong web
            </p>
            <p className="max-w-sm text-xs text-base-content/55">
              {effectiveError}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleHangUp}
                className="btn btn-ghost btn-sm rounded-full"
              >
                Đóng
              </button>
              <a
                href={fallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline btn-sm rounded-full"
              >
                Mở tab dự phòng
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
