import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import React, { useEffect, useMemo, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image, ImageBackground } from "expo-image";
import * as Icons from "phosphor-react-native";
import Avatar from "@/components/Avatar";
import Typo from "@/components/Typo";
import { colors, radius, spacingX, spacingY } from "@/constants/theme";
import { useAuth } from "@/contexts/authContext";
import {
  conversationUpdated,
  getConversationInfo,
  leaveGroup,
  removeMember,
  removedFromConversation,
  setAdmin,
} from "@/socket/socketEvent";
import { ConversationInfo as Info, Role, UserProps } from "../../../types";
import HeaderScreen from "@/components/HeaderScreen";
import { verticalScale } from "@/utils/styles";
import AddMembersModal from "@/components/AddMembersModal";
const GAP = 4;

const ConversationInfo = () => {
  const { id: conversationId } = useLocalSearchParams<{ id: string }>();
  const { user: currentUser } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [addOpen, setAddOpen] = useState(false);

  const [info, setInfo] = useState<Info | null>(null);
  const [tab, setTab] = useState<"photos" | "members">("photos");
  const [showAll, setShowAll] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [sheetMember, setSheetMember] = useState<UserProps | null>(null);

  const fetchInfo = () => getConversationInfo({ conversationId });

  useEffect(() => {
    const onInfo = (res: any) => {
      if (res.success) setInfo(res.data);
      else Alert.alert("Lỗi", res.message);
    };
    const onUpdated = (res: any) => {
      if (res.success && res.data.conversationId === conversationId)
        fetchInfo();
    };
    const onActionResult = (res: any) => {
      if (!res.success) Alert.alert("Lỗi", res.message);
    };
    const onLeft = (res: any) => {
      if (res.success) router.replace("/(tabs)");
      else Alert.alert("Lỗi", res.message);
    };
    const onRemoved = (res: any) => {
      if (res.success && res.data.conversationId === conversationId) {
        Alert.alert("Thông báo", "Bạn đã bị xóa khỏi nhóm");
        router.replace("/(tabs)");
      }
    };

    getConversationInfo(onInfo);
    conversationUpdated(onUpdated);
    removeMember(onActionResult);
    setAdmin(onActionResult);
    leaveGroup(onLeft);
    removedFromConversation(onRemoved);
    fetchInfo();

    return () => {
      getConversationInfo(onInfo, true);
      conversationUpdated(onUpdated, true);
      removeMember(onActionResult, true);
      setAdmin(onActionResult, true);
      leaveGroup(onLeft, true);
      removedFromConversation(onRemoved, true);
    };
  }, []);

  const myId = currentUser?.id as string;
  const isGroup = info?.type === "group";

  const roleOf = (uid: string): Role =>
    !info
      ? "member"
      : uid === info.createdBy
        ? "leader"
        : info.admins.includes(uid)
          ? "admin"
          : "member";

  const iAmLeader = roleOf(myId) === "leader";
  const iAmAdmin = roleOf(myId) === "admin";
  const canAdd = isGroup && (iAmAdmin || iAmLeader);
  const PlusUser = () => setAddOpen(true);

  const members = useMemo(() => {
    if (!info) return [];
    const rank: Record<Role, number> = { leader: 0, admin: 1, member: 2 };
    return [...info.participants].sort(
      (a, b) =>
        rank[roleOf(a.id)] - rank[roleOf(b.id)] ||
        a.name.localeCompare(b.name, "vi"),
    );
  }, [info]);

  const confirm = (
    title: string,
    msg: string,
    okText: string,
    onOk: () => void,
  ) =>
    Alert.alert(title, msg, [
      { text: "Hủy", style: "cancel" },
      { text: okText, style: "destructive", onPress: onOk },
    ]);

  const canPromote = (m: UserProps) =>
    iAmLeader && m.id !== myId && roleOf(m.id) !== "leader";
  const canRemove = (m: UserProps) =>
    m.id !== myId &&
    roleOf(m.id) !== "leader" &&
    (iAmLeader || (iAmAdmin && roleOf(m.id) === "member"));
  const canManage = (m: UserProps) => canPromote(m) || canRemove(m);

  const doToggleAdmin = (m: UserProps) => {
    setSheetMember(null);
    setAdmin({
      conversationId,
      userId: m.id,
      isAdmin: roleOf(m.id) !== "admin",
    });
  };
  const doRemove = (m: UserProps) => {
    setSheetMember(null);
    confirm("Xóa thành viên", `Xóa ${m.name} khỏi nhóm?`, "Xóa", () =>
      removeMember({ conversationId, userId: m.id }),
    );
  };
  const doLeave = () =>
    confirm(
      "Rời nhóm",
      iAmLeader
        ? "Bạn là trưởng nhóm. Quyền trưởng nhóm sẽ được chuyển cho người khác khi bạn rời đi. Rời nhóm?"
        : "Bạn chắc chắn muốn rời nhóm?",
      "Rời nhóm",
      () => leaveGroup({ conversationId }),
    );
  const Header = (
    <View style={styles.header}>
      <TouchableOpacity
        onPress={() => router.back()}
      >
        <Icons.CaretLeftIcon
          size={verticalScale(26)}
          color={colors.white}
          weight="bold"
        />
      </TouchableOpacity>
      <Typo size={20} color={colors.white} fontWeight={"800"}>
        {isGroup ? "Thông tin nhóm" : "Thông tin"}
      </Typo>
      <View style={{ width: 30 }}>
        {canAdd && (
          <TouchableOpacity onPress={PlusUser} hitSlop={8}>
            <Icons.UserPlus size={26} color={colors.white} weight="bold" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  if (!info) {
    return (
      <ImageBackground
        source={require("../../../assets/images/bgPattern.png")}
        style={{ flex: 1 }}
      >
        <View style={{ flex: 1 }}>
          {Header}
          <View
            style={[
              styles.content,
              { alignItems: "center", justifyContent: "center" },
            ]}
          >
            <ActivityIndicator color={colors.primary} />
          </View>
        </View>
      </ImageBackground>
    );
  }

  const other = !isGroup ? info.participants.find((p) => p.id !== myId) : null;
  const cell = (width - spacingX._20 * 2 - GAP * 2) / 3;
  const visibleImages = showAll ? info.images : info.images.slice(0, 9);

  const roleBadge = (role: Role) =>
    role === "leader" ? (
      <View style={[styles.badge, { backgroundColor: "#fef3c7" }]}>
        <Icons.Crown size={12} color="#b45309" weight="fill" />
        <Typo size={11} fontWeight={"700"} color="#b45309">
          Trưởng nhóm
        </Typo>
      </View>
    ) : role === "admin" ? (
      <View style={[styles.badge, { backgroundColor: "#e0e7ff" }]}>
        <Icons.ShieldCheck size={12} color={colors.primary} weight="fill" />
        <Typo size={11} fontWeight={"700"} color={colors.primary}>
          Quản trị viên
        </Typo>
      </View>
    ) : null;

  const photosSection = (
    <View>
      {isGroup ? null : (
        <Typo
          size={16}
          fontWeight={"700"}
          color={colors.neutral700}
          style={{ marginBottom: spacingY._10 }}
        >
          Ảnh đã gửi
        </Typo>
      )}
      {info.images.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Icons.ImageSquare
              size={34}
              color={colors.neutral400}
              weight="duotone"
            />
          </View>
          <Typo size={15} fontWeight={"700"} color={colors.neutral700}>
            Chưa có ảnh nào
          </Typo>
          <Typo
            size={13}
            color={colors.neutral500}
            style={{ textAlign: "center" }}
          >
            Ảnh được gửi trong cuộc trò chuyện sẽ hiện ở đây.
          </Typo>
        </View>
      ) : (
        <>
          <View style={styles.grid}>
            {visibleImages.map((img, i) => (
              <TouchableOpacity
                key={img.id}
                activeOpacity={0.85}
                onPress={() => setViewerIndex(i)}
              >
                <Image
                  source={{ uri: img.url }}
                  style={{
                    width: cell,
                    height: cell,
                    borderRadius: 12,
                    backgroundColor: colors.neutral100,
                  }}
                  contentFit="cover"
                  transition={120}
                />
              </TouchableOpacity>
            ))}
          </View>
          {info.images.length > 9 && (
            <TouchableOpacity
              style={styles.moreBtn}
              onPress={() => setShowAll((p) => !p)}
              activeOpacity={0.7}
            >
              <Typo size={14} fontWeight={"700"} color={colors.primary}>
                {showAll ? "Thu gọn" : `Xem tất cả (${info.images.length})`}
              </Typo>
              {showAll ? (
                <Icons.CaretUp size={14} color={colors.primary} weight="bold" />
              ) : (
                <Icons.CaretDown
                  size={14}
                  color={colors.primary}
                  weight="bold"
                />
              )}
            </TouchableOpacity>
          )}
        </>
      )}
    </View>
  );

  const membersSection = (
    <View>
      {members.map((m, i) => {
        const role = roleOf(m.id);
        const manageable = canManage(m);
        return (
          <TouchableOpacity
            key={m.id}
            style={[
              styles.memberRow,
              i !== members.length - 1 && styles.divider,
            ]}
            activeOpacity={manageable ? 0.6 : 1}
            onPress={() => manageable && setSheetMember(m)}
          >
            <Avatar size={46} uri={m.avatar || null} />
            <View style={{ flex: 1, gap: 3 }}>
              <Typo
                size={16}
                fontWeight={"600"}
                color={colors.black}
                textProps={{ numberOfLines: 1 }}
              >
                {m.name}
                {m.id === myId ? " (Bạn)" : ""}
              </Typo>
              {roleBadge(role) ?? (
                <Typo
                  size={12}
                  color={colors.neutral500}
                  textProps={{ numberOfLines: 1 }}
                >
                  {m.email}
                </Typo>
              )}
            </View>
            {manageable && (
              <Icons.DotsThreeVertical
                size={22}
                color={colors.neutral500}
                weight="bold"
              />
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <ImageBackground
      source={require("../../../assets/images/bgPattern.png")}
      style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        {Header}
        <View style={styles.profile}>
          <View style={styles.avatarRing}>
            <Avatar
              size={92}
              uri={(isGroup ? info.avatar : other?.avatar) || null}
              isGroup={isGroup}
            />
          </View>
          <Typo
            size={22}
            fontWeight={"800"}
            color={colors.white}
            textProps={{ numberOfLines: 1 }}
            style={{ marginTop: 10, textAlign: "center" }}
          >
            {isGroup ? info.name : other?.name}
          </Typo>
          {!isGroup && !!other?.email && (
            <Typo size={14} color={colors.neutral200}>
              {other.email}
            </Typo>
          )}
          <View style={styles.stats}>
            {isGroup && (
              <View style={styles.stat}>
                <Icons.UsersThree
                  size={14}
                  color={colors.white}
                  weight="fill"
                />
                <Typo size={12} fontWeight={"600"} color={colors.white}>
                  {info.participants.length} thành viên
                </Typo>
              </View>
            )}
            <View style={styles.stat}>
              <Icons.ImageSquare size={14} color={colors.white} weight="fill" />
              <Typo size={12} fontWeight={"600"} color={colors.white}>
                {info.images.length} ảnh
              </Typo>
            </View>
          </View>
        </View>

        <View style={styles.content}>
          {isGroup && (
            <View style={styles.tabs}>
              {(
                [
                  { key: "photos", label: "Ảnh", count: info.images.length },
                  {
                    key: "members",
                    label: "Thành viên",
                    count: info.participants.length,
                  },
                ] as const
              ).map((t) => {
                const active = tab === t.key;
                return (
                  <TouchableOpacity
                    key={t.key}
                    activeOpacity={0.8}
                    style={[styles.tabStyle, active && styles.activeTabStyle]}
                    onPress={() => setTab(t.key)}
                  >
                    <Typo
                      size={14}
                      fontWeight={active ? "700" : "500"}
                      color={active ? colors.white : colors.neutral600}
                    >
                      {t.label}
                    </Typo>
                    <View
                      style={[
                        styles.countBadge,
                        active && { backgroundColor: "rgba(255,255,255,0.28)" },
                      ]}
                    >
                      <Typo
                        size={11}
                        fontWeight={"700"}
                        color={active ? colors.white : colors.neutral600}
                      >
                        {t.count}
                      </Typo>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingTop: spacingY._15,
              paddingBottom: insets.bottom + 30,
            }}
          >
            {!isGroup || tab === "photos" ? photosSection : membersSection}

            {isGroup && (
              <TouchableOpacity
                style={styles.leaveBtn}
                onPress={doLeave}
                activeOpacity={0.7}
              >
                <Icons.SignOut size={20} color={colors.danger} weight="bold" />
                <Typo size={16} fontWeight={"700"} color={colors.danger}>
                  Rời nhóm
                </Typo>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </View>
      <Modal
        visible={!!sheetMember}
        transparent
        animationType="slide"
        onRequestClose={() => setSheetMember(null)}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={() => setSheetMember(null)}
        />
        {sheetMember && (
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHead}>
              <Avatar size={48} uri={sheetMember.avatar || null} />
              <View style={{ flex: 1, gap: 3 }}>
                <Typo size={17} fontWeight={"700"} color={colors.black}>
                  {sheetMember.name}
                </Typo>
                {roleBadge(roleOf(sheetMember.id))}
              </View>
            </View>

            {canPromote(sheetMember) && (
              <SheetAction
                icon={
                  <Icons.ShieldCheck
                    size={22}
                    color={colors.primary}
                    weight="fill"
                  />
                }
                label={
                  roleOf(sheetMember.id) === "admin"
                    ? "Gỡ quyền quản trị viên"
                    : "Phân làm quản trị viên"
                }
                onPress={() => doToggleAdmin(sheetMember)}
              />
            )}
            {canRemove(sheetMember) && (
              <SheetAction
                icon={
                  <Icons.UserMinus
                    size={22}
                    color={colors.danger}
                    weight="fill"
                  />
                }
                label="Xóa khỏi nhóm"
                color={colors.danger}
                onPress={() => doRemove(sheetMember)}
              />
            )}
            <SheetAction
              icon={
                <Icons.X size={22} color={colors.neutral600} weight="bold" />
              }
              label="Đóng"
              color={colors.neutral600}
              onPress={() => setSheetMember(null)}
            />
          </View>
        )}
      </Modal>
      <Modal
        visible={viewerIndex !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setViewerIndex(null)}
      >
        <View style={styles.viewerBg}>
          {viewerIndex !== null && (
            <FlatList
              data={info.images}
              keyExtractor={(i) => i.id}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              initialScrollIndex={viewerIndex}
              getItemLayout={(_, index) => ({
                length: width,
                offset: width * index,
                index,
              })}
              onMomentumScrollEnd={(e) =>
                setViewerIndex(
                  Math.round(e.nativeEvent.contentOffset.x / width),
                )
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  activeOpacity={1}
                  onPress={() => setViewerIndex(null)}
                >
                  <Image
                    source={{ uri: item.url }}
                    style={{ width, height }}
                    contentFit="contain"
                  />
                </TouchableOpacity>
              )}
            />
          )}
          <View style={[styles.viewerTop, { paddingTop: insets.top + 8 }]}>
            <TouchableOpacity onPress={() => setViewerIndex(null)} hitSlop={12}>
              <Icons.X size={26} color={colors.white} weight="bold" />
            </TouchableOpacity>
            <Typo size={15} fontWeight={"600"} color={colors.white}>
              {viewerIndex !== null
                ? `${viewerIndex + 1} / ${info.images.length}`
                : ""}
            </Typo>
            <View style={{ width: 26 }} />
          </View>
        </View>
      </Modal>
      <AddMembersModal
        visiable={addOpen}
        onClose={() => setAddOpen(false)}
        conversationId={conversationId}
        existingIds={info.participants.map((p) => p.id)}
      />
    </ImageBackground>
  );
};

const SheetAction = ({
  icon,
  label,
  onPress,
  color = colors.black,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  color?: string;
}) => (
  <TouchableOpacity
    style={styles.sheetAction}
    onPress={onPress}
    activeOpacity={0.6}
  >
    {icon}
    <Typo size={16} fontWeight={"600"} color={color}>
      {label}
    </Typo>
  </TouchableOpacity>
);

export default ConversationInfo;

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacingX._20,
    paddingTop: spacingY._40,
    paddingBottom: spacingY._10,
  },

  profile: {
    alignItems: "center",
    paddingHorizontal: spacingX._20,
    paddingBottom: spacingY._20,
  },
  avatarRing: {
    padding: 3,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.4)",
  },
  stats: { flexDirection: "row", gap: 8, marginTop: 12 },
  stat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: "rgba(255,255,255,0.15)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },

  content: {
    flex: 1,
    backgroundColor: colors.white,
    borderTopLeftRadius: radius._50,
    borderTopRightRadius: radius._50,
    borderCurve: "continuous",
    overflow: "hidden",
    paddingHorizontal: spacingX._20,
    paddingTop: spacingY._20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 12,
  },

  tabs: {
    flexDirection: "row",
    backgroundColor: colors.neutral100,
    borderRadius: radius.full,
    padding: 4,
  },
  tabStyle: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: spacingY._10,
    borderRadius: radius.full,
  },
  activeTabStyle: {
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  countBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.neutral200,
  },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  moreBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: spacingY._15,
  },
  empty: {
    alignItems: "center",
    gap: spacingY._10,
    paddingVertical: 40,
    paddingHorizontal: spacingX._20,
  },
  emptyIcon: {
    height: 76,
    width: 76,
    borderRadius: radius.full,
    backgroundColor: colors.neutral100,
    alignItems: "center",
    justifyContent: "center",
  },

  memberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.neutral200,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },

  leaveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: spacingY._25,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: "#fff1f2",
  },

  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacingX._20,
    paddingTop: 10,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.neutral300,
    marginBottom: 14,
  },
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 12,
  },
  sheetAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.neutral200,
  },

  viewerBg: { flex: 1, backgroundColor: "#000" },
  viewerTop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacingX._15,
    paddingBottom: 10,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
});
