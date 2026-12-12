import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

/**
 * Test web (React):
 *  - Môi trường jsdom (giả lập trình duyệt), KHÔNG mạng thật, KHÔNG backend thật.
 *  - Mọi phụ thuộc ngoài (axios, socket.io-client, Clerk, fetch/Cloudinary) đều được Mock.
 *  - Biến môi trường được cố định để test không phụ thuộc file .env thật.
 */
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.{js,jsx}"],
    setupFiles: ["tests/setup/setup.js"],
    css: false,
    env: {
      VITE_API_URL: "http://api.test",
      VITE_AUTH_API_URL: "http://auth.test",
      VITE_SOCKET_URL: "http://socket.test",
      VITE_CLOUDINARY_CLOUD_NAME: "demo",
      VITE_CLOUDINARY_UPLOAD_PRESET: "preset",
      VITE_CLERK_PUBLISHABLE_KEY: "pk_test_dummy",
    },
    coverage: {
      provider: "v8",
      include: ["src/**/*.{js,jsx}"],
      exclude: ["src/main.jsx"],
      reporter: ["text", "html"],
    },
  },
});
