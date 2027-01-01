/**
 * Cấu hình máy chủ Jitsi cho web.
 *
 * `meet.jit.si` công cộng đang trả 502 nên mặc định dùng `jitsi.riot.im`
 * (có external_api.js và phòng công khai). Có thể đổi qua biến môi trường
 * VITE_JITSI_DOMAIN nếu triển khai máy chủ Jitsi riêng.
 */
export const JITSI_DOMAIN = String(
  import.meta.env.VITE_JITSI_DOMAIN || "jitsi.riot.im",
)
  .replace(/^https?:\/\//i, "")
  .replace(/\/+$/, "");

const BROKEN_JITSI_DOMAINS = new Set(["meet.jit.si"]);

function parseUrl(url) {
  try {
    return new URL(String(url || ""));
  } catch {
    return null;
  }
}

/** Domain dùng để nhúng External API (tự chuyển khỏi meet.jit.si nếu còn link cũ). */
export function getJitsiDomainForUrl(url) {
  const parsed = parseUrl(url);
  const hostname = parsed?.hostname?.toLowerCase() || "";
  if (!hostname || BROKEN_JITSI_DOMAINS.has(hostname)) return JITSI_DOMAIN;
  return hostname;
}

export function getRoomNameFromUrl(url) {
  const parsed = parseUrl(url);
  if (!parsed) return "";
  return decodeURIComponent(parsed.pathname.replace(/^\/+/, "").replace(/\/+$/, ""));
}

/** Chuyển link cũ meet.jit.si sang máy chủ Jitsi đang hoạt động, giữ nguyên tên phòng. */
export function resolveJitsiUrl(url) {
  const parsed = parseUrl(url);
  if (!parsed) return String(url || "");
  if (BROKEN_JITSI_DOMAINS.has(parsed.hostname.toLowerCase())) {
    parsed.hostname = JITSI_DOMAIN;
    parsed.protocol = "https:";
  }
  return parsed.toString();
}

export function buildJitsiUrl({
  video = true,
  conversationId = "",
  now = Date.now(),
  random = Math.random,
} = {}) {
  const conv =
    String(conversationId || "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(-8) || "tami";
  const suffix =
    Math.floor(Number(random()) * 0xffffffff)
      .toString(36)
      .slice(0, 6) || "room";
  const room = `TaMi-${conv}-${video ? "video" : "voice"}-${Number(now).toString(36)}-${suffix}`;
  const hash = video ? "" : "#config.startWithVideoMuted=true";
  return `https://${JITSI_DOMAIN}/${room}${hash}`;
}
