import { StyleSheet, Text, TextStyle, View } from "react-native";
import React from "react";
import { colors } from "@/constants/theme";
import { TypoProps } from "../../types";
import { verticalScale } from "@/utils/styles";

const Typo = ({
  size = 16,
  color = colors.text,
  fontWeight = "400",
  children,
  style,
  textProps = {},
}: TypoProps) => {
  const textStyles: TextStyle = {
    fontSize: verticalScale(size),
    color,
    fontWeight,
  }
  return (
    <Text style={[textStyles, style]} {...textProps}>
      {children}
    </Text>
  );
};

export default Typo;

const styles = StyleSheet.create({});
