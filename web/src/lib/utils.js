export function formatTime(date) {
  if (!date) return "";
  const d = new Date(date);
  const now = new Date();
  const diff = now - d;

  if (diff < 60000) return "now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
  if (diff < 86400000)
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (diff < 604800000)
    return d.toLocaleDateString([], { weekday: "short" });
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function isSameDay(a, b) {
  if (!a || !b) return false;
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export function formatClock(date) {
  if (!date) return "";
  return new Date(date).toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDayLabel(date) {
  if (!date) return "";
  const d = new Date(date);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return "Hôm nay";
  if (d.toDateString() === yesterday.toDateString()) return "Hôm qua";
  return d.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatConversationTime(date) {
  if (!date) return "";
  const d = new Date(date);
  const now = new Date();
  const diff = now - d;

  if (diff < 60_000) return "now";
  if (isSameDay(d, now)) return formatClock(d);

  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Hôm qua";

  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
}

export function isImageUrl(url) {
  return (
    !!url &&
    /\.(jpe?g|png|gif|webp|heic|avif|bmp|svg)(\?.*)?$/i.test(url)
  );
}

export function getInitials(name) {
  const s = (name || "").trim();
  if (!s) return "?";
  const parts = s.split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (
    parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
  ).toUpperCase();
}

export function fileNameFromUrl(url) {
  if (!url) return "Tệp đính kèm";
  try {
    const clean = url.split("?")[0];
    const name = decodeURIComponent(clean.split("/").pop() || "");
    return name || "Tệp đính kèm";
  } catch {
    return "Tệp đính kèm";
  }
}

export function idOf(value) {
  return (value?._id ?? value?.id ?? value)?.toString() || "";
}

/** Tin nhắn hệ thống (rời nhóm, bị xóa...) được gửi kèm prefix này. */
export const SYSTEM_PREFIX = "[[system]]";

export function systemText(content) {
  const value = String(content || "");
  return value.startsWith(SYSTEM_PREFIX)
    ? value.slice(SYSTEM_PREFIX.length).trim()
    : "";
}

/** Nhận diện tin nhắn mời gọi do web tạo: "📹/📞 Tham gia cuộc gọi: <url>". */
export function parseCallMessage(content) {
  const value = String(content || "").trim();
  const match = value.match(/^(📹|📞)\s*Tham gia cuộc gọi:\s*(https?:\/\/\S+)$/);
  if (!match) return null;
  return {
    video: match[1] === "📹",
    url: match[2],
  };
}
