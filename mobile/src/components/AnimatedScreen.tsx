import { StyleSheet, Text, View } from "react-native";
import React from "react";
import { BlurView } from "expo-blur";

const AnimatedScreen = () => {
  return (
    <View style={styles.animated} pointerEvents="none">
      <View style={[styles.blob, styles.blobTopLeft]} />
      <View style={[styles.blob, styles.blobBottomLeft]} />
      <View style={[styles.blob, styles.blobRight]} />
      <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFill} />
    </View>
  );
};

export default AnimatedScreen;

const styles = StyleSheet.create({
  animated: {
    ...StyleSheet.absoluteFill,
    overflow: "hidden",
  },
  blob: {
    position: "absolute",
    borderRadius: 999,
    backgroundColor: "#7A1F2B",
    opacity: 0.55,
  },
  blobTopLeft: {
    width: 260,
    height: 260,
    top: 80,
    left: -120,
  },
  blobBottomLeft: {
    width: 320,
    height: 320,
    bottom: -60,
    left: -100,
  },
  blobRight: {
    width: 240,
    height: 240,
    top: "45%",
    right: -120,
    opacity: 0.4,
  },
});
