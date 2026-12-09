import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, radius } from "@/constants/theme";
import Typo from "@/components/Typo";

import { ConversationProps, ResponseProps } from "../../../types";
import {
  addedToConversation,
  conversationUpdated,
  friendRequestReceived,
  friendStatusChanged,
  getConversations,
  getFriendRequests,
  leaveGroup,
  newConversation,
  newMessage,
  removedFromConversation,
} from "@/socket/socketEvent";
import ConversationItem from "@/components/ConversationItem";

const ChatsTab = () => {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [conversations, setConversations] = useState<ConversationProps[]>([]);
  const conRef = useRef<ConversationProps[]>([]);
  const [pedingCount, setPendingCount] = useState(0);
  const [seenCount, setSeenCount] = useState(0);

  const badgeCount = Math.max(pedingCount - seenCount, 0);
  useEffect(() => {
    conRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    const loadtALL = () => {
      getFriendRequests({});
      getConversations({});
    };
    const onConversation = (res: ResponseProps) => {
      if (res.success) setConversations(res.data);
    };
    const onNewConversation = (res: ResponseProps) => {
      if (res.success && res.data?.isNew) {
        setConversations((prev) =>
          prev.some((c) => c._id === res.data._id) ? prev : [res.data, ...prev],
        );
      }
    };
    const onNewMessage = (res: ResponseProps) => {
      if (!res.success) return;
      setConversations((prev) =>
        prev.map((item) =>
          item._id == res.data.conversationId
            ? { ...item, lastMessage: res.data }
            : item,
        ),
      );
    };
    const onRequests = (res: ResponseProps) => {
      if (!res.success) return;
      const count = res.data?.length ?? 0;
      setPendingCount(count);

      setSeenCount((prev) => Math.min(prev, count));
    };
    const refreshRequests = () => getFriendRequests(null);
    const refreshConversations = () => getConversations(null);
    const removeConversation = (res: ResponseProps) => {
      if (res.success && res.data?.conversationId) {
        setConversations((prev) =>
          prev.filter((c) => c._id !== res.data.conversationId),
        );
      }
    };

    getConversations(onConversation);
    newConversation(onNewConversation);
    newMessage(onNewMessage);
    getFriendRequests(onRequests);
    friendRequestReceived(refreshRequests);
    friendStatusChanged(refreshRequests);
    leaveGroup(removeConversation);
    removedFromConversation(removeConversation);
    conversationUpdated(refreshConversations);
    addedToConversation(refreshConversations);

    loadtALL();
    return () => {
      getConversations(onConversation, true);
      newConversation(onNewConversation, true);
      newMessage(onNewMessage, true);
      getFriendRequests(onRequests, true);
      friendRequestReceived(refreshRequests, true);
      friendStatusChanged(refreshRequests, true);
      leaveGroup(removeConversation, true);
      removedFromConversation(removeConversation, true);
      conversationUpdated(refreshConversations, true);
      addedToConversation(refreshConversations, true);
    };
  });

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.headerTop}>
        <View>
          <Typo size={26} style={styles.title}>
            Tin nhắn
          </Typo>
          <Typo size={13} style={styles.subtitle}>
            Kết nối và trò chuyện với mọi người
          </Typo>
        </View>

        <TouchableOpacity
          style={styles.createButton}
          onPress={() => {
            setSeenCount(pedingCount);
            router.push("/newChat");
          }}
          activeOpacity={0.7}
        >
          <Ionicons name="create-outline" size={23} color={colors.white} />
          {badgeCount > 0 && (
            <View style={styles.badge}>
              <Typo size={11} fontWeight="700" color={colors.red}>
                {badgeCount > 9 ? "9+" : badgeCount}
              </Typo>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.red} />
        <Typo size={14} style={styles.loadingText}>
          Đang tải tin nhắn...
        </Typo>
      </View>
    );
  }
  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIcon}>
        <Ionicons name="chatbubbles-outline" size={48} color={colors.red} />
      </View>

      <Typo size={18} style={styles.emptyTitle}>
        Chưa có cuộc trò chuyện
      </Typo>

      <Typo size={14} style={styles.emptyDescription}>
        Bắt đầu kết nối với bạn bè và gửi tin nhắn đầu tiên ngay nhé!
      </Typo>

      <TouchableOpacity
        style={styles.startButton}
        onPress={() => router.push("/newChat")}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={20} color={colors.white} />
        <Typo size={14} style={styles.startButtonText}>
          Bắt đầu trò chuyện
        </Typo>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={conversations}
        keyExtractor={(item) => item._id}
        renderItem={({ item, index }) => (
          <ConversationItem item={item} router={router} showDivider={false} />
        )}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
};

export default ChatsTab;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },

  header: {
    paddingTop: 12,
    paddingBottom: 20,
  },

  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 5,
    borderRadius: 11,
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: colors.white,
    fontWeight: "bold",
  },

  subtitle: {
    color: colors.neutral400,
    marginTop: 5,
  },

  createButton: {
    width: 50,
    height: 50,
    borderRadius: radius.full,
    backgroundColor: colors.red,
    alignItems: "center",
    justifyContent: "center",
  },

  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 30,
    flexGrow: 1,
  },

  loadingContainer: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },

  loadingText: {
    color: colors.neutral400,
    marginTop: 12,
  },

  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
    paddingBottom: 100,
  },

  emptyIcon: {
    width: 100,
    height: 100,
    borderRadius: 30,
    backgroundColor: "rgba(255,255,255,0.06)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },

  emptyTitle: {
    color: colors.white,
    fontWeight: "bold",
    marginBottom: 10,
  },

  emptyDescription: {
    color: colors.neutral400,
    textAlign: "center",
    lineHeight: 22,
  },

  startButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.red,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 24,
    gap: 8,
  },

  startButtonText: {
    color: colors.white,
    fontWeight: "600",
  },
});
