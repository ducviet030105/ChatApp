// Dữ liệu mẫu dùng chung (mỗi test tự gọi trong bước Arrange)

/** Tạo JWT giả (không ký thật) giống token backend trả về. */
export function makeJwt(payload) {
  const b64 = (obj) =>
    btoa(unescape(encodeURIComponent(JSON.stringify(obj))))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64(payload)}.signature`;
}

export const nowSec = () => Math.floor(Date.now() / 1000);

export function makeUserToken(user = {}, expOffsetSec = 3600) {
  return makeJwt({
    user: { id: "u1", name: "Vux", email: "vux@test.com", avatar: "http://img/a.png", ...user },
    iat: nowSec(),
    exp: nowSec() + expOffsetSec,
  });
}
