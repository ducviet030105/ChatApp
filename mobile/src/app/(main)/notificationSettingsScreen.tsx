import { Alert, ScrollView, StyleSheet, Switch, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import HeaderScreen from "@/components/HeaderScreen";
import Typo from "@/components/Typo";
import { colors } from "@/constants/theme";
import { useNotifications } from "@/contexts/notificationContext";

const NotificationSettingsScreen = () => {
  const { settings, updateSettings, sendTest } = useNotifications();

  const handleTest = () => {
    if (!settings.enabled && !settings.sound) {
      Alert.alert(
        "Đang tắt",
        "Hãy bật thông báo hoặc âm thanh để xem thử.",
      );
      return;
    }
    sendTest();
  };

  const renderRow = (
    icon: keyof typeof Ionicons.glyphMap,
    color: string,
    title: string,
    description: string,
    value: boolean,
    onChange: (v: boolean) => void,
    isLast = false,
  ) => (
    <View style={[styles.row, !isLast && styles.divider]}>
      <View style={[styles.icon, { backgroundColor: `${color}20` }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>

      <View style={styles.texts}>
        <Typo size={14} fontWeight="500" color={colors.white}>
          {title}
        </Typo>
        <Typo size={12} color={colors.neutral400} style={styles.desc}>
          {description}
        </Typo>
      </View>

      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: "#3A3A3F", true: colors.red }}
        thumbColor={colors.white}
        ios_backgroundColor="#3A3A3F"
      />
    </View>
  );

  return (
    <View style={styles.container}>
      <SafeAreaView style={{ flex: 1 }}>
        <HeaderScreen
          title="Thông báo"
          subtitle="Tuỳ chỉnh cách báo tin nhắn mới"
        />

        <ScrollView contentContainerStyle={styles.content}>
          <Typo style={styles.sectionTitle}>TIN NHẮN MỚI</Typo>

          <View style={styles.card}>
            {renderRow(
              "notifications-outline",
              "#A78BFA",
              "Thông báo tin nhắn mới",
              "Hiện thông báo ở đầu màn hình khi có tin nhắn mới",
              settings.enabled,
              (v) => updateSettings({ enabled: v }),
            )}
            {renderRow(
              "volume-high-outline",
              "#60A5FA",
              "Âm thanh tin nhắn mới",
              "Phát âm thanh khi có tin nhắn mới",
              settings.sound,
              (v) => updateSettings({ sound: v }),
              true,
            )}
          </View>

          <Typo size={12} color={colors.neutral400} style={styles.note}>
            Thông báo và âm thanh chỉ xuất hiện khi bạn đang ở ngoài cuộc trò
            chuyện đó. Khi đang mở đúng cuộc trò chuyện, app sẽ không báo.
          </Typo>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleTest}
            style={styles.testButton}
          >
            <Ionicons name="paper-plane-outline" size={18} color={colors.white} />
            <Typo size={14} fontWeight="700" color={colors.white}>
              Gửi thử thông báo
            </Typo>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

export default NotificationSettingsScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 40,
  },
  sectionTitle: {
    color: colors.neutral300,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: 12,
    marginLeft: 4,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 18,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 72,
    paddingVertical: 12,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.10)",
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  texts: {
    flex: 1,
    paddingRight: 12,
  },
  desc: {
    marginTop: 3,
  },
  note: {
    marginTop: 14,
    marginHorizontal: 4,
    lineHeight: 18,
  },
  testButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.red,
    marginTop: 28,
  },
});
