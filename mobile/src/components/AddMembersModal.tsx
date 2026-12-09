import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import React, { useEffect, useMemo, useState } from "react";
import { colors, radius, spacingX } from "@/constants/theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { UserProps } from "../../types";
import Typo from "./Typo";
import * as Icons from "phosphor-react-native";
import Avatar from "./Avatar";
import { addMembers, getFriends } from "@/socket/socketEvent";
import Button from "./Button";

type Props = {
  visiable: boolean;
  onClose: () => void;
  conversationId: string;
  existingIds: string[];
};
const AddMembersModal = (props: Props) => {
  const { visiable, onClose, conversationId, existingIds } = props;
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  const [friends, setFriends] = useState<UserProps[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    if (!visiable) return;
    setQuery("");
    setSelected([]);
    setSubmitting(false);
    setLoading(false);

    const onFriends = (res: any) => {
      if (res.success) setFriends(res.data);
      setLoading(true);
    };
    const onResult = (res: any) => {
      setSubmitting(false);
      if (res.success) onClose();
      else Alert.alert("Lỗi", res.message);
    };

    getFriends(onFriends);
    addMembers(onResult);
    getFriends(null);
    return () => {
      getFriends(onFriends, true);
      addMembers(onResult, true);
    };
  }, [visiable]);

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return friends
      .filter((f) => !existingIds.includes(f.id))
      .filter((f) => !q || f.email?.toLocaleLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));
  }, [friends, existingIds, query]);
  const noOneToAdd =
    loading && friends.filter((f) => !existingIds.includes(f.id)).length === 0;
  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  const onSubmit = () => {
    if (!selected.length || submitting) return;
    setSubmitting(true);
    addMembers({ conversationId, userIds: selected });
  };
  return (
    <Modal
      visible={visiable}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.backdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={onClose}
          />
          <View
            style={[
              styles.sheet,
              {
                height: height * 0.82,
                paddingBottom: Math.max(insets.bottom, 12),
              },
            ]}
          >
            <View style={styles.handle} />

            <View style={styles.titleRow}>
              <Typo size={18} fontWeight={"800"} color={colors.black}>
                Thêm thành viên
              </Typo>
              <TouchableOpacity onPress={onClose} hitSlop={10}>
                <Icons.X size={22} color={colors.neutral600} weight="bold" />
              </TouchableOpacity>
            </View>

            <View style={styles.searchBar}>
              <Icons.MagnifyingGlass size={18} color={colors.neutral500} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Tìm kiếm bạn bè theo email"
                placeholderTextColor={colors.neutral400}
                style={styles.searchInput}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {!!query && (
                <TouchableOpacity onPress={() => setQuery("")} hitSlop={8}>
                  <Icons.XCircle
                    size={18}
                    color={colors.neutral400}
                    weight="fill"
                  />
                </TouchableOpacity>
              )}
            </View>

            <FlatList
              data={candidates}
              keyExtractor={(i) => i.id}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingBottom: 12, flexGrow: 1 }}
              renderItem={({ item }) => {
                const checked = selected.includes(item.id);
                return (
                  <TouchableOpacity
                    style={styles.row}
                    onPress={() => toggle(item.id)}
                    activeOpacity={0.6}
                  >
                    <Avatar size={46} uri={item.avatar || null} />
                    <View style={{ flex: 1 }}>
                      <Typo
                        size={16}
                        fontWeight={"600"}
                        color={colors.black}
                        textProps={{ numberOfLines: 1 }}
                      >
                        {item.name}
                      </Typo>
                      {!!item.email && (
                        <Typo
                          size={13}
                          color={colors.neutral500}
                          textProps={{ numberOfLines: 1 }}
                        >
                          {item.email}
                        </Typo>
                      )}
                    </View>
                    <View
                      style={[styles.checkbox, checked && styles.checkboxOn]}
                    >
                      {checked && (
                        <Icons.Check
                          size={14}
                          color={colors.white}
                          weight="bold"
                        />
                      )}
                    </View>
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                loading ? (
                  <View style={styles.empty}>
                    <Icons.UsersThree
                      size={44}
                      color={colors.neutral300}
                      weight="duotone"
                    />
                    <Typo
                      size={14}
                      color={colors.neutral500}
                      style={{ textAlign: "center", marginTop: 8 }}
                    >
                      {noOneToAdd
                        ? friends.length === 0
                          ? "Bạn chưa có bạn bè nào để thêm."
                          : "Tất cả bạn bè của bạn đã ở trong nhóm."
                        : "Không có bạn bè nào khớp."}
                    </Typo>
                  </View>
                ) : undefined
              }
            />
            <Button
              onPress={onSubmit}
              disabled={selected.length === 0}
              loading={submitting}
            >
              <Typo fontWeight={"bold"} color={colors.white} size={17}>
                {selected.length > 0
                  ? `Thêm (${selected.length})`
                  : "Chọn thành viên"}
              </Typo>
            </Button>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export default AddMembersModal;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacingX._20,
    paddingTop: 10,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.neutral300,
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 42,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    backgroundColor: colors.neutral100,
    marginBottom: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: colors.neutral700,
    paddingVertical: 0,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 9,
  },
  checkbox: {
    height: 24,
    width: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.neutral300,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
  },
});
