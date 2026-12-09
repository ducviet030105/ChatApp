import Avatar from "@/components/Avatar";
import Typo from "@/components/Typo";
import { colors, radius, spacingX } from "@/constants/theme";
import { useAuth } from "@/contexts/authContext";
import { uploadFileToCloudinary } from "@/services/imageServices";
import {
  addedToConversation,
  conversationUpdated,
  deleteMessage,
  friendStatusChanged,
  getConversations,
  getFriendStatus,
  getMessages,
  messageDeleted,
  newMessage,
  removedFromConversation,
  respondFriendRequest,
  sendFriendRequest,
} from "@/socket/socketEvent";
import * as DocumentPicker from "expo-document-picker";
import { Image, ImageBackground } from "expo-image";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Icons from "phosphor-react-native";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MessageProps, ResponseProps } from "../../../types";
import MessageItem from "./messageItem";
const sameDay = (a: string, b: string) =>
  new Date(a).toDateString() === new Date(b).toDateString();

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Hôm nay";
  if (d.toDateString() === yest.toDateString()) return "Hôm qua";
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};
const ConversationScreen = () => {
  const { user: currentUser } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<MessageProps[]>([]);
  const [selectedImage, setSelectedImage] =
    useState<ImagePicker.ImagePickerAsset | null>(null);
  const [selectedFile, setSelectFile] =
    useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [viewerUri, setViewerUri] = useState<string | null>(null);
  const {
    id: conversationId,
    name,
    participants: stringifiedParticipants,
    avatar,
    type,
  } = useLocalSearchParams();

  const [participants, setParticipants] = useState<any[]>(() => {
    try {
      return JSON.parse(String(stringifiedParticipants ?? "[]"));
    } catch {
      return [];
    }
  });
  const [groupName, setGroupName] = useState(String(name ?? ""));
  const [groupAvatar, setGroupAvatar] = useState<string | undefined>(
    (avatar as string) || undefined,
  );

  const getId = (p: any) => String(p?._id ?? p?.id ?? "");
  const isDirect = type == "direct";
  const otherParticipant = isDirect
    ? participants.find((p: any) => getId(p) !== String(currentUser?.id))
    : null;
  const conversationAvatar = isDirect ? otherParticipant?.avatar : groupAvatar;
  const conversationName = isDirect ? otherParticipant?.name : groupName;
  const otherUserId = otherParticipant ? getId(otherParticipant) : undefined;

  const [friend, setFriend] = useState<{ status: string; requestId?: string }>({
    status: isDirect ? "loading" : "friend",
  });
  const canChat = !isDirect || friend.status === "friend";

  const canSend = !!message.trim() || !!selectedImage || !!selectedFile;

  useEffect(() => {
    const applyConversation = (c: any) => {
      if (!c || String(c._id) !== String(conversationId)) return false;
      if (Array.isArray(c.participants)) setParticipants(c.participants);
      if (c.name !== undefined) setGroupName(c.name ?? "");
      if (c.avatar !== undefined) setGroupAvatar(c.avatar || undefined);
      return true;
    };

    const onConversations = (res: ResponseProps) => {
      if (!res.success || !Array.isArray(res.data)) return;
      const current = res.data.find(
        (c: any) => String(c._id) === String(conversationId),
      );
      if (current) applyConversation(current);
    };

    const onUpdated = (res: ResponseProps) => {
      if (res?.success && res.data?._id) {
        if (applyConversation(res.data)) return;
        return;
      }
      getConversations({});
    };

    const onRemoved = (res: ResponseProps) => {
      if (
        res?.success &&
        String(res.data?.conversationId) === String(conversationId)
      ) {
        Alert.alert("Thông báo", "Bạn không còn trong nhóm này");
        router.back();
      }
    };
    const applyDeleted = (messageId: string) => {
      setMessages((prev) =>
        prev.map((m) =>
          String(m.id) === messageId
            ? ({
                ...m,
                deleted: true,
                content: "",
                attachment: null,
              } as MessageProps)
            : m,
        ),
      );
    };

    const onMessageDeleted = (res: ResponseProps) => {
      if (!res.success || !res.data?.messageId) return;
      applyDeleted(String(res.data.messageId));
    };

    const onDeleteResult = (res: ResponseProps) => {
      if (!res.success) {
        Alert.alert("Lỗi", res.message ?? "Không thể thu hồi");
        return;
      }
      if (res.data?.messageId) {
        applyDeleted(String(res.data.messageId));
        getConversations({});
      }
    };
    newMessage(newMessageHandler);
    getMessages(messagesHanlder);
    getConversations(onConversations);
    conversationUpdated(onUpdated);
    addedToConversation(onUpdated);
    removedFromConversation(onRemoved);
    messageDeleted(onMessageDeleted);
    deleteMessage(onDeleteResult);

    getMessages({ conversationId });
    if (isDirect && otherUserId) {
      getFriendStatus(friendHandler);
      friendStatusChanged(friendHandler);
      getFriendStatus({ userId: otherUserId });
    }

    return () => {
      newMessage(newMessageHandler, true);
      getMessages(messagesHanlder, true);
      getConversations(onConversations, true);
      conversationUpdated(onUpdated, true);
      addedToConversation(onUpdated, true);
      removedFromConversation(onRemoved, true);
      getFriendStatus(friendHandler, true);
      friendStatusChanged(friendHandler, true);
      messageDeleted(onMessageDeleted, true);
      deleteMessage(onDeleteResult, true);
    };
  }, []);

  const friendHandler = (res: ResponseProps) => {
    if (res.success && res.data.userId === otherUserId) {
      setFriend({ status: res.data.status, requestId: res.data.requestId });
    }
  };

  const newMessageHandler = (res: ResponseProps) => {
    setLoading(false);
    if (res.success) {
      if (res.data.conversationId == conversationId) {
        setMessages((prev) => [res.data as MessageProps, ...prev]);
      }
    } else {
      Alert.alert("Error", res.message);
    }
  };
  const messagesHanlder = (res: ResponseProps) => {
    if (res.success) {
      setMessages(res.data);
    }
  };
  const onDeleteMessage = (item: any) => {
    Alert.alert(
      "Thu hồi tin nhắn",
      "Tin nhắn sẽ bị thu hồi với tất cả mọi người.",
      [
        { text: "Hủy", style: "cancel" },
        {
          text: "Thu hồi",
          style: "destructive",
          onPress: () => deleteMessage({ messageId: item.id }),
        },
      ],
    );
  };

  const me = () => ({
    id: currentUser?.id,
    name: currentUser?.name,
    avatar: currentUser?.avatar,
  });
  const renderItem = ({ item, index }: { item: any; index: number }) => {
    const older = messages[index + 1] as any;
    const newer = messages[index - 1] as any;
    const GAP = 5 * 60 * 1000;
    const isFirst =
      !older ||
      older.sender.id !== item.sender.id ||
      !sameDay(older.createdAt, item.createdAt) ||
      new Date(item.createdAt).getTime() - new Date(older.createdAt).getTime() >
        GAP;
    const isLast =
      !newer ||
      newer.sender.id !== item.sender.id ||
      !sameDay(newer.createdAt, item.createdAt) ||
      new Date(newer.createdAt).getTime() - new Date(item.createdAt).getTime() >
        GAP;
    const showDate = !older || !sameDay(older.createdAt, item.createdAt);
    return (
      <View>
        {showDate && (
          <View style={styles.datePill}>
            <Typo size={12} color={colors.neutral500} fontWeight={"500"}>
              {dayLabel(item.createdAt)}
            </Typo>
          </View>
        )}
        <MessageItem
          item={item}
          isGroup={!isDirect}
          isMine={item.sender.id === currentUser?.id}
          isFirst={isFirst}
          isLast={isLast}
          onLongPress={
            item.sender.id === currentUser?.id && !item.deleted
              ? () => onDeleteMessage(item)
              : undefined
          }
          onImagePress={setViewerUri}
        />
      </View>
    );
  };

  const onPickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert("Permission", "Please allow access to your photos");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled) {
      setSelectedImage(result.assets[0]);
      setSelectFile(null);
    }
  };
  const onPickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled) return;

      const file = result.assets[0];

      if (file.size && file.size > 10 * 1024 * 1024) {
        Alert.alert("File quá lớn", "Dung lượng tối đa là 10MB");
        return;
      }

      setSelectFile(file);
      setSelectedImage(null);
    } catch (error) {
      console.log("Error picking file:", error);
      Alert.alert("Lỗi", "Không thể chọn file");
    }
  };
  const onCall = (video: boolean) => {
    if (!currentUser) return;
    const url = `https://meet.jit.si/tami-${conversationId}#config.startWithVideoMuted=${!video}`;

    newMessage({
      conversationId,
      sender: {
        id: currentUser.id,
        name: currentUser.name,
        avatar: currentUser.avatar,
      },
      content: `${video ? "📹" : "📞"} Tham gia cuộc gọi: ${url}`,
      attachment: null,
    });

    Linking.openURL(url);
  };
  const onSend = async () => {
    if (!message.trim() && !selectedImage && !selectedFile) return;

    if (!currentUser) return;
    setLoading(true);
    try {
      let attachment: string | null = null;
      let content = message.trim();
      if (selectedImage) {
        const needResize = (selectedImage.width ?? 0) > 1080;
        const manipulated = await ImageManipulator.manipulateAsync(
          selectedImage.uri,
          needResize ? [{ resize: { width: 1080 } }] : [],
          { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG },
        );

        const res = await uploadFileToCloudinary(
          {
            uri: manipulated.uri,
          },
          "Tami/conversationImage",
          "image",
        );
        if (!res.success || !res.data) {
          Alert.alert("Lỗi", res.message || "Không thể tải ảnh lên");
          return;
        }
        attachment = res.data;
      } else if (selectedFile) {
        const res = await uploadFileToCloudinary(
          {
            uri: selectedFile.uri,
            name: selectedFile.name,
            mimeType: selectedFile.mimeType || "application/octet-stream",
          },
          "Tami/conversationFile",
          "raw",
        );

        if (!res.success || !res.data) {
          throw new Error(res.message || "Không thể tải file lên");
        }

        attachment = res.data;
        content = selectedFile.name;
      }
      newMessage({
        conversationId,
        sender: me(),
        content: content,
        attachment,
      });
      setMessage("");
      setSelectedImage(null);
      setSelectFile(null);
    } catch (error) {
      console.log("Error sending messgae: ", error);
      Alert.alert("Error", "Failed to send message");
    } finally {
      setLoading(false);
    }
  };
  const openInfo = () => {
    router.push({
      pathname: "/(main)/conversationInfoScreen",
      params: {
        id: conversationId,
        type,
        name,
        avatar,
        participants: stringifiedParticipants,
      },
    });
  };

  return (
    <ImageBackground
      source={require("../../../assets/images/bgPattern.png")}
      style={{ flex: 1 }}
    >
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 6, backgroundColor: "transparent" },
        ]}
      >
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Icons.CaretLeft size={26} color={colors.white} weight="bold" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.headerInfo}
          onPress={openInfo}
          activeOpacity={0.7}
        >
          <Avatar
            size={40}
            uri={conversationAvatar || null}
            isGroup={type === "group"}
          />
          <View style={{ flex: 1 }}>
            <Typo
              size={17}
              fontWeight={"700"}
              color={colors.white}
              textProps={{ numberOfLines: 1 }}
            >
              {conversationName || "Conversation"}
            </Typo>
            <Typo size={12} color={colors.neutral500}>
              {isDirect
                ? friend.status === "friend"
                  ? "Bạn bè"
                  : friend.status === "loading"
                    ? ""
                    : "Chưa là bạn bè"
                : `${participants.length} thành viên`}
            </Typo>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          hitSlop={8}
          onPress={() => onCall(false)}
          disabled={!canChat}
        >
          <Icons.Phone
            size={24}
            color={canChat ? colors.white : colors.neutral300}
            weight="fill"
          />
        </TouchableOpacity>
        <TouchableOpacity
          hitSlop={8}
          onPress={() => onCall(true)}
          disabled={!canChat}
        >
          <Icons.VideoCamera
            size={26}
            color={canChat ? colors.white : colors.neutral300}
            weight="fill"
          />
        </TouchableOpacity>
        <TouchableOpacity hitSlop={8} onPress={openInfo}>
          <Icons.DotsThreeVertical
            size={26}
            color={colors.white}
            weight="bold"
          />
        </TouchableOpacity>
      </View>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <FlatList
          data={messages}
          inverted
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.messagesContent}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Avatar
                size={80}
                uri={conversationAvatar || null}
                isGroup={type === "group"}
              />
              <Typo
                size={18}
                fontWeight={"700"}
                color={colors.black}
                style={{ marginTop: 12 }}
              >
                {conversationName}
              </Typo>
              <Typo
                size={14}
                color={colors.neutral500}
                style={{ marginTop: 4, textAlign: "center" }}
              >
                Chưa có tin nhắn. Hãy nói xin chào 👋
              </Typo>
            </View>
          }
        />

        {(selectedImage || selectedFile) && (
          <View style={styles.previewBar}>
            {selectedImage ? (
              <Image
                source={{ uri: selectedImage.uri }}
                style={styles.previewImage}
                contentFit="cover"
              />
            ) : selectedFile ? (
              <View style={styles.selectedFile}>
                <Icons.FileText size={26} color={colors.blue} weight="fill" />

                <Typo
                  size={12}
                  color={colors.neutral700}
                  textProps={{ numberOfLines: 1 }}
                  style={{ flex: 1 }}
                >
                  {selectedFile.name}
                </Typo>
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.previewRemove}
              onPress={() => {
                setSelectedImage(null);
                setSelectFile(null);
              }}
              hitSlop={8}
            >
              <Icons.X size={12} color={colors.white} weight="bold" />
            </TouchableOpacity>
          </View>
        )}

        {canChat ? (
          <View
            style={[
              styles.composer,
              { paddingBottom: Math.max(insets.bottom, 10) },
            ]}
          >
            <TouchableOpacity style={styles.iconBtn} onPress={onPickImage}>
              <Icons.ImagesSquare size={26} color={colors.blue} weight="fill" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={onPickFile}>
              <Icons.Paperclip size={26} color={colors.blue} weight="bold" />
            </TouchableOpacity>
            <View style={styles.inputWrap}>
              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder="Nhắn tin"
                placeholderTextColor={colors.neutral400}
                style={styles.textInput}
                multiline
                maxLength={2000}
              />
            </View>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={onSend}
              disabled={!canSend || loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <View
                  style={{
                    width: 48,
                    height: 48,
                    backgroundColor: colors.blue,
                    borderRadius: radius.full,
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Icons.PaperPlaneRightIcon
                    size={26}
                    weight="fill"
                    color={canSend ? colors.white : colors.neutral600}
                  />
                </View>
              )}
            </TouchableOpacity>
          </View>
        ) : friend.status === "loading" ? null : (
          <View
            style={[
              styles.notice,
              { paddingBottom: Math.max(insets.bottom, 14) },
            ]}
          >
            {friend.status === "sent" && (
              <>
                <Icons.Clock
                  size={22}
                  color={colors.neutral500}
                  weight="fill"
                />
                <Typo size={14} color={colors.neutral600} style={{ flex: 1 }}>
                  Đang chờ {conversationName} xác nhận kết bạn. Bạn chưa thể
                  nhắn tin cho đến khi được chấp nhận.
                </Typo>
              </>
            )}
            {friend.status === "received" && (
              <>
                <Typo size={14} color={colors.neutral600} style={{ flex: 1 }}>
                  {conversationName} muốn kết bạn với bạn.
                </Typo>
                <TouchableOpacity
                  style={styles.noticeBtn}
                  onPress={() =>
                    friend.requestId &&
                    respondFriendRequest({
                      requestId: friend.requestId,
                      accept: true,
                    })
                  }
                >
                  <Typo size={14} fontWeight={"600"} color={colors.white}>
                    Chấp nhận
                  </Typo>
                </TouchableOpacity>
              </>
            )}
            {friend.status === "none" && (
              <>
                <Typo size={14} color={colors.white} style={{ flex: 1 }}>
                  Hai bạn chưa là bạn bè. Gửi lời mời để nhắn tin.
                </Typo>
                <TouchableOpacity
                  style={styles.noticeBtn}
                  onPress={() => {
                    sendFriendRequest({ userId: otherUserId });
                    setFriend({ status: "sent" });
                  }}
                >
                  <Typo size={14} fontWeight={"600"} color={colors.red}>
                    Kết bạn
                  </Typo>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}
      </KeyboardAvoidingView>
      <Modal
        visible={!!viewerUri}
        transparent
        animationType="fade"
        onRequestClose={() => setViewerUri(null)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.viewerBg}
          onPress={() => setViewerUri(null)}
        >
          {viewerUri && (
            <Image
              source={{ uri: viewerUri }}
              style={{ flex: 1 }}
              contentFit="contain"
            />
          )}
        </TouchableOpacity>
      </Modal>
    </ImageBackground>
  );
};

export default ConversationScreen;

const styles = StyleSheet.create({
  container: { flex: 1 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacingX._15,
    paddingHorizontal: spacingX._15,
    paddingBottom: 10,
    backgroundColor: colors.white,
  },
  headerInfo: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },

  messagesContent: {
    paddingHorizontal: spacingX._12,
    paddingVertical: 10,
    flexGrow: 1,
  },
  datePill: {
    alignSelf: "center",
    backgroundColor: colors.neutral100,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.full,
    marginVertical: 12,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    transform: [{ scaleY: -1 }],
  },

  previewBar: {
    paddingHorizontal: spacingX._15,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.neutral200,
  },
  previewImage: {
    height: 72,
    width: 72,
    borderRadius: 12,
  },
  previewRemove: {
    position: "absolute",
    top: -6,
    right: -6,
    height: 20,
    width: 20,
    borderRadius: 10,
    backgroundColor: colors.neutral600,
    alignItems: "center",
    justifyContent: "center",
  },

  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 4,
    paddingHorizontal: spacingX._10,
    paddingTop: 8,
  },
  iconBtn: {
    height: 42,
    width: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  inputWrap: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    backgroundColor: colors.neutral100,
    borderRadius: 22,
    paddingHorizontal: 16,
    marginRight: 8,
    justifyContent: "center",
  },
  textInput: {
    fontSize: 16,
    color: colors.neutral700,
    paddingVertical: Platform.OS === "ios" ? 10 : 6,
  },
  selectedFile: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    backgroundColor: colors.neutral100,
    borderRadius: 12,
    maxWidth: 260,
  },

  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: spacingX._15,
    paddingTop: 14,
    backgroundColor: "transparent",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.neutral200,
  },
  noticeBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.full,
    backgroundColor: colors.white,
  },

  viewerBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    justifyContent: "center",
  },
});
