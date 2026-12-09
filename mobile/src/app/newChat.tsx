import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Icons from "phosphor-react-native";
import Typo from "@/components/Typo";
import Avatar from "@/components/Avatar";
import Pill from "@/components/Pill";
import { scale, verticalScale } from "@/utils/styles";
import { colors, EMAIL_RE, spacingY } from "@/constants/theme";
import { Found, ResponseProps } from "../../types";
import {
  friendStatusChanged,
  respondFriendRequest,
  searchUserByEmail,
  sendFriendRequest,
} from "@/socket/socketEvent";

const NewMessageModal = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [sending, setSending] = useState(false);
  const queryRef = useRef("");

  useEffect(() => {
    const onSent = (res: ResponseProps) => {
      setSending(false);
      if (res.success && res.data) {
        setFound((prev) =>
          prev && prev.id === res.data.userId
            ? {
                ...prev,
                status: res.data.status,
                requestId: res.data.requestId,
              }
            : prev,
        );
      } else {
        Alert.alert(
          "Không gửi được lời mời",
          res?.message ?? "Đã có lỗi xảy ra",
        );
      }
    };

    const onResponded = (res: ResponseProps) => {
      setSending(false);
      if (res.success) {
        setFound((prev) => (prev ? { ...prev, status: "friend" } : prev));
      } else {
        Alert.alert("Không xử lý được", res?.message ?? "Đã có lỗi xảy ra");
      }
    };

    const onChanged = (res: ResponseProps) => {
      if (!res.success || !res.data) return;
      setFound((prev) =>
        prev && prev.id === res.data.userId
          ? {
              ...prev,
              status: res.data.status,
              requestId: res.data.requestId ?? prev.requestId,
            }
          : prev,
      );
    };
    const onSearch = (res: ResponseProps) => {
      if (res.success && res.data) {
        if (res.data.email?.toLowerCase() !== queryRef.current) return;
        setSearching(false);
        setHasSearched(true);
        setFound(res.data);
        setSearchError("");
      } else {
        setSearching(false);
        setHasSearched(true);
        setFound(null);
        setSearchError(res?.message || "Không tìm thấy người dùng");
      }
    };

    searchUserByEmail(onSearch);
    sendFriendRequest(onSent);
    respondFriendRequest(onResponded);
    friendStatusChanged(onChanged);

    return () => {
      sendFriendRequest(onSent, true);
      respondFriendRequest(onResponded, true);
      friendStatusChanged(onChanged, true);
      searchUserByEmail(onSearch, true);
    };
  }, []);

  useEffect(() => {
    const email = query.trim().toLowerCase();
    queryRef.current = email;
    setFound(null);
    setSearchError("");
    setHasSearched(false);
    if (!email) {
      setSearching(false);
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setSearching(false);
      setSearchError("Vui lòng nhập email hợp lệ");
      return;
    }
    setSearching(true);
    const timeout = setTimeout(() => {
      searchUserByEmail({ email });
    }, 500);
    return () => clearTimeout(timeout);
  }, [query]);

  const handleAccept = (requestId: string) => {
    if (sending) return;
    setSending(true);
    respondFriendRequest({ requestId, accept: true });
  };

  const handleAddFriend = () => {
    if (!found || sending) return;
    setSending(true);
    sendFriendRequest({ userId: found.id });
  };
  const handleClear = () => {
    setQuery("");
    setFound(null);
    setSearchError("");
    setSearching(false);
    setHasSearched(false);
  };

  const renderFriendAction = () => {
    if (!found) return null;
    switch (found.status) {
      case "none":
        return (
          <Pill
            icon={
              <Icons.UserPlus size={15} color={colors.white} weight="bold" />
            }
            label="Kết bạn"
            onPress={handleAddFriend}
            disabled={sending}
          />
        );

      case "sent":
        return (
          <Pill
            icon={<Icons.Clock size={15} color={colors.white} weight="bold" />}
            label="Đã gửi lời mời"
            disabled
          />
        );

      case "received":
        return (
          <Pill
            icon={
              <Icons.UserCheck size={15} color={colors.white} weight="bold" />
            }
            label="Chấp nhận"
            onPress={() => {
              if (found.requestId) {
                handleAccept(found.requestId);
              }
            }}
          />
        );

      case "friend":
        return (
          <Pill
            icon={
              <Icons.CheckCircle size={15} color={colors.white} weight="fill" />
            }
            label="Bạn bè"
            disabled
          />
        );

      default:
        return null;
    }
  };

  return (
    <View
      style={[
        styles.sheet,
        {
          paddingTop: insets.top + verticalScale(16),
          paddingBottom: insets.bottom + 12,
        },
      ]}
    >
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.closeButton}
          activeOpacity={0.7}
          onPress={() => router.back()}
        >
          <Icons.X size={19} color={colors.white} weight="bold" />
        </TouchableOpacity>

        <View style={styles.headerContent}>
          <Typo size={21} color={colors.white} style={styles.bold}>
            Tin nhắn mới
          </Typo>

          <Typo size={12} color="rgba(255,255,255,0.5)">
            Tìm kiếm người dùng để bắt đầu trò chuyện.
          </Typo>
        </View>
      </View>

      <View style={styles.divider} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <View style={styles.searchBox}>
          <Icons.MagnifyingGlass size={20} color="rgba(255,255,255,0.5)" />

          <TextInput
            style={styles.searchInput}
            placeholder="Nhập email người dùng..."
            placeholderTextColor="rgba(255,255,255,0.4)"
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            returnKeyType="search"
          />

          {searching && <ActivityIndicator size="small" color="#EE010C" />}

          {!!query && !searching && (
            <TouchableOpacity hitSlop={10} onPress={handleClear}>
              <Icons.XCircle
                size={20}
                color={colors.neutral400}
                weight="fill"
              />
            </TouchableOpacity>
          )}
        </View>
        {!!searchError && (
          <View style={styles.errorBox}>
            <Icons.WarningCircle size={17} color="#FF646B" />

            <Typo size={12} color="#FF777D">
              {searchError}
            </Typo>
          </View>
        )}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.actionCard}
            activeOpacity={0.75}
            onPress={() => router.push("/(main)/createGroupScreen")}
          >
            <View style={styles.actionIcon}>
              <Icons.UsersThree size={23} color="#EE010C" weight="fill" />
            </View>

            <Typo size={15} color={colors.white} style={styles.bold}>
              Tạo nhóm
            </Typo>

            <Typo size={11} color="rgba(255,255,255,0.45)">
              Trò chuyện cùng nhau
            </Typo>

            <View style={styles.cardArrow}>
              <Icons.ArrowRight size={15} color="rgba(255,255,255,0.5)" />
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionCard}
            activeOpacity={0.75}
            onPress={() => router.push("/(main)/friendsScreen")}
          >
            <View style={styles.actionIcon}>
              <Icons.UserPlus size={23} color="#EE010C" weight="fill" />
            </View>
            <Typo size={15} color={colors.white} style={styles.bold}>
              Bạn bè
            </Typo>
            <Typo size={11} color="rgba(255,255,255,0.45)">
              Tìm và thêm bạn
            </Typo>
            <View style={styles.cardArrow}>
              <Icons.ArrowRight size={15} color="rgba(255,255,255,0.5)" />
            </View>
          </TouchableOpacity>
        </View>
        <View style={styles.sectionHeader}>
          <Typo size={13} color={colors.white} style={styles.bold}>
            Người dùng
          </Typo>
          <Typo size={11} color="rgba(255,255,255,0.4)">
            Tìm kiếm bằng email
          </Typo>
        </View>
        {found ? (
          <View style={styles.resultCard}>
            <View style={styles.resultHeader}>
              <View style={styles.onlineDot} />

              <Typo size={10} color="rgba(255,255,255,0.5)" style={styles.bold}>
                KẾT QUẢ TÌM KIẾM
              </Typo>
            </View>

            <View style={styles.userRow}>
              <Avatar size={52} uri={found.avatar || null} />

              <View style={styles.userInfo}>
                <Typo
                  size={15}
                  color={colors.white}
                  style={styles.bold}
                  textProps={{ numberOfLines: 1 }}
                >
                  {found.name}
                </Typo>

                <Typo
                  size={12}
                  color="rgba(255,255,255,0.5)"
                  textProps={{ numberOfLines: 1 }}
                >
                  {found.email}
                </Typo>
              </View>
            </View>

            <View style={styles.resultDivider} />

            <View style={styles.resultFooter}>
              <Typo size={11} color="rgba(255,255,255,0.4)">
                Trạng thái quan hệ
              </Typo>

              {renderFriendAction()}
            </View>
          </View>
        ) : searching ? (
          <View style={styles.emptyState}>
            <ActivityIndicator size="large" color="#EE010C" />

            <Typo size={12} color="rgba(255,255,255,0.5)">
              Đang tìm kiếm người dùng...
            </Typo>
          </View>
        ) : hasSearched && !searchError ? (
          <View style={styles.emptyState}>
            <Icons.UserCircle
              size={42}
              color="rgba(255,255,255,0.25)"
              weight="thin"
            />

            <Typo size={13} color="rgba(255,255,255,0.5)">
              Không tìm thấy người dùng
            </Typo>
          </View>
        ) : (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Icons.MagnifyingGlass size={27} color="rgba(255,255,255,0.35)" />
            </View>

            <Typo size={13} color="rgba(255,255,255,0.65)" style={styles.bold}>
              Tìm kiếm bạn bè
            </Typo>

            <Typo size={11} color="rgba(255,255,255,0.4)">
              Nhập email để tìm người dùng TaMi
            </Typo>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

export default NewMessageModal;

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    backgroundColor: "#101116",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingHorizontal: scale(18),
    paddingBottom: verticalScale(16),
  },

  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },

  headerContent: {
    flex: 1,
    gap: 3,
  },

  bold: {
    fontFamily: "Poppins_600SemiBold",
  },

  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
  },

  content: {
    paddingHorizontal: scale(18),
    paddingTop: verticalScale(18),
    paddingBottom: verticalScale(24),
  },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    minHeight: 52,
    paddingHorizontal: 15,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },

  searchInput: {
    flex: 1,
    color: colors.white,
    fontSize: 14,
    paddingVertical: verticalScale(12),
  },

  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 10,
    paddingHorizontal: 4,
  },

  actionRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: verticalScale(18),
  },

  actionCard: {
    flex: 1,
    minHeight: 132,
    padding: 14,
    borderRadius: 17,
    backgroundColor: "#1B1D25",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    gap: 7,
  },

  actionIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(238,1,12,0.12)",
    marginBottom: 3,
  },

  cardArrow: {
    position: "absolute",
    right: 13,
    top: 13,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: verticalScale(26),
    marginBottom: verticalScale(12),
  },

  resultCard: {
    padding: 15,
    borderRadius: 18,
    backgroundColor: "#1B1D25",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.09)",
  },

  resultHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 15,
  },

  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#EE010C",
  },

  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },

  userInfo: {
    flex: 1,
    gap: 4,
  },

  resultDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
    marginVertical: 15,
  },

  resultFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10,
  },

  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: verticalScale(38),
    gap: 10,
  },

  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.05)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 3,
  },
});
