import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  SectionList,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import * as Icons from "phosphor-react-native";
import Typo from "@/components/Typo";
import Avatar from "@/components/Avatar";
import { useAuth } from "@/contexts/authContext";
import { scale, verticalScale } from "@/utils/styles";
import HeaderScreen from "@/components/HeaderScreen";
import { colors, radius } from "@/constants/theme";
import { Friends, ResponseProps } from "../../../types";
import { getFriends, newConversation } from "@/socket/socketEvent";
import { uploadFileToCloudinary } from "@/services/imageServices";

const CreateGroupScreen = () => {
  const router = useRouter();
  const { user: currentUser} = useAuth();
  const [groupName, setGroupName] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Friends[]>([]);
  const [selectedImage, setSelectedImage] =
    useState<ImagePicker.ImagePickerAsset | null>(null);
  const [friends, setFriends] = useState<Friends[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onFriends = (res: ResponseProps) => {
      if (res.success) setFriends(res.data);
    };

    const loadALL = () => {
      getFriends({});
    };

    getFriends(onFriends);

    loadALL();
    return () => {
      getFriends(onFriends, true);
    };
  }, []);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();

    const filtered = friends
      .filter(
        (f) =>
          !q ||
          f.name.toLowerCase().includes(q) ||
          (f.email ?? "").toLowerCase().includes(q),
      )
      .sort((a, b) => a.name.localeCompare(b.name, "vi"));

    const map: Record<string, Friends[]> = {};

    filtered.forEach((f) => {
      const letter = f.name.charAt(0).toUpperCase();

      if (!map[letter]) {
        map[letter] = [];
      }
      map[letter].push(f);
    });

    return Object.keys(map)
      .sort((a, b) => a.localeCompare(b, "vi"))
      .map((letter) => ({
        title: letter,
        data: map[letter],
      }));
  }, [friends, query]);

  const selectedFriends = friends.filter((f) => selected.some((item) => item.id === f.id));
  const memberCount = selected.length + 1;
  const canCreate =
    groupName.trim().length > 0 && selected.length > 1 && !loading;

  const toggle = (id: Friends) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const pickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Cần quyền truy cập", "Hãy cho phép truy cập thư viện ảnh");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!result.canceled) {
      setSelectedImage(result.assets[0]);
    }
  };

  const onCreate = async () => {
    if (!selectedImage?.uri) {
      Alert.alert("Thông báo", "Vui lòng chọn ảnh đại diện cho nhóm");
      return;
    }
    if (!currentUser) return;
      try {
        setLoading(true);
        let avatarUrl = "";
        const res = await uploadFileToCloudinary(
          {
            uri: selectedImage.uri,
            name: `image-conversation-${Date.now()}.jpg`,
            mimeType: selectedImage.mimeType || "image/jpeg",
          },
          "Tami/GroupConversation",
          "image",
        );
        if (!res.success || !res.data) {
          Alert.alert("Lỗi", res.message || "Không thể tải ảnh lên");
          return;
        }
        avatarUrl = res.data;
        newConversation({
          type: "group",
          participants: [currentUser.id, ...selected.map((s) => s.id)],
          name: groupName.trim(),
          avatar: avatarUrl,
        });

        router.back();
      } catch (e: any) {
        Alert.alert("Không thể tạo nhóm", e?.message ?? "Đã có lỗi xảy ra");
      } finally {
        setLoading(false);
      }
  };
  console.log(friends);

  const memberNames = ["Bạn", ...selectedFriends.map((f) => f.name)];
  const memberText =
    memberNames.length > 1
      ? memberNames.slice(0, -1).join(", ") +
        " và " +
        memberNames[memberNames.length - 1]
      : "Bạn";

  const ListHeader = (
    <View>
      <View style={styles.topRow}>
        <TouchableOpacity activeOpacity={0.8} onPress={pickAvatar}>
          <Avatar uri={selectedImage?.uri || null} size={84} />
          <View style={styles.cameraBadge}>
            <Icons.Camera size={14} color="#fff" weight="fill" />
          </View>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Typo size={11} color="rgba(255,255,255,0.6)" style={styles.bold}>
            TÊN NHÓM
          </Typo>
          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.nameInput}
              placeholder="Nhập tên nhóm"
              placeholderTextColor="rgba(255,255,255,0.4)"
              value={groupName}
              maxLength={50}
              onChangeText={setGroupName}
            />
            {!!groupName && (
              <TouchableOpacity
                style={styles.clearButton}
                hitSlop={8}
                onPress={() => {
                  setGroupName("");
                }}
              >
                <Icons.XCircle
                  size={18}
                  color={colors.neutral400}
                  weight="fill"
                />
              </TouchableOpacity>
            )}
          </View>

          <Typo
            size={11}
            color="rgba(255,255,255,0.5)"
            style={{ textAlign: "right" }}
          >
            {groupName.length}/{50}
          </Typo>
        </View>
      </View>

      <View style={styles.searchBox}>
        <Icons.MagnifyingGlass size={18} color="rgba(255,255,255,0.5)" />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm bạn bè"
          placeholderTextColor="rgba(255,255,255,0.4)"
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
        />
      </View>

      <View style={styles.sectionHead}>
        <Typo size={12} color="rgba(255,255,255,0.55)" style={styles.bold}>
          BẠN BÈ
        </Typo>
        <Typo size={12} color="#E5483D">
          Đã chọn {selected.length}
        </Typo>
      </View>
    </View>
  );

  const ListFooter = (
    <View style={styles.infoBox}>
      <Icons.Info size={18} color="#E5483D" />
      <View style={{ flex: 1 }}>
        <Typo size={13} color="#fff" style={styles.bold}>
          Nhóm gồm {memberCount} thành viên
        </Typo>
        <Typo
          size={12}
          color="rgba(255,255,255,0.55)"
          style={{ lineHeight: 17 }}
        >
          {memberText}. Bạn có thể thêm thành viên sau khi tạo nhóm.
        </Typo>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <HeaderScreen
            title="Tạo nhóm"
            subtitle="Cùng nhau bắt đầu cuộc trò chuyện"
          />

          <SectionList
            sections={sections}
            keyExtractor={(f) => f.id}
            keyboardShouldPersistTaps="handled"
            stickySectionHeadersEnabled={false}
            contentContainerStyle={styles.listContent}
            ListHeaderComponent={ListHeader}
            ListFooterComponent={ListFooter}
            renderSectionHeader={({ section }) => (
              <Typo
                size={13}
                color="#E5483D"
                style={[styles.bold, styles.letter]}
              >
                {section.title}
              </Typo>
            )}
            renderItem={({ item }) => {
              const isSelected = selected.some((friend) => friend.id === item.id);
              return (
                <TouchableOpacity
                  style={styles.friendCard}
                  activeOpacity={0.8}
                  onPress={() => toggle(item)}
                >
                  <Avatar uri={item.avatar || null} size={46} />
                  <View style={{ flex: 1 }}>
                    <Typo size={15} color="#fff" style={styles.bold}>
                      {item.name}
                    </Typo>
                    <Typo size={12} color="rgba(255,255,255,0.55)">
                      {item.email}
                    </Typo>
                  </View>
                  <View style={[styles.check, isSelected && styles.checkOn]}>
                    {isSelected && (
                      <Icons.Check size={14} color="#fff" weight="bold" />
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
          />

          <View style={styles.bottomBar}>
            <TouchableOpacity
              style={[styles.createButton, !canCreate && { opacity: 0.45 }]}
              activeOpacity={0.8}
              disabled={!canCreate}
              onPress={onCreate}
            >
              <Typo size={15} color="#fff" style={styles.bold}>
                Tạo nhóm · {memberCount} thành viên
              </Typo>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
};

export default CreateGroupScreen;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#161618" },
  headerWrap: { paddingHorizontal: scale(20), paddingTop: verticalScale(8) },
  listContent: {
    paddingHorizontal: scale(20),
    paddingBottom: verticalScale(16),
  },
  topRow: {
    flexDirection: "row",
    gap: 14,
    marginTop: verticalScale(20),
    alignItems: "center",
  },
  cameraBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: radius.full,
    backgroundColor: colors.red,
    alignItems: "center",
    justifyContent: "center",
  },
  nameInput: {
    flex: 1,
    marginTop: 6,
    backgroundColor: "#262629",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: verticalScale(12),
    color: "#fff",
    fontSize: 15,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: verticalScale(18),
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: "#262629",
  },
  clearButton: {
    position: "absolute",
    bottom: 15,
    right: 10,
  },
  inputWrapper: {
    flexDirection: "row",
  },
  searchInput: {
    flex: 1,
    color: "#fff",
    fontSize: 14,
    paddingVertical: verticalScale(13),
  },
  sectionHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: verticalScale(20),
    marginBottom: verticalScale(8),
  },
  letter: { marginTop: verticalScale(6), marginBottom: verticalScale(6) },
  friendCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#262629",
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  checkOn: { backgroundColor: colors.red, borderColor: colors.red },
  infoBox: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    backgroundColor: "#262629",
    borderRadius: 14,
    padding: 14,
    marginTop: verticalScale(24),
  },
  bottomBar: {
    paddingHorizontal: scale(20),
    paddingBottom: verticalScale(12),
    paddingTop: 8,
  },
  createButton: {
    backgroundColor: colors.red,
    borderRadius: 14,
    paddingVertical: verticalScale(16),
    alignItems: "center",
  },
  bold: { fontFamily: "Poppins_600SemiBold" },
});
