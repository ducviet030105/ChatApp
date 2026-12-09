import Avatar from "@/components/Avatar";
import HeaderScreen from "@/components/HeaderScreen";
import Typo from "@/components/Typo";
import { colors, EMAIL_RE } from "@/constants/theme";
import {
  friendRequestReceived,
  friendStatusChanged,
  getFriendRequests,
  getFriends,
  newConversation,
  respondFriendRequest,
  searchFriendByEmail,
  unfriend,
} from "@/socket/socketEvent";
import { scale, verticalScale } from "@/utils/styles";
import { useRouter } from "expo-router";
import * as Icons from "phosphor-react-native";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Found, Friends, Request, ResponseProps } from "../../../types";
import { useAuth } from "@/contexts/authContext";

const FriendsScreen = () => {
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const [email, setEmail] = useState("");
  const [tab, setTab] = useState<"friends" | "requests">("friends");
  const [friends, setFriends] = useState<Friends[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [found, setFound] = useState<Found | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  const loadAll = () => {
    getFriends({});
    getFriendRequests({});
  };

  useEffect(() => {
    const onFriends = (res: ResponseProps) => {
      if (res.success) {
        setFriends(res.data);
      }
    };
    const onNewConversation = (res: ResponseProps) => {
      const conversation = res.data;
      router.push({
        pathname: "/(main)/conversationScreen",
        params: {
          id: String(conversation._id),
          name: conversation.name || "",
          avatar: conversation.avatar || "",
          type: "direct",
          participants: JSON.stringify(conversation.participants || []),
        },
      });
    };
    const onSearchResult = (res: ResponseProps) => {
      setSearching(false);
      if (res.success && res.data) {
        setFound(res.data);
        setSearchError("");
      } else {
        setFound(null);
        setSearchError(res?.message || "Không tìm thấy bạn bè");
      }
    };
    const onRequests = (res: ResponseProps) => {
      if (res.success) setRequests(res.data);
    };
    const onChanged = () => loadAll();
    const onRespond = (res: ResponseProps) => {
      loadAll();
    };
    const onUnfriend = (res: ResponseProps) => {
      if (res.success) {
        setFriends((prev) => prev.filter((f) => f.id !== res.data.userId));
      } else {
        Alert.alert("Lỗi", res.message ?? "Không thể hủy kết bạn");
      }
    };
    getFriends(onFriends);
    getFriendRequests(onRequests);
    friendRequestReceived(onChanged);
    friendStatusChanged(onChanged);
    respondFriendRequest(onRespond);
    searchFriendByEmail(onSearchResult);
    newConversation(onNewConversation);
    unfriend(onUnfriend);

    loadAll();
    return () => {
      getFriends(onFriends, true);
      getFriendRequests(onRequests, true);
      friendRequestReceived(onChanged, true);
      friendStatusChanged(onChanged, true);
      respondFriendRequest(onRespond, true);
      searchFriendByEmail(onSearchResult, true);
      newConversation(onNewConversation, true);
      unfriend(onUnfriend, true);
    };
  }, []);
  const onSearch = () => {
    const value = email.trim().toLowerCase();
    if (!EMAIL_RE.test(value)) {
      setFound(null);
      setSearchError("Vui lòng nhập email hợp lệ");
      return;
    }
    setTab("friends");
    setFound(null);
    setSearchError("");
    setSearching(true);
    searchFriendByEmail({ email: value });
  };

  const onSelectUser = (item: Friends) => {
    if (!currentUser?.id || !item.id) {
      console.log("Thiếu user ID");
      return;
    }
    newConversation({
      type: "direct",
      participants: [currentUser.id, item.id],
      name: "",
      avatar: "",
    });
  };

  const clearSearch = () => {
    setEmail("");
    setFound(null);
    setSearchError("");
    setSearching(false);
  };
  const respond = (request: Request, accept: boolean) => {
    respondFriendRequest({ requestId: request.requestId, accept });
    setRequests((prev) =>
      prev.filter((r) => r.requestId !== request.requestId),
    );
    if (!accept || !currentUser) return;
    newConversation({
      type: "direct",
      participants: [currentUser.id, request.user.id],
      name: "",
      avatar: "",
    });
  };
  const friendList = found ? friends.filter((f) => f.id === found.id) : friends;
  const list = tab === "friends" ? friendList : requests;
  const confirmUnfriend = (p: Friends) => {
    Alert.alert("Hủy kết bạn", `Bạn có chắc muốn hủy kết bạn với ${p.name}?`, [
      { text: "Không", style: "cancel" },
      {
        text: "Hủy kết bạn",
        style: "destructive",
        onPress: () => unfriend({ userId: p.id }),
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={{ flex: 1 }}>
        <HeaderScreen title="Bạn bè" subtitle="Kết nối và giữ liên lạc" />

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.searchRow}>
            <View style={styles.searchBox}>
              <Icons.MagnifyingGlass size={18} color="rgba(255,255,255,0.5)" />
              <TextInput
                style={styles.searchInput}
                placeholder="Nhập email để tìm bạn"
                placeholderTextColor="rgba(255,255,255,0.4)"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  if (!text) clearSearch();
                }}
                onSubmitEditing={onSearch}
                returnKeyType="search"
              />
              {!!email && (
                <TouchableOpacity hitSlop={8} onPress={clearSearch}>
                  <Icons.XCircle
                    size={18}
                    color={colors.neutral400}
                    weight="fill"
                  />
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity
              style={styles.findButton}
              activeOpacity={0.8}
              onPress={onSearch}
              disabled={searching}
            >
              {searching ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Typo size={15} color="#fff" style={styles.bold}>
                  Tìm
                </Typo>
              )}
            </TouchableOpacity>
          </View>
          {!!searchError && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 7,
                marginTop: 10,
              }}
            >
              <Icons.WarningCircle size={17} color="#FF646B" />
              <Typo size={12} color="#FF777D" style={{ flex: 1 }}>
                {searchError}
              </Typo>
            </View>
          )}

          <View style={styles.tabs}>
            <TouchableOpacity
              style={[styles.tab, tab === "friends" && styles.tabOn]}
              onPress={() => setTab("friends")}
              activeOpacity={0.8}
            >
              <Typo
                size={14}
                color={tab === "friends" ? "#fff" : "rgba(255,255,255,0.6)"}
                style={styles.bold}
              >
                Bạn bè {friends.length}
              </Typo>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, tab === "requests" && styles.tabOn]}
              onPress={() => setTab("requests")}
              activeOpacity={0.8}
            >
              <Typo
                size={14}
                color={tab === "requests" ? "#fff" : "rgba(255,255,255,0.6)"}
                style={styles.bold}
              >
                Lời mời {requests.length}
              </Typo>
            </TouchableOpacity>
          </View>

          <View style={styles.sectionHead}>
            <Typo size={12} color="rgba(255,255,255,0.55)" style={styles.bold}>
              {tab === "friends" ? "BẠN BÈ CỦA BẠN" : "LỜI MỜI KẾT BẠN"}
            </Typo>
            <Typo size={12} color="rgba(255,255,255,0.5)">
              {list.length} người
            </Typo>
          </View>

          <View style={styles.card}>
            {list.length === 0 ? (
              <Typo
                size={13}
                color="rgba(255,255,255,0.5)"
                style={styles.empty}
              >
                {tab === "friends"
                  ? found
                    ? "KẾT QUẢ TÌM KIẾM"
                    : "Bạn chưa có bạn bè nào"
                  : "Không có lời mời nào"}
              </Typo>
            ) : tab === "friends" ? (
              friendList.map((p, i) => (
                <View key={p.id}>
                  {i > 0 && <View style={styles.divider} />}
                  <View style={styles.row}>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <Avatar uri={p.avatar || null} size={48} />
                      <TouchableOpacity
                        hitSlop={10}
                        onPress={() => onSelectUser(p)}
                      >
                        <View style={{ flex: 1, paddingTop: 8 }}>
                          <Typo size={15} color="#fff" style={styles.bold}>
                            {p.name}
                          </Typo>
                          <Typo size={12} color="rgba(255,255,255,0.55)">
                            {p.email}
                          </Typo>
                        </View>
                      </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                      hitSlop={10}
                      onPress={() => confirmUnfriend(p)}
                    >
                      <Icons.ChatCircleDots size={26} color="#E5483D" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            ) : (
              requests.map((r, i) => (
                <View key={r.requestId}>
                  {i > 0 && <View style={styles.divider} />}
                  <View style={styles.row}>
                    <Avatar uri={r.user.avatar || null} size={48} />
                    <View style={{ flex: 1 }}>
                      <Typo size={15} color="#fff" style={styles.bold}>
                        {r.user.name}
                      </Typo>
                      <Typo size={12} color="rgba(255,255,255,0.55)">
                        {r.user.email}
                      </Typo>
                    </View>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <TouchableOpacity
                        style={[
                          styles.roundBtn,
                          { backgroundColor: colors.red },
                        ]}
                        onPress={() => respond(r, true)}
                      >
                        <Icons.Check size={16} color="#fff" weight="bold" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.roundBtn,
                          { backgroundColor: "#3A3A3E" },
                        ]}
                        onPress={() => respond(r, false)}
                      >
                        <Icons.X size={16} color="#fff" weight="bold" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>

          <TouchableOpacity
            style={styles.groupCard}
            activeOpacity={0.8}
            onPress={() => router.push("/(main)/createGroupScreen")}
          >
            <View style={styles.groupIcon}>
              <Icons.UsersThree size={22} color="#E5483D" />
            </View>
            <View style={{ flex: 1 }}>
              <Typo size={15} color="#fff" style={styles.bold}>
                Tạo nhóm mới
              </Typo>
              <Typo size={12} color="rgba(255,255,255,0.55)">
                Trò chuyện cùng những người bạn
              </Typo>
            </View>
            <Icons.ArrowRight size={18} color="#E5483D" />
          </TouchableOpacity>

          <View style={styles.safeRow}>
            <Icons.ShieldCheck size={18} color="rgba(255,255,255,0.7)" />
            <View style={{ flex: 1 }}>
              <Typo size={13} color="#fff" style={styles.bold}>
                Kết nối an toàn
              </Typo>
              <Typo
                size={12}
                color="rgba(255,255,255,0.55)"
                style={{ lineHeight: 17 }}
              >
                Tìm đúng người bằng địa chỉ email. Chỉ chấp nhận lời mời từ
                người bạn biết.
              </Typo>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

export default FriendsScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#161618",
  },
  headerWrap: {
    paddingHorizontal: scale(20),
    paddingTop: verticalScale(8),
  },
  content: {
    paddingHorizontal: scale(20),
    paddingBottom: verticalScale(16),
  },
  searchRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: verticalScale(22),
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: "#262629",
  },
  searchInput: {
    flex: 1,
    color: "#fff",
    fontSize: 14,
    paddingVertical: verticalScale(13),
  },
  findButton: {
    backgroundColor: colors.red,
    borderRadius: 14,
    paddingHorizontal: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  tabs: {
    flexDirection: "row",
    marginTop: verticalScale(16),
    backgroundColor: "#262629",
    borderRadius: 14,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: verticalScale(10),
    borderRadius: 10,
    alignItems: "center",
  },
  tabOn: { backgroundColor: colors.red },
  sectionHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: verticalScale(22),
    marginBottom: verticalScale(10),
  },
  card: { backgroundColor: "#262629", borderRadius: 16, paddingHorizontal: 12 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 12,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
    marginLeft: 60,
  },
  empty: { textAlign: "center", paddingVertical: verticalScale(24) },
  roundBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  groupCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#262629",
    borderRadius: 16,
    padding: 12,
    marginTop: verticalScale(16),
  },
  groupIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "rgba(217,58,46,0.15)",
    alignItems: "center",
    justifyContent: "center",
  },
  safeRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: verticalScale(22),
    paddingHorizontal: 4,
  },
  bottomBar: {
    paddingHorizontal: scale(20),
    paddingBottom: verticalScale(12),
    paddingTop: 8,
  },
  bottomButton: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.red,
    borderRadius: 14,
    paddingVertical: verticalScale(16),
  },
  bold: { fontFamily: "Poppins_600SemiBold" },
});
