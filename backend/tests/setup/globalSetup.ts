import { MongoMemoryServer } from "mongodb-memory-server";
import type { TestProject } from "vitest/node";

/**
 * Chạy 1 lần duy nhất trước toàn bộ test:
 * khởi động 1 MongoDB in-memory, chia sẻ URI cho các file test qua inject("mongoUri").
 * Mỗi file test dùng 1 database riêng (xem setup/db.ts) nên không đụng nhau.
 *
 * Nếu máy không tải được mongod (mạng/proxy), cài mongod sẵn rồi set:
 *   MONGOMS_SYSTEM_BINARY=/đường/dẫn/tới/mongod
 */
export default async function setup(project: TestProject) {
  const mongod = await MongoMemoryServer.create();
  project.provide("mongoUri", mongod.getUri());
  return async () => {
    await mongod.stop();
  };
}

declare module "vitest" {
  export interface ProvidedContext {
    mongoUri: string;
  }
}
