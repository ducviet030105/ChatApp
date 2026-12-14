import { defineConfig } from "vitest/config";

/**
 * 2 project tách biệt, đúng Testing Pyramid trong tài liệu:
 *  - unit        : cô lập hoàn toàn, KHÔNG DB, KHÔNG mạng, phụ thuộc được Mock (vi.mock) → chạy mili-giây
 *  - integration : pipeline thật (Express/Socket.IO + Mongo in-memory)
 */
export default defineConfig({
  test: {
    environment: "node",
    pool: "forks",
    silent: !process.env.DEBUG_LOGS, // ẩn console.log của server khi chạy test
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/index.ts", "src/config/db.ts", "src/utils/types.ts"],
      reporter: ["text", "html"],
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/unit/**/*.test.ts"],
          setupFiles: ["tests/setup/env.ts"],
          testTimeout: 5_000,
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          globalSetup: ["tests/setup/globalSetup.ts"],
          setupFiles: ["tests/setup/db.ts"],
          testTimeout: 15_000,
          hookTimeout: 60_000, // lần đầu khởi động mongod có thể chậm
        },
      },
    ],
  },
});
