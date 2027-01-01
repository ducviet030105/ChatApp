import { idOf } from "./utils";

/**
 * Trạng thái cuộc gọi phía web.
 * - "connecting": đang kết nối tới người nhận (offline/chưa đổ chuông)
 * - "ringing": người nhận đang online và đổ chuông
 * - "ongoing": đang trong phiên gọi hoặc vừa gửi/nhận trong CALL_RING_MS
 * - "completed": cuộc gọi đã kết nối thành công và kết thúc bình thường
 * - "ended": cuộc gọi kết thúc không thành công (hủy/hết giờ), hoặc cuộc gọi cũ của mình
 * - "missed": cuộc gọi cũ của người khác mà mình chưa tham gia / bỏ lỡ
 * - "declined": cuộc gọi bị từ chối
 */
export const CALL_RING_MS = 60_000; // 1 phút

export const CALL_SESSION_STATUSES = [
  "connecting",
  "ringing",
  "ongoing",
  "completed",
  "ended",
  "missed",
  "declined",
];

const TERMINAL_STATUSES = new Set([
  "completed",
  "ended",
  "missed",
  "declined",
]);
const STORAGE_KEY = "tami:call-sessions";
const EVENT_NAME = "tami:call-session";

export function callMessageKey(message, url) {
  return idOf(message?.id ?? message?._id) || String(url || "");
}

function readSessions() {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
}

function writeSessions(map) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
  try {
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    // ignore
  }
}

/** Lấy phiên gọi theo id tin nhắn trước, sau đó theo URL phòng. */
export function getCallSession({ messageId, url } = {}) {
  const sessions = readSessions();
  const keys = [idOf(messageId), String(url || "")].filter(Boolean);
  for (const key of keys) {
    const session = sessions[key];
    if (session && CALL_SESSION_STATUSES.includes(session.status)) {
      return session;
    }
  }
  return null;
}

export function isTerminalCallStatus(status) {
  return TERMINAL_STATUSES.has(status);
}

export function markCallState(key, status, at = Date.now(), extra) {
  if (!key || !CALL_SESSION_STATUSES.includes(status)) return;
  const sessions = readSessions();
  const time = Number(at);
  const session = {
    status,
    at: Number.isFinite(time) && time > 0 ? time : Date.now(),
  };
  if (extra && typeof extra === "object") {
    Object.assign(session, extra);
  }
  sessions[key] = session;
  writeSessions(sessions);
}

export function markCallOngoing(key, at = Date.now()) {
  markCallState(key, "ongoing", at);
}

export function markCallEnded(key, at = Date.now()) {
  markCallState(key, "ended", at);
}

export function markCallCompleted(key, at = Date.now()) {
  markCallState(key, "completed", at);
}

export function markCallRinging(key, at = Date.now()) {
  markCallState(key, "ringing", at);
}

export function markCallConnecting(key, at = Date.now()) {
  markCallState(key, "connecting", at);
}

export function markCallMissed(key, at = Date.now()) {
  markCallState(key, "missed", at);
}

export function markCallDeclined(key, at = Date.now()) {
  markCallState(key, "declined", at);
}

export function onCallSessionChange(listener) {
  if (typeof window === "undefined" || typeof listener !== "function") {
    return () => {};
  }
  window.addEventListener(EVENT_NAME, listener);
  return () => window.removeEventListener(EVENT_NAME, listener);
}

export function resolveCallState({
  isMine = false,
  createdAt,
  url,
  messageId,
  now = Date.now(),
} = {}) {
  const session = getCallSession({ url, messageId });
  if (session?.status) return session.status;

  const startedAt = new Date(createdAt).getTime();
  if (!Number.isFinite(startedAt)) return "ongoing";

  const clock = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  if (clock - startedAt <= CALL_RING_MS) return "ongoing";
  return isMine ? "ended" : "missed";
}
