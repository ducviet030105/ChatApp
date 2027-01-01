import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, View } from "react-native";
import { useGlobalSearchParams, usePathname, useRouter } from "expo-router";
import { createAudioPlayer, type AudioPlayer } from "expo-audio";

import { useAuth } from "@/contexts/authContext";
import { getSocket } from "@/socket/socket";
import MessageBanner, { MessageBannerData } from "@/components/MessageBanner";
import {
  buildPreview,
  decideNotification,
  DEFAULT_NOTIFICATION_SETTINGS,
  IncomingMessage,
  loadNotificationSettings,
  NotificationSettings,
  saveNotificationSettings,
} from "@/utils/notificationSettings";
import { ConversationProps, ResponseProps } from "../../types";

type NotificationContextProps = {
  settings: NotificationSettings;
  updateSettings: (patch: Partial<NotificationSettings>) => void;
  sendTest: () => void;
};

const NotificationContext = createContext<NotificationContextProps>({
  settings: DEFAULT_NOTIFICATION_SETTINGS,
  updateSettings: () => {},
  sendTest: () => {},
});

type BannerState = MessageBannerData & {
  /** Tham số mở màn hình chat khi chạm vào banner (không có với thông báo thử) */
  params?: Record<string, string>;
};

const getId = (p: any) => String(p?._id ?? p?.id ?? "");

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
  const { user, token } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const globalParams = useGlobalSearchParams<{ id?: string | string[] }>();

  const [settings, setSettings] = useState<NotificationSettings>(
    DEFAULT_NOTIFICATION_SETTINGS,
  );
  const [banner, setBanner] = useState<BannerState | null>(null);

  // Handler socket chỉ gắn một lần, nên đọc giá trị mới nhất qua ref
  const settingsRef = useRef(settings);
  const myIdRef = useRef<string | null>(null);
  const activeConversationRef = useRef<string | null>(null);
  const conversationsRef = useRef<Map<string, ConversationProps>>(new Map());
  const pendingRef = useRef<IncomingMessage[]>([]);
  const playerRef = useRef<AudioPlayer | null>(null);

  const rawId = Array.isArray(globalParams.id)
    ? globalParams.id[0]
    : globalParams.id;
  // Đang mở màn chat nào thì không báo tin của chính cuộc trò chuyện đó
  const activeConversationId =
    pathname?.includes("conversationScreen") && rawId ? String(rawId) : null;

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    myIdRef.current = user?.id ?? null;
  }, [user?.id]);
  useEffect(() => {
    activeConversationRef.current = activeConversationId;
  }, [activeConversationId]);

  // Nạp cài đặt theo tài khoản
  useEffect(() => {
    if (!user?.id) {
      setSettings(DEFAULT_NOTIFICATION_SETTINGS);
      setBanner(null);
      return;
    }
    let cancelled = false;
    loadNotificationSettings(user.id).then((s) => {
      if (!cancelled) setSettings(s);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const updateSettings = useCallback(
    (patch: Partial<NotificationSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        saveNotificationSettings(user?.id, next);
        return next;
      });
    },
    [user?.id],
  );

  const playSound = useCallback(() => {
    try {
      if (!playerRef.current) {
        playerRef.current = createAudioPlayer(
          require("../../assets/sounds/message.wav"),
        );
      }
      const player = playerRef.current;
      player.seekTo(0);
      player.play();
    } catch (error) {
      // Lỗi âm thanh không được làm hỏng app
      console.log("playSound error:", error);
    }
  }, []);

  useEffect(() => {
    return () => {
      try {
        playerRef.current?.remove();
      } catch {}
      playerRef.current = null;
    };
  }, []);

  const present = useCallback(
    (message: IncomingMessage, conv: ConversationProps) => {
      const decision = decideNotification({
        settings: settingsRef.current,
        message,
        myId: myIdRef.current,
        activeConversationId: activeConversationRef.current,
        appActive: AppState.currentState === "active",
      });
      if (decision.sound) playSound();
      if (!decision.banner) return;

      const isGroup = conv.type === "group";
      const other = conv.participants?.find(
        (p) => getId(p) !== String(myIdRef.current),
      );
      const preview = buildPreview(message);
      const senderName = message.sender?.name || other?.name || "Tin nhắn mới";

      setBanner({
        key: String(message.id ?? Date.now()),
        title: isGroup ? conv.name || "Nhóm" : senderName,
        body: isGroup ? `${senderName}: ${preview}` : preview,
        avatar: isGroup
          ? conv.avatar
          : (message.sender?.avatar ?? other?.avatar ?? null),
        isGroup,
        // Giống ConversationItem.openConversation
        params: {
          id: conv._id,
          name: isGroup ? (conv.name ?? "") : (other?.name ?? ""),
          avatar: isGroup ? (conv.avatar ?? "") : (other?.avatar ?? ""),
          type: conv.type,
          participants: JSON.stringify(conv.participants ?? []),
        },
      });
    },
    [playSound],
  );

  // Lắng nghe tin nhắn mới từ socket (toàn app, không phụ thuộc đang ở màn nào)
  useEffect(() => {
    if (!token || !user?.id) return;

    let socket: ReturnType<typeof getSocket> = null;
    let timer: ReturnType<typeof setInterval> | undefined;

    const requestConversations = () => getSocket()?.emit("getConversations", {});

    const onNewMessage = (res: ResponseProps) => {
      if (!res?.success || !res.data) return;
      const message = res.data as IncomingMessage;
      const conv = conversationsRef.current.get(String(message.conversationId));
      if (conv) {
        present(message, conv);
      } else {
        // Cuộc trò chuyện mới chưa có trong bộ nhớ: tải lại danh sách rồi hiện sau
        pendingRef.current.push(message);
        requestConversations();
      }
    };

    const onConversations = (res: ResponseProps) => {
      if (!res?.success || !Array.isArray(res.data)) return;
      conversationsRef.current = new Map(
        (res.data as ConversationProps[]).map((c) => [String(c._id), c]),
      );
      const pending = pendingRef.current;
      pendingRef.current = [];
      pending.forEach((m) => {
        const conv = conversationsRef.current.get(String(m.conversationId));
        if (conv) present(m, conv);
      });
    };

    const attach = () => {
      const s = getSocket();
      if (!s) return false;
      socket = s;
      s.on("newMessage", onNewMessage);
      s.on("getConversations", onConversations);
      s.on("conversationUpdated", requestConversations);
      s.on("addedToConversation", requestConversations);
      requestConversations();
      return true;
    };

    // Socket có thể chưa kết nối xong lúc vừa đăng nhập: thử lại cho tới khi có
    if (!attach()) {
      timer = setInterval(() => {
        if (attach() && timer) clearInterval(timer);
      }, 500);
    }

    return () => {
      if (timer) clearInterval(timer);
      socket?.off("newMessage", onNewMessage);
      socket?.off("getConversations", onConversations);
      socket?.off("conversationUpdated", requestConversations);
      socket?.off("addedToConversation", requestConversations);
      conversationsRef.current = new Map();
      pendingRef.current = [];
    };
  }, [token, user?.id, present]);

  const sendTest = useCallback(() => {
    const { enabled, sound } = settingsRef.current;
    if (sound) playSound();
    if (enabled) {
      setBanner({
        key: `test-${Date.now()}`,
        title: "TaMi",
        body: "Đây là thông báo thử. Bạn sẽ thấy như thế này khi có tin nhắn mới.",
        avatar: null,
      });
    }
  }, [playSound]);

  const dismiss = useCallback(() => setBanner(null), []);

  const openFromBanner = useCallback(() => {
    const params = banner?.params;
    setBanner(null);
    if (!params) return;
    router.push({ pathname: "/(main)/conversationScreen", params });
  }, [banner, router]);

  const value = useMemo(
    () => ({ settings, updateSettings, sendTest }),
    [settings, updateSettings, sendTest],
  );

  return (
    <NotificationContext.Provider value={value}>
      <View style={{ flex: 1 }}>
        {children}
        <MessageBanner
          data={banner}
          onPress={openFromBanner}
          onDismiss={dismiss}
        />
      </View>
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);

export default NotificationProvider;
