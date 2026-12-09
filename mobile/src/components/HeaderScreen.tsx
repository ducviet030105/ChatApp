import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import React from "react";
import { useRouter } from "expo-router";

import Typo from "./Typo";
import { colors } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
type Props = {
  title: string;
  subtitle?: string;
};
const HeaderScreen = ({ title, subtitle }: Props) => {
  const router = useRouter();
  return (
    <View style={styles.row}>
      <TouchableOpacity onPress={() => router.back()} hitSlop={12}>
        <Ionicons name="arrow-back" size={20} color={colors.red} />
      </TouchableOpacity>
      <View>
        <Typo size={17} color={colors.white}>
          {title}
        </Typo>
        {!!subtitle && (
          <Typo size={12} color="rgba(255,255,255,0.5)">
            {subtitle}
          </Typo>
        )}
      </View>
    </View>
  );
};

export default HeaderScreen;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
});
