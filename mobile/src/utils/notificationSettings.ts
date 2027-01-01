import AsyncStorage from "@react-native-async-storage/async-storage";

export type NotificationSettings = {
  /** Hiện banner thông báo khi có tin nhắn mới (giống Messenger) */
  enabled: boolean;
  /** Phát âm thanh khi có tin nhắn mới */
  sound: boolean;
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  sound: true,
};

// Lưu theo từng tài khoản để nhiều người dùng chung một máy không ghi đè của nhau
const storageKey = (userId?: string | null) =>
  `notification_settings:${userId ?? "guest"}`;

export async function loadNotificationSettings(
  userId?: string | null,
): Promise<NotificationSettings> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(userId));
    if (!raw) return { ...DEFAULT_NOTIFICATION_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      enabled:
        typeof parsed?.enabled === "boolean"
          ? parsed.enabled
          : DEFAULT_NOTIFICATION_SETTINGS.enabled,
      sound:
        typeof parsed?.sound === "boolean"
          ? parsed.sound
          : DEFAULT_NOTIFICATION_SETTINGS.sound,
    };
  } catch (error) {
    console.log("loadNotificationSettings error:", error);
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
}

export async function saveNotificationSettings(
  userId: string | null | undefined,
  settings: NotificationSettings,
): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKey(userId), JSON.stringify(settings));
  } catch (error) {
    console.log("saveNotificationSettings error:", error);
  }
}

export const IMAGE_RE = /\.(jpe?g|png|gif|webp|heic)(\?.*)?$/i;

export type IncomingMessage = {
  id?: string;
  content?: string | null;
  attachment?: string | null;
  conversationId: string;
  sender: { id: string; name?: string; avatar?: string | null };
};

/** Nội dung xem trước hiện trong banner */
export function buildPreview(
  message: Pick<IncomingMessage, "content" | "attachment">,
): string {
  if (message.attachment) {
    return IMAGE_RE.test(message.attachment)
      ? "📷 Hình ảnh"
      : `📎 ${message.content?.trim() || "Tệp đính kèm"}`;
  }
  return message.content?.trim() || "Tin nhắn mới";
}

export type NotificationDecision = { banner: boolean; sound: boolean };

/**
 * Quyết định có báo hay không khi nhận một tin nhắn.
 * Không báo khi: app đang ở nền, tin do chính mình gửi, hoặc đang mở đúng
 * cuộc trò chuyện đó (đã thấy tin rồi). Còn lại tuỳ hai công tắc trong cài đặt.
 */
export function decideNotification(args: {
  settings: NotificationSettings;
  message: IncomingMessage;
  myId?: string | null;
  activeConversationId?: string | null;
  appActive: boolean;
}): NotificationDecision {
  const { settings, message, myId, activeConversationId, appActive } = args;
  const none = { banner: false, sound: false };
  if (!appActive) return none;
  if (myId && String(message.sender?.id) === String(myId)) return none;
  if (
    activeConversationId &&
    String(activeConversationId) === String(message.conversationId)
  ) {
    return none;
  }
  return { banner: settings.enabled, sound: settings.sound };
}
