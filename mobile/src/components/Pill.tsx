import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import React from "react";
import { PillProps } from "../../types";
import { colors, radius } from "@/constants/theme";
import Typo from "./Typo";

const Pill = ({
  label,
  onPress,
  disabled,
  icon,
  variant = "solid",
}: PillProps) => {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      style={[
        styles.pill,
        variant === "ghost" && { backgroundColor: colors.neutral200 },
        disabled && { backgroundColor: colors.neutral200 },
      ]}
    >
      {icon}
      <Typo
        size={13}
        fontWeight={"600"}
        color={
          variant === "ghost" || disabled ? colors.neutral600 : colors.white
        }
      >
        {label}
      </Typo>
    </TouchableOpacity>
  );
};

export default Pill;

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
});
