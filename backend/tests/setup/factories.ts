import bcrypt from "bcryptjs";
import type { Types } from "mongoose";
import Conversation from "../../src/modals/Conversation.js";
import Friendship from "../../src/modals/Friendship.js";
import Message from "../../src/modals/Message.js";
import User from "../../src/modals/User.js";
import { generateToken } from "../../src/utils/token.js";

export interface TestUser {
  doc: any;
  id: string;
  name: string;
  email: string;
  token: string;
}

let counter = 0;

/** Tạo user trong DB + JWT hợp lệ (giống token mà server cấp khi login). */
export async function createUser(
  over: { name?: string; email?: string; password?: string; avatar?: string; clerkId?: string } = {},
): Promise<TestUser> {
  counter++;
  const doc = await User.create({
    name: over.name ?? `User ${counter}`,
    email: over.email ?? `user${counter}@test.com`,
    avatar: over.avatar ?? "",
    clerkId: over.clerkId,
    password: over.password ? await bcrypt.hash(over.password, 4) : undefined,
  });
  return {
    doc,
    id: doc._id.toString(),
    name: doc.name as string,
    email: doc.email,
    token: generateToken(doc),
  };
}

const ids = (list: TestUser[]) => list.map((u) => u.id);

/** Nhóm: leader = createdBy; admins/members là các user còn lại. */
export async function createGroup(opts: {
  leader: TestUser;
  admins?: TestUser[];
  members?: TestUser[];
  name?: string;
}) {
  const { leader, admins = [], members = [], name = "Group test" } = opts;
  return Conversation.create({
    type: "group",
    name,
    participants: [leader.id, ...ids(admins), ...ids(members)],
    createdBy: leader.id,
    admins: ids(admins),
  });
}

export async function createDirect(a: TestUser, b: TestUser) {
  return Conversation.create({
    type: "direct",
    participants: [a.id, b.id],
    createdBy: a.id,
  });
}

/** Hai người là bạn bè (Friendship accepted). */
export async function makeFriends(a: TestUser, b: TestUser) {
  return Friendship.create({ requester: a.id, recipient: b.id, status: "accepted" });
}

/** Lời mời kết bạn đang chờ: from → to. */
export async function createPendingRequest(from: TestUser, to: TestUser) {
  return Friendship.create({ requester: from.id, recipient: to.id, status: "pending" });
}

export async function createMessage(
  conversationId: string | Types.ObjectId,
  sender: TestUser,
  content: string,
  extra: { attachment?: string; createdAt?: Date } = {},
) {
  return Message.create({
    conversationId,
    senderId: sender.id,
    content,
    ...extra,
  });
}

/** Đặt updatedAt thủ công (pre-save hook luôn ghi đè updatedAt khi save). */
export async function setUpdatedAt(conversationId: string | Types.ObjectId, date: Date) {
  await Conversation.updateOne({ _id: conversationId }, { updatedAt: date });
}
