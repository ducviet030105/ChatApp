import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  PanResponder,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Avatar from "@/components/Avatar";
import Typo from "@/components/Typo";
import { colors } from "@/constants/theme";

export type MessageBannerData = {
  key: string;
  title: string;
  body: string;
  avatar?: string | null;
  isGroup?: boolean;
};

type Props = {
  data: MessageBannerData | null;
  onPress: () => void;
  onDismiss: () => void;
};

const HIDDEN_Y = -220;
const AUTO_HIDE_MS = 4000;

/** Banner thông báo tin nhắn mới trượt từ trên xuống (kiểu Messenger). Chạm để mở, vuốt lên để tắt. */
const MessageBanner = ({ data, onPress, onDismiss }: Props) => {
  const insets = useSafeAreaInsets();
  const [translateY] = useState(() => new Animated.Value(HIDDEN_Y));

  const hide = useCallback(() => {
    Animated.timing(translateY, {
      toValue: HIDDEN_Y,
      duration: 200,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onDismiss();
    });
  }, [onDismiss, translateY]);

  const hideRef = useRef(hide);
  useEffect(() => {
    hideRef.current = hide;
  }, [hide]);

  const key = data?.key;
  useEffect(() => {
    if (!key) return;
    Animated.spring(translateY, {
      toValue: 0,
      useNativeDriver: true,
      friction: 9,
      tension: 80,
    }).start();
    const timer = setTimeout(() => hideRef.current(), AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [key, translateY]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          g.dy < -4 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => {
          if (g.dy < 0) translateY.setValue(g.dy);
        },
        onPanResponderRelease: (_, g) => {
          if (g.dy < -20 || g.vy < -0.5) {
            hideRef.current();
          } else {
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: true,
            }).start();
          }
        },
      }),
    [translateY],
  );

  if (!data) return null;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        { paddingTop: insets.top + 6, transform: [{ translateY }] },
      ]}
      {...pan.panHandlers}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onPress}
        style={styles.card}
      >
        <Avatar uri={data.avatar ?? null} size={44} isGroup={data.isGroup} />
        <View style={styles.texts}>
          <Typo
            size={14}
            fontWeight="700"
            color={colors.white}
            textProps={{ numberOfLines: 1 }}
          >
            {data.title}
          </Typo>
          <Typo
            size={13}
            color={colors.neutral300}
            textProps={{ numberOfLines: 1 }}
          >
            {data.body}
          </Typo>
        </View>
        <Typo size={11} color={colors.neutral400}>
          bây giờ
        </Typo>
      </TouchableOpacity>
    </Animated.View>
  );
};

export default MessageBanner;

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 12,
    zIndex: 1000,
    elevation: 1000,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
});
