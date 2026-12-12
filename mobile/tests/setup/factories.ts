// Dữ liệu mẫu dùng chung (mỗi test tự gọi trong bước Arrange)

const b64url = (obj: object) =>
  Buffer.from(JSON.stringify(obj)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** JWT giả (không ký thật) giống token backend trả về. */
export const makeJwt = (payload: object) => `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url(payload)}.signature`;

export const nowSec = () => Math.floor(Date.now() / 1000);

export const makeUserToken = (user: Record<string, unknown> = {}, expOffsetSec = 3600) =>
  makeJwt({
    user: { id: "u1", name: "Vux", email: "vux@test.com", avatar: "http://img/a.png", ...user },
    iat: nowSec(),
    exp: nowSec() + expOffsetSec,
  });
