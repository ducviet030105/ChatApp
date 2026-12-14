// Chạy trước mỗi file integration test: biến môi trường + kết nối DB test riêng.
import "./env.js";

import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, afterEach, beforeAll, inject } from "vitest";

beforeAll(async () => {
  await mongoose.connect(inject("mongoUri"), {
    dbName: `test_${randomUUID().replace(/-/g, "")}`,
  });
  // đảm bảo index unique (User.email, Friendship) đã được tạo
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
});

afterEach(async () => {
  // xóa sạch dữ liệu giữa các test (giữ nguyên index)
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
