import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import React, { useState } from "react";
import { colors } from "@/constants/theme";
import { SafeAreaView } from "react-native-safe-area-context";
import { scale, verticalScale } from "@/utils/styles";
import BackButton from "@/components/BackButton";
import Typo from "@/components/Typo";
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/authContext";

const RegisterScreen = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { signUp } = useAuth();

const onRegister = async () => {
  console.log("ON REGISTER CALLED");

  console.log("Name:", name);
  console.log("Email:", email);
  console.log("Password:", password ? "Đã nhập" : "Chưa nhập");

  if (!name.trim() || !email.trim() || !password) {
    console.log("VALIDATION FAILED");
    Alert.alert("Thiếu thông tin", "Vui lòng nhập đầy đủ thông tin");
    return;
  }

  try {
    setLoading(true);

    console.log("BEFORE SIGNUP");

    await signUp(email.trim(), password, name.trim(), "");

    console.log("AFTER SIGNUP");
  } catch (error: any) {
    console.log("SIGNUP ERROR:", error);
    Alert.alert("Đăng ký thất bại", error?.message ?? "Đã có lỗi xảy ra");
  } finally {
    setLoading(false);
  }
};
  return (
    <View style={styles.container}>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={styles.content}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <BackButton style={{ marginBottom: verticalScale(16) }} />
          <Typo size={28} color={colors.white} style={styles.title}>
            Tạo tài khoản
          </Typo>
          <Typo size={14} color="rgba(255,255,255,0.6)">
            Tham gia TaMi để kết nối & trò chuyện
          </Typo>

          <View style={styles.form}>
            <TextInput
              style={styles.input}
              placeholder="Tên hiển thị"
              placeholderTextColor="rgba(255,255,255,0.4)"
              value={name}
              onChangeText={setName}
            />
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="rgba(255,255,255,0.4)"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
            <TextInput
              style={styles.input}
              placeholder="Mật khẩu"
              placeholderTextColor="rgba(255,255,255,0.4)"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            <TouchableOpacity
              style={styles.primaryButton}
              activeOpacity={0.8}
              onPress={() => {
                console.log("BUTTON PRESSED");
                onRegister();
                  console.log("AFTER CALL ON REGISTER");
              }}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Typo size={15} color={colors.white} style={styles.buttonText}>
                  Đăng ký
                </Typo>
              )}
            </TouchableOpacity>
          </View>
          <View style={styles.footer}>
            <Typo size={13} color="rgba(255,255,255,0.6)">
              Đã có tài khoản?{" "}
            </Typo>
            <TouchableOpacity onPress={() => router.replace("/(auth)/login")}>
              <Typo
                size={13}
                color={colors.primaryDark}
                style={styles.buttonText}
              >
                Đăng nhập
              </Typo>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
};

export default RegisterScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg2,
  },
  content: {
    flex: 1,
    paddingHorizontal: scale(24),
    paddingTop: verticalScale(12),
  },
  title: {
    fontFamily: "Poppins_600SemiBold",
    marginBottom: 6,
  },
  form: {
    marginTop: verticalScale(32),
    gap: 14,
  },
  input: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: verticalScale(14),
    color: "#fff",
    fontSize: 15,
  },
  primaryButton: {
    backgroundColor: colors.primaryDark,
    borderRadius: 12,
    paddingVertical: verticalScale(14),
    alignItems: "center",
    marginTop: 6,
  },
  buttonText: { fontFamily: "Poppins_600SemiBold" },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: verticalScale(24),
  },
});
