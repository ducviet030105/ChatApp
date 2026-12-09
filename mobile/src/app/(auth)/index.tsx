import AnimatedScreen from "@/components/AnimatedScreen";
import Typo from "@/components/Typo";
import { colors } from "@/constants/theme";
import useAuthSocial from "@/hooks/ueSocialAuth";
import { scale, verticalScale } from "@/utils/styles";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const AuthScreen = () => {
  const router = useRouter();
  const { handleSocialAuth, loadingStrategy } = useAuthSocial();
  const isGoogleLoading = loadingStrategy === "oauth_google";
  return (
    <View style={styles.container}>
      <AnimatedScreen />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.content}>
          <View style={styles.center}>
            <Image
              source={require("../../../assets/images/LogoTaMi.png")}
              style={styles.image}
            />
            <Typo size={30} color={colors.white} style={styles.title}>
              Kết nối & trò chuyện
            </Typo>
          </View>

          <View style={styles.bottom}>
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.button, styles.googleButton]}
                activeOpacity={0.8}
                disabled={!!loadingStrategy}
                onPress={() => handleSocialAuth("oauth_google")}
              >
                {isGoogleLoading ? (
                  <ActivityIndicator color={colors.bg2} />
                ) : (
                  <>
                    <Image
                      source={require("../../../assets/images/google.png")}
                      style={styles.googleIcon}
                    />
                    <Typo size={14} color="#1F1F1F" style={styles.buttonText}>
                      Google
                    </Typo>
                  </>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, styles.loginButton]}
                activeOpacity={0.8}
                onPress={() => router.push("/(auth)/login")}
              >
                <Typo size={14} color={colors.white} style={styles.buttonText}>
                  Đăng nhập
                </Typo>
              </TouchableOpacity>
            </View>
            <Typo size={11} color="rgba(255,255,255,0.6)" style={styles.terms}>
              Bằng việc tiếp tục, bạn đồng ý với Điều khoản dịch vụ và Chính
              sách quyền riêng tư của chúng tôi.
            </Typo>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
};

export default AuthScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#12121C",
  },
  content: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: scale(24),
    paddingBottom: verticalScale(24),
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  image: {
    width: "100%",
    height: verticalScale(250),
    resizeMode: "contain",
  },
  title: {
    marginTop: verticalScale(60),
    fontFamily: "Poppins_600SemiBold",
    letterSpacing: 0.3,
    textAlign: "center",
  },
  bottom: {
    gap: verticalScale(16),
  },
  buttonRow: {
    flexDirection: "row",
    gap: 16,
  },
  button: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: verticalScale(14),
    borderRadius: 12,
  },
  googleButton: {
    backgroundColor: "#FBF3F0",
  },
  loginButton: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  googleIcon: {
    width: 18,
    height: 18,
  },
  buttonText: {
    fontFamily: "Poppins_600SemiBold",
  },
  terms: {
    textAlign: "center",
    lineHeight: 16,
  },
});
