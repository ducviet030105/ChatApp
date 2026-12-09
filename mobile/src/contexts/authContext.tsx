import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

import { AuthContextProps, DecodedTokenProps, UserProps } from "../../types";

import { useRouter } from "expo-router";
import { useClerk } from "@clerk/expo";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { jwtDecode } from "jwt-decode";

import { connectSocket, disconnectSocket } from "../socket/socket";

import { login, register } from "../services/authServices";

export const AuthContext = createContext<AuthContextProps>({
  token: null,
  user: null,
  signIn: async () => {},
  signOut: async () => {},
  signUp: async () => {},
  updateToken: async () => {},
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProps | null>(null);

  const router = useRouter();

  const { signOut: clerkSignOut } = useClerk();

  useEffect(() => {
    loadToken();
  }, []);

  const loadToken = async () => {
    try {
      const storedToken = await AsyncStorage.getItem("token");

      if (!storedToken) {
        setToken(null);
        setUser(null);
        router.replace("/(auth)");
        return;
      }

      const decoded = jwtDecode<DecodedTokenProps>(storedToken);

      if (decoded.exp && decoded.exp < Date.now() / 1000) {
        await AsyncStorage.removeItem("token");

        setToken(null);
        setUser(null);

        disconnectSocket();

        router.replace("/(auth)");
        return;
      }

      setToken(storedToken);
      setUser(decoded.user);

      await connectSocket();

      router.replace("/(tabs)");
    } catch (error) {
      console.log("Load token error:", error);

      await AsyncStorage.removeItem("token");

      disconnectSocket();

      setToken(null);
      setUser(null);

      router.replace("/(auth)");
    }
  };

  const updateToken = async (newToken: string) => {
    if (!newToken) return;
    const decoded = jwtDecode<DecodedTokenProps>(newToken);
    if (decoded.exp && decoded.exp < Date.now() / 1000) {
      throw new Error("JWT đã hết hạn");
    }
    await AsyncStorage.setItem("token", newToken);

    setToken(newToken);
    setUser(decoded.user);
  };

  const signIn = async (email: string, password: string) => {
    const response = await login(email, password);
    if (!response?.token) {
      throw new Error("Máy chủ không trả về token");
    }
    await updateToken(response.token);
    await connectSocket();
    router.replace("/(tabs)");
  };

  const signUp = async (
    email: string,
    password: string,
    name: string,
    avatar?: string,
  ) => {
    const response = await register(email, password, name, avatar);

    if (response?.token) {
      await updateToken(response.token);

      await connectSocket();

      router.replace("/(tabs)");
    }
  };

  const signOut = async () => {
    try {
      await clerkSignOut();
    } catch (error) {
      console.log("Clerk sign out error:", error);
    } finally {
      setToken(null);
      setUser(null);

      await AsyncStorage.removeItem("token");

      disconnectSocket();

      router.replace("/(auth)");
    }
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        signIn,
        signOut,
        signUp,
        updateToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

export default AuthProvider;
