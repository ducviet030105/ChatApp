import { useAuth } from "@/contexts/authContext";
import { Redirect, Stack } from "expo-router";
import { StyleSheet } from "react-native";

const AuthLayout = () => {
  const { token } = useAuth();
  if (token) return <Redirect href={"/(tabs)"} />;
  return <Stack screenOptions={{ headerShown: false }} />;
};

export default AuthLayout;

const styles = StyleSheet.create({});
