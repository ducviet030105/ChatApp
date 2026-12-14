// Mock dùng chung cho các test component (import file này TRƯỚC khi import component)
import React from "react";

export const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };

jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

jest.mock("react-native-safe-area-context", () => {
  const { View } = require("react-native");
  return { SafeAreaView: View, SafeAreaProvider: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

// Icon phosphor là SVG: thay bằng phần tử đơn giản để test không phụ thuộc react-native-svg
jest.mock("phosphor-react-native", () => new Proxy({}, { get: () => () => null }));

// expo-image: hiển thị thành View có testID để kiểm tra prop `source`
jest.mock("expo-image", () => {
  const { View } = require("react-native");
  const R = require("react");
  return { Image: (props: any) => R.createElement(View, { testID: "expo-image", ...props }) };
});
