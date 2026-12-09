import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import React, { useEffect, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "@/constants/theme";
import { useAuth } from "@/contexts/authContext";
import Avatar from "@/components/Avatar";
import * as ImagePicker from "expo-image-picker";
import { ResponseProps, UserDataProps } from "../../../types";
import { uploadFileToCloudinary } from "@/services/imageServices";
import { updateProfile } from "@/socket/socketEvent";
import HeaderScreen from "@/components/HeaderScreen";

const EditProfile = () => {
  const router = useRouter();
  const { user: currentUser, updateToken } = useAuth();
  const [userData, setUserData] = useState<UserDataProps>({
    name: "",
    email: "",
    avatar: null,
  });
  console.log(currentUser);
  const [loading, setLoading] = useState(false);
  const [selectImage, setSelectImage] =
    useState<ImagePicker.ImagePickerAsset | null>(null);
  useEffect(() => {
    setUserData({
      name: currentUser?.name || "",
      email: currentUser?.email || "",
      avatar: currentUser?.avatar,
    });
  }, [currentUser]);
  useEffect(() => {
    updateProfile(processUpdateProfile);
    return () => {
      updateProfile(processUpdateProfile, true);
    };
  });
  const processUpdateProfile = (res: ResponseProps) => {
    if (res.success) {
      updateToken(res.data.token);
      Alert.alert("Thành công", "Cập nhật hồ sơ thành công");
      router.back();
    }
  };
  const onPickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert("Permission", "Please allow access to your photos");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled) {
      setSelectImage(result.assets[0]);
    }
  };

  const handleSave = async () => {
    try {
      setLoading(true);

      const { name, avatar } = userData;

      if (!name.trim()) {
        Alert.alert("Người dùng", "Vui lòng điền đầy đủ họ và tên");
        return;
      }
      let avatarUrl = typeof avatar === "string" ? avatar : "";
      if (selectImage) {
        const res = await uploadFileToCloudinary(
          {
            uri: selectImage.uri,
            name: selectImage.fileName || "avatar.jpg",
            mimeType: selectImage.mimeType,
          },
          "Tami/profiles",
          "image",
        );
        if (!res.success || !res.data) {
          Alert.alert("Lỗi", res.message || "Không thể tải ảnh lên");
          return;
        }
        avatarUrl = res.data;
      }
      const data = {
        name: name.trim(),
        avatar: avatarUrl,
      };
      updateProfile(data);
    } catch (error: any) {
      console.log("Lỗi cập nhật:", error);

      Alert.alert("Lỗi", error?.message || "Không thể cập nhật hồ sơ");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <HeaderScreen title="Chỉnh sửa hồ sơ cá nhân" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.avatarSection}>
            <View>
              <Avatar
                uri={selectImage?.uri || currentUser?.avatar || null}
                size={130}
              />
              <View style={styles.cameraBadge}>
                <TouchableOpacity activeOpacity={0.8} onPress={onPickImage}>
                  <Ionicons name="camera" size={22} color={colors.red} />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <Text style={styles.label}>Họ và tên</Text>
          <TextInput
            style={styles.input}
            value={userData.name}
            onChangeText={(value) => {
              setUserData({ ...userData, name: value });
            }}
            placeholder="Nhập họ và tên"
            placeholderTextColor={colors.MUTED}
          />

          <Text style={styles.label}>Địa chỉ email</Text>
          <TextInput
            style={styles.input}
            value={userData.email}
            editable={false}
            onChangeText={(value) => {
              setUserData({ ...userData, email: value });
            }}
            placeholder="Nhập email"
            placeholderTextColor={colors.MUTED}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Text style={styles.hint}>
            Tên và ảnh đại diện của bạn sẽ hiển thị với những người trong danh
            bạ của bạn
          </Text>

          {loading ? (
            <ActivityIndicator />
          ) : (
            <>
              <TouchableOpacity
                activeOpacity={0.85}
                style={[styles.saveBtn, loading && { opacity: 0.6 }]}
                onPress={handleSave}
                disabled={loading}
              >
                <Text style={styles.saveText}>Lưu thay đổi</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                style={styles.cancelBtn}
                onPress={() => router.back()}
              >
                <Text style={styles.cancelText}>Hủy bỏ</Text>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default EditProfile;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },

  content: {
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 40,
  },
  avatarSection: {
    alignItems: "center",
    gap: 10,
    marginBottom: 50,
  },
  avatarText: {
    color: colors.white,
    fontSize: 32,
  },
  cameraBadge: {
    position: "absolute",
    right: 10,
    bottom: -6,
    width: 30,
    height: 30,
    borderRadius: 11,
    backgroundColor: "#2B1517",
    borderWidth: 1.5,
    borderColor: colors.red,
    alignItems: "center",
    justifyContent: "center",
  },
  changePhoto: {
    color: colors.red,
    fontSize: 12,
    fontWeight: "500",
  },
  label: {
    color: colors.MUTED,
    fontSize: 11,
    marginBottom: 6,
    marginLeft: 2,
  },
  input: {
    backgroundColor: colors.card,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: colors.white,
    fontSize: 13,
    marginBottom: 16,
  },
  bioInput: {
    height: 84,
    marginBottom: 6,
  },
  counter: {
    color: colors.MUTED,
    fontSize: 10,
    textAlign: "right",
    marginBottom: 18,
  },
  hint: {
    color: colors.MUTED,
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 22,
  },
  saveBtn: {
    backgroundColor: colors.red,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },
  saveText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: "700",
  },
  cancelBtn: {
    alignItems: "center",
    paddingVertical: 16,
  },
  cancelText: {
    color: colors.MUTED,
    fontSize: 13,
  },
});
