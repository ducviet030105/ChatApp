import { StyleSheet, TouchableOpacity, View } from "react-native";
import React from "react";
import moment from "moment";
import {  colors, spacingX } from "@/constants/theme";
import Avatar from "@/components/Avatar";
import Typo from "@/components/Typo";
import { useAuth } from "@/contexts/authContext";
import { ConversationListItemProps } from "../../types";

const IMAGE_RE = /\.(jpg|jpeg|png|gif|webp|heic)(\?.*)?$/i;

const getId = (p: any) => String(p?._id ?? p?.id ?? p ?? "");

const getInitials = (name: string, isGroup: boolean) => {
  let words = name.trim().split(/\s+/).filter(Boolean);
  if (isGroup && words.length > 1 && words[0].toLowerCase() === "nhóm") {
    words = words.slice(1);
  }
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0][0].toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
};
const formatShortTime = (date?: string | Date) => {
  if (!date) return "";
  const m = moment(date);
  const now = moment();
  const minutes = now.diff(m, "minutes");
  if (minutes < 1) return "Vừa xong";
  if (minutes < 60) return `${minutes} phút`;
  const hours = now.diff(m, "hours");
  if (hours < 24) return `${hours} giờ`;
  const days = now.diff(m, "days");
  if (days < 7) return `${days} ngày`;
  return m.isSame(now, "year") ? m.format("DD/MM") : m.format("DD/MM/YYYY");
};

const ConversationItem = ({
  item,
  showDivider = false,
  router,
}: ConversationListItemProps) => {
  const { user: currentUser } = useAuth();
  const myId = String(currentUser?.id ?? "");
  const lastMessage: any = item.lastMessage;
  const isDirect = item.type === "direct";
  const isGroup = !isDirect;

  const other = isDirect
    ? item.participants.find((p: any) => getId(p) !== myId)
    : null;

  const displayName = isDirect
    ? other?.name || "Người dùng"
    : item.name || "Nhóm chat";
  const avatar = isDirect ? other?.avatar : item.avatar;
  const unread: number = (item as any).unreadCount ?? 0;
  const hasUnread = unread > 0;
  const memberCount = item.participants?.length ?? 0;

  const getSubtitle = () => {
    if (!lastMessage) {
      return isGroup ? `${memberCount} thành viên` : "Hãy gửi lời chào";
    }
    if(lastMessage.deleted) {
      return "🚫 Tin nhắn đã được thu hồi";
    }
    const prefix = getId(lastMessage.sender) === myId ? "Bạn: " : "";
    if (!lastMessage.attachment) return `${prefix}${lastMessage.content ?? ""}`;
    if (IMAGE_RE.test(lastMessage.attachment)) return `${prefix}📷 Hình ảnh`;
    return `${prefix}📎 ${lastMessage.content || "Tệp đính kèm"}`;
  };

  const openConversation = () => {
    router.push({
      pathname: "/(main)/conversationScreen",
      params: {
        id: item._id,
        name: displayName,
        avatar: avatar ?? "",
        type: item.type,
        participants: JSON.stringify(item.participants),
      },
    });
  };

  return (
    <View>
      <TouchableOpacity
        style={styles.item}
        activeOpacity={0.7}
        onPress={openConversation}
      >
        {avatar ? (
          <Avatar uri={avatar} size={48} isGroup={isGroup} />
        ) : (
          <View style={[styles.fallback, isGroup && styles.fallbackGroup]}>
            <Typo size={13} fontWeight="600" color={isGroup ? colors.red : "#fff"}>
              {getInitials(displayName, isGroup)}
            </Typo>
          </View>
        )}

        <View style={styles.info}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Typo
                size={15}
                fontWeight="600"
                color={colors.white}
                textProps={{ numberOfLines: 1 }}
              >
                {displayName}
              </Typo>
            </View>
            {!!lastMessage && (
              <Typo size={12} color={hasUnread ? colors.red : "rgba(255,255,255,0.4)"}>
                {formatShortTime(lastMessage.createdAt)}
              </Typo>
            )}
          </View>

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Typo
                size={13}
                color={
                  hasUnread
                    ? "rgba(255,255,255,0.85)"
                    : "rgba(255,255,255,0.45)"
                }
                textProps={{ numberOfLines: 1 }}
              >
                {getSubtitle()}
              </Typo>
            </View>
            {hasUnread && (
              <View style={styles.badge}>
                <Typo size={11} fontWeight="600" color="#fff">
                  {unread > 99 ? "99+" : unread}
                </Typo>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>

      {showDivider && <View style={styles.divider} />}
    </View>
  );
};

export default ConversationItem;

const styles = StyleSheet.create({
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: spacingX._5,
  },
  fallback: {
    width: 48,
    height: 48,
    borderRadius: 48 / 2,
    backgroundColor: "#000",
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackGroup: {
    borderWidth: 1.5,
    borderColor: colors.red,
  },
  info: { flex: 1, gap: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: colors.red,
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(255,255,255,0.08)",
    marginLeft: 48 + 12 + spacingX._5,
  },
});
