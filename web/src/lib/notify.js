/**
 * Thông báo phía web (âm thanh + Notification API + tiêu đề tab).
 * Không phụ thuộc backend: chỉ dùng dữ liệu đã nhận qua socket.
 */

const isBrowser = typeof window !== "undefined";

const PREFS_KEY = "tami:notify-prefs";

const DEFAULT_PREFS = {
  notifications: true,
  sound: true,
};

/** Tuỳ chọn thông báo (lưu trên trình duyệt). */
export function getNotifyPrefs() {
  if (!isBrowser) return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    return {
      notifications: parsed?.notifications !== false,
      sound: parsed?.sound !== false,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function setNotifyPrefs(patch) {
  const next = { ...getNotifyPrefs(), ...patch };
  if (isBrowser) {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    window.dispatchEvent(
      new CustomEvent("tami:notify-prefs", { detail: next }),
    );
  }
  return next;
}

let baseTitle = "";
let audioCtx = null;
let audioUnlocked = false;

function getAudioContext() {
  if (!isBrowser) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      audioCtx = null;
    }
  }
  return audioCtx;
}

/** Tiếng "ting" ngắn khi có tin nhắn/lời mời mới (không cần file âm thanh). */
export function playNotificationSound() {
  if (!getNotifyPrefs().sound) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.setValueAtTime(1180, t + 0.1);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.32);
  } catch {
    // Trình duyệt chặn autoplay -> bỏ qua, không ảnh hưởng chức năng
  }
}

function unlockAudio() {
  audioUnlocked = true;
  try {
    const ctx = getAudioContext();
    if (ctx?.state === "suspended") ctx.resume();
  } catch {
    // ignore
  }
}

/**
 * Nhiều trình duyệt chỉ cho phát âm thanh sau lần tương tác đầu tiên.
 * Gọi hàm này 1 lần khi ChatPage mount để "mở khoá" audio.
 */
export function installAudioUnlock() {
  if (!isBrowser || audioUnlocked) return () => {};
  window.addEventListener("pointerdown", unlockAudio, { once: true });
  window.addEventListener("keydown", unlockAudio, { once: true });
  return () => {
    window.removeEventListener("pointerdown", unlockAudio);
    window.removeEventListener("keydown", unlockAudio);
  };
}

export function canUseBrowserNotifications() {
  return isBrowser && "Notification" in window;
}

export function getNotificationPermission() {
  return canUseBrowserNotifications() ? Notification.permission : "unsupported";
}

export async function requestNotificationPermission() {
  if (!canUseBrowserNotifications()) return "unsupported";
  if (Notification.permission !== "default") return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return "denied";
  }
}

export function showBrowserNotification({ title, body, tag, onClick }) {
  if (!canUseBrowserNotifications() || Notification.permission !== "granted") {
    return;
  }
  try {
    const notif = new Notification(title, {
      body,
      tag: tag || "tami-chat",
      icon: "/LogoTaMi.png",
      badge: "/LogoTaMi.png",
    });
    notif.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore
      }
      onClick?.();
      notif.close();
    };
  } catch {
    // ignore
  }
}

let stopActiveRingtone = null;

/**
 * Chuông cuộc gọi đến kiểu Messenger: lặp theo nhịp, dừng khi huỷ đăng ký hoặc
 * khi có cuộc gọi mới. Không cần file âm thanh (dùng Web Audio API).
 */
export function playIncomingRingtone() {
  if (!isBrowser || !getNotifyPrefs().sound) return () => {};

  stopActiveRingtone?.();

  let stopped = false;
  let interval = null;

  const pulse = () => {
    if (stopped) return;
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      if (ctx.state === "suspended") ctx.resume();
      const start = ctx.currentTime;
      [0, 0.42].forEach((offset, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(index === 0 ? 740 : 820, start + offset);
        gain.gain.setValueAtTime(0.0001, start + offset);
        gain.gain.exponentialRampToValueAtTime(0.16, start + offset + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start + offset);
        osc.stop(start + offset + 0.36);
      });
    } catch {
      // Trình duyệt chặn autoplay -> chỉ hiển thị giao diện đổ chuông
    }
  };

  pulse();
  interval = window.setInterval(pulse, 2200);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (interval) window.clearInterval(interval);
    interval = null;
    if (stopActiveRingtone === stop) stopActiveRingtone = null;
  };

  stopActiveRingtone = stop;
  return stop;
}

/** Hiển thị số tin chưa đọc trên tiêu đề tab: "(3) TaMi – Chat Realtime". */
export function setUnreadTitle(count) {
  if (typeof document === "undefined") return;
  if (!baseTitle) baseTitle = document.title || "TaMi";
  document.title = count > 0 ? `(${count}) ${baseTitle}` : baseTitle;
}
