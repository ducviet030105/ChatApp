// hooks/ueSocialAuth.ts
import { useAuth } from "@/contexts/authContext";
import { loginWithGoogle } from "@/services/authServices";
import { connectSocket } from "@/socket/socket";
import { useClerk, useSSO } from "@clerk/expo";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

WebBrowser.maybeCompleteAuthSession();

type Strategy = "oauth_google";

export default function useAuthSocial() {
  const [loadingStrategy, setLoadingStrategy] = useState<Strategy | null>(null);
  const { startSSOFlow } = useSSO();
  const clerk = useClerk();
  const { updateToken } = useAuth();
  const router = useRouter();

  const handleSocialAuth = async (strategy: Strategy) => {
    if (loadingStrategy) return;
    setLoadingStrategy(strategy);
    try {
      if (clerk.session) {
        console.log("[google] clear old clerk session");
        await clerk.signOut();
      }
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy,
        redirectUrl: AuthSession.makeRedirectUri(),
      });
      if (!createdSessionId || !setActive) return;

      await setActive({ session: createdSessionId });

      const clerkToken = await clerk.session?.getToken();
      if (!clerkToken) throw new Error("Không lấy được token Clerk");
      const { token } = await loginWithGoogle(clerkToken);

      await updateToken(token);
      await connectSocket();
      router.replace("/(tabs)");
    } catch (error: any) {
      Alert.alert(
        "Đăng nhập thất bại",
        error?.message ?? "Không thể đăng nhập bằng Google",
      );
    } finally {
      setLoadingStrategy(null);
    }
  };

  return { handleSocialAuth, loadingStrategy };
}
