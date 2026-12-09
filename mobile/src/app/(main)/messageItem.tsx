import {
  Linking,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { colors, radius } from "@/constants/theme";
import { Image as ExpoImage } from "expo-image";
import { Image as RNImage } from "react-native";
import * as Icons from "phosphor-react-native";
import { useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import Typo from "@/components/Typo";
import { MessageBubble } from "../../../types";

const IMAGE_RE = /\.(jpe?g|png|gif|webp|heic)(\?.*)?$/i;
const URL_RE = /(https?:\/\/\S+)/;
const R = 20;
const r = 6;
const LONG_PRESS_DELAY = 300;

const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

const MessageItem = ({
  item,
  isMine,
  isGroup,
  isFirst,
  isLast,
  onImagePress,
  onLongPress,
}: MessageBubble) => {
  const deleted = !!item.deleted;
  const text = deleted ? "" : item.content?.trim() || "";
  const att = deleted ? "" : item.attachment || "";
  const isImage = !!att && IMAGE_RE.test(att);
  const isFile = !!att && !isImage;
  const callUrl = text.includes("meet.jit.si") ? text.match(URL_RE)?.[1] : null;
  const textColor = colors.white;
  const [imageRatio, setImageRatio] = useState(4 / 3);

  useEffect(() => {
    if (!isImage) return;
    RNImage.getSize(
      att,
      (width, height) => setImageRatio(width / height),
      (error) => console.log("Cannot get image size:", error),
    );
  }, [att, isImage]);

  const radiusStyle = isMine
    ? {
        borderTopLeftRadius: R,
        borderBottomLeftRadius: R,
        borderTopRightRadius: isFirst ? R : r,
        borderBottomRightRadius: isLast ? R : r,
      }
    : {
        borderTopRightRadius: R,
        borderBottomRightRadius: R,
        borderTopLeftRadius: isFirst ? R : r,
        borderBottomLeftRadius: isLast ? R : r,
      };

  return (
    <View
      style={[
        styles.row,
        isMine ? styles.rowMine : styles.rowOther,
        { marginTop: isFile ? 10 : 2 },
      ]}
    >
      {!isMine && (
        <View style={styles.avatarSlot}>
          {isLast && <Avatar size={28} uri={item.sender.avatar || null} />}
        </View>
      )}

      <View
        style={{
          maxWidth: "80%",
          alignItems: isMine ? "flex-end" : "flex-start",
        }}
      >
        {!isMine && isGroup && isFirst && (
          <Typo
            size={12}
            color={colors.neutral500}
            style={{ marginLeft: 12, marginBottom: 2 }}
          >
            {item.sender.name}
          </Typo>
        )}

        <Pressable onLongPress={onLongPress} delayLongPress={LONG_PRESS_DELAY}>
          <View
            style={[
              styles.bubble,
              radiusStyle,
              deleted
                ? styles.bubbleDeleted
                : { backgroundColor: isMine ? "#2065EC" : colors.neutral700 },
              !deleted &&
                isImage &&
                !text && { backgroundColor: "transparent" },
            ]}
          >
            {deleted ? (
              <View style={styles.deletedRow}>
                <Icons.Prohibit
                  size={15}
                  color="rgba(255,255,255,0.5)"
                  weight="bold"
                />
                <Typo
                  size={14}
                  color="rgba(255,255,255,0.5)"
                  style={{ fontStyle: "italic" }}
                >
                  Tin nhắn đã được thu hồi
                </Typo>
              </View>
            ) : (
              <>
                {isImage && (
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => onImagePress?.(att)}
                    onLongPress={onLongPress}
                    delayLongPress={LONG_PRESS_DELAY}
                    style={styles.imageContainer}
                  >
                    <ExpoImage
                      source={{ uri: att }}
                      style={{ width: 260, aspectRatio: imageRatio }}
                      contentFit="contain"
                      transition={150}
                    />
                  </TouchableOpacity>
                )}

                {isFile && (
                  <TouchableOpacity
                    style={styles.fileRow}
                    onPress={() => Linking.openURL(att)}
                    onLongPress={onLongPress}
                    delayLongPress={LONG_PRESS_DELAY}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.fileIcon,
                        {
                          backgroundColor: isMine
                            ? "rgba(255,255,255,0.25)"
                            : colors.neutral200,
                        },
                      ]}
                    >
                      <Icons.FileText
                        size={22}
                        color={textColor}
                        weight="fill"
                      />
                    </View>
                    <Typo
                      size={14}
                      color={textColor}
                      textProps={{ numberOfLines: 2 }}
                      style={{ flexShrink: 1 }}
                    >
                      {text || "Tệp đính kèm"}
                    </Typo>
                  </TouchableOpacity>
                )}

                {callUrl ? (
                  <View style={styles.callCard}>
                    <View
                      style={[
                        styles.fileIcon,
                        {
                          backgroundColor: isMine
                            ? "rgba(255,255,255,0.25)"
                            : colors.neutral200,
                        },
                      ]}
                    >
                      {text.includes("📹") ? (
                        <Icons.VideoCamera
                          size={22}
                          color={textColor}
                          weight="fill"
                        />
                      ) : (
                        <Icons.Phone
                          size={22}
                          color={textColor}
                          weight="fill"
                        />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Typo size={14} fontWeight={"600"} color={textColor}>
                        Cuộc gọi
                      </Typo>
                      <TouchableOpacity
                        onPress={() => Linking.openURL(callUrl)}
                        onLongPress={onLongPress}
                        delayLongPress={LONG_PRESS_DELAY}
                      >
                        <Typo
                          size={13}
                          color={isMine ? colors.white : colors.neutral700}
                          fontWeight={"600"}
                        >
                          Tham gia ngay
                        </Typo>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  !!text &&
                  !isFile && (
                    <Typo size={15} color={textColor} style={styles.text}>
                      {text}
                    </Typo>
                  )
                )}
              </>
            )}
          </View>
        </Pressable>

        {isLast && (
          <Typo
            size={11}
            color={colors.neutral400}
            style={{ marginTop: 3, marginHorizontal: 6 }}
          >
            {hhmm(item.createdAt)}
          </Typo>
        )}
      </View>
    </View>
  );
};

export default MessageItem;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginVertical: 5,
  },
  rowMine: { justifyContent: "flex-end" },
  rowOther: { justifyContent: "flex-start" },
  avatarSlot: {
    width: 28,
    marginRight: 8,
    justifyContent: "flex-end",
  },
  bubble: { overflow: "hidden" },
  bubbleDeleted: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  deletedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  imageContainer: {
    width: "100%",
    overflow: "hidden",
    borderRadius: 12,
  },
  fileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    maxWidth: 260,
  },
  fileIcon: {
    width: 30,
    height: 38,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  callCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    minWidth: 190,
  },
  text: {
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
});
