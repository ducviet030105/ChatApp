// Dùng chung cho mọi test mobile
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

import AsyncStorage from "@react-native-async-storage/async-storage";

// Mỗi test độc lập: dọn kho lưu trữ giả và timer giả
afterEach(async () => {
  await AsyncStorage.clear();
  jest.useRealTimers();
});

// Ẩn console.log của source khi chạy test (đặt DEBUG_LOGS=1 để xem).
// Đặt trong beforeEach vì `restoreMocks` gỡ spy sau mỗi test.
beforeEach(() => {
  if (!process.env.DEBUG_LOGS) jest.spyOn(console, "log").mockImplementation(() => {});
});
