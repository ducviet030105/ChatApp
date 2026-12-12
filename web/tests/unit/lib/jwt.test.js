import { describe, expect, it } from "vitest";
import { decodeJwt } from "../../../src/lib/jwt";
import { makeJwt } from "../../setup/factories";

describe("decodeJwt", () => {
  it("DecodeJwt_TokenHopLe_TraVePayload", () => {
    // Arrange
    const token = makeJwt({ user: { id: "1", name: "Vux" }, exp: 123 });

    // Act
    const payload = decodeJwt(token);

    // Assert
    expect(payload).toEqual({ user: { id: "1", name: "Vux" }, exp: 123 });
  });

  it("DecodeJwt_PayloadCoTiengVietCoDau_GiaiMaDungUTF8", () => {
    const token = makeJwt({ user: { name: "Nguyễn Văn Ạ" } });
    expect(decodeJwt(token).user.name).toBe("Nguyễn Văn Ạ");
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["chuỗi rỗng", ""],
    ["không phải chuỗi", 123],
    ["thiếu dấu chấm", "abcdef"],
  ])("DecodeJwt_DauVao%s_TraVeNull", (_label, input) => {
    expect(decodeJwt(input)).toBeNull();
  });

  it("DecodeJwt_PayloadKhongPhaiBase64_TraVeNullKhongNemLoi", () => {
    expect(decodeJwt("a.@@@.c")).toBeNull();
  });

  it("DecodeJwt_PayloadKhongPhaiJson_TraVeNull", () => {
    const notJson = btoa("hello").replace(/=+$/, "");
    expect(decodeJwt(`a.${notJson}.c`)).toBeNull();
  });
});
