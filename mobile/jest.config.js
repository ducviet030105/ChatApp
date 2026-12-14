/**
 * Test mobile (Expo / React Native) bằng jest-expo.
 * - Không cần thiết bị/giả lập, không mạng thật, không backend thật.
 * - Mọi phụ thuộc native/ngoài (AsyncStorage, expo-router, Clerk, axios, socket.io) được Mock.
 */
module.exports = {
  preset: "jest-expo",
  setupFilesAfterEnv: ["<rootDir>/tests/setup/setup.ts"],
  testMatch: ["<rootDir>/tests/**/*.test.{ts,tsx}"],
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
  collectCoverageFrom: [
    "src/**/*.{ts,tsx}",
    "!src/constants/**",
    "!src/app/_layout.tsx",
    "!src/app/**/_layout.tsx",
  ],
  // Lần chạy đầu (cache lạnh, đặc biệt trên Windows) render component RN rất chậm: 5s mặc định không đủ
  testTimeout: 30000,
  clearMocks: true,
  restoreMocks: true,
};
