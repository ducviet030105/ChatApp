import {
  Alert,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { colors } from "@/constants/theme";
import { useAuth } from "@/contexts/authContext";
import Avatar from "@/components/Avatar";
import Typo from "@/components/Typo";

const ProfileTab = () => {
  const { user: currentUser, signOut } = useAuth();
  const router = useRouter();

  const name = currentUser?.name ?? "Người dùng";
  const email = currentUser?.email ?? "";

  const handleSignOut = () => {
    Alert.alert(
      "Đăng xuất",
      "Bạn có chắc chắn muốn đăng xuất khỏi tài khoản không?",
      [
        {
          text: "Hủy",
          style: "cancel",
        },
        {
          text: "Đăng xuất",
          style: "destructive",
          onPress: async () => {
            try {
              await signOut();
            } catch (error) {
              console.log("Sign out error:", error);
              Alert.alert("Lỗi", "Không thể đăng xuất. Vui lòng thử lại.");
            }
          },
        },
      ],
    );
  };

  const renderMenuItem = (
    icon: keyof typeof Ionicons.glyphMap,
    label: string,
    color: string,
    onPress: () => void,
    isLast = false,
  ) => (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={[styles.menuItem, !isLast && styles.menuDivider]}
    >
      <View style={[styles.menuIcon, { backgroundColor: `${color}20` }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>

      <Typo style={styles.menuLabel}>{label}</Typo>

      <Ionicons name="chevron-forward" size={18} color={colors.neutral300} />
    </TouchableOpacity>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      contentInsetAdjustmentBehavior="automatic"
    >
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          <Avatar uri={currentUser?.avatar || null} size={112} />

          <View style={styles.onlineDot} />
        </View>

        <Typo style={styles.name}>{name}</Typo>
        <Typo style={styles.email}>{email}</Typo>

        <View style={styles.statusBadge}>
          <View style={styles.statusDot} />
          <Typo style={styles.statusText}>Đang hoạt động</Typo>
        </View>
      </View>

      <Typo style={styles.sectionTitle}>TÀI KHOẢN CỦA TÔI</Typo>

      <View style={styles.menuCard}>
        {renderMenuItem("person-outline", "Chỉnh sửa hồ sơ", "#E87979", () =>
          router.push("/(main)/editProfileScreen"),
        )}

        {renderMenuItem(
          "notifications-outline",
          "Thông báo",
          "#A78BFA",
          () => router.push("/(main)/notificationSettingsScreen"),
          true,
        )}
      </View>

      <Typo style={styles.sectionTitle}>CÀI ĐẶT</Typo>

      <View style={styles.menuCard}>
        {renderMenuItem(
          "shield-checkmark-outline",
          "Quyền riêng tư",
          "#60A5FA",
          () => {},
        )}

        {renderMenuItem(
          "help-circle-outline",
          "Trợ giúp",
          "#FBBF24",
          () => {},
          true,
        )}
      </View>

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={handleSignOut}
        style={styles.logoutButton}
      >
        <Ionicons name="log-out-outline" size={21} color="#FF6B6B" />

        <Typo style={styles.logoutText}>Đăng xuất</Typo>
      </TouchableOpacity>

      <Typo style={styles.version}>TaMi • Phiên bản 1.0.0</Typo>
    </ScrollView>
  );
};

export default ProfileTab;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 30,
    paddingBottom: 45,
  },

  header: {
    alignItems: "center",
    marginBottom: 35,
  },

  avatarContainer: {
    position: "relative",
    marginBottom: 18,
    padding: 5,
    borderRadius: 100,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.12)",
  },

  onlineDot: {
    position: "absolute",
    right: 8,
    bottom: 8,
    width: 17,
    height: 17,
    borderRadius: 10,
    backgroundColor: "#4ADE80",
    borderWidth: 3,
    borderColor: colors.bg,
  },

  name: {
    color: colors.white,
    fontSize: 25,
    fontWeight: "700",
    letterSpacing: 0.3,
  },

  email: {
    color: colors.neutral300,
    fontSize: 13,
    marginTop: 7,
  },

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 30,
    backgroundColor: "rgba(74,222,128,0.10)",
    borderWidth: 1,
    borderColor: "rgba(74,222,128,0.15)",
  },

  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 5,
    backgroundColor: "#4ADE80",
  },

  statusText: {
    color: "#4ADE80",
    fontSize: 11,
    fontWeight: "600",
  },

  sectionTitle: {
    color: colors.neutral300,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: 12,
    marginLeft: 4,
  },

  menuCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    paddingHorizontal: 14,
    marginBottom: 27,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },

  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 65,
    paddingVertical: 12,
  },

  menuDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.10)",
  },

  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },

  menuLabel: {
    flex: 1,
    color: colors.white,
    fontSize: 14,
    fontWeight: "500",
  },

  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 54,
    borderRadius: 16,
    backgroundColor: "rgba(239,68,68,0.10)",
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.25)",
    marginTop: 2,
  },

  logoutText: {
    color: "#FF6B6B",
    fontSize: 15,
    fontWeight: "700",
  },

  version: {
    color: colors.neutral300,
    fontSize: 11,
    textAlign: "center",
    marginTop: 22,
    opacity: 0.6,
  },
});
