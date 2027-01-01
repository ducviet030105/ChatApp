import { describe, expect, it, vi } from "vitest";
import {
  CALL_RING_MS,
  callMessageKey,
  getCallSession,
  markCallCompleted,
  markCallConnecting,
  markCallDeclined,
  markCallEnded,
  markCallMissed,
  markCallOngoing,
  markCallRinging,
  onCallSessionChange,
  resolveCallState,
} from "../../../src/lib/callState";

const NOW = new Date("2026-06-01T10:00:00").getTime();
const ago = (ms) => new Date(NOW - ms).toISOString();

describe("resolveCallState", () => {
  it.each([
    ["của mình, vừa gửi", { isMine: true, createdAt: ago(1_000) }, "ongoing"],
    ["người khác, vừa gửi", { isMine: false, createdAt: ago(1_000) }, "ongoing"],
    ["của mình, đúng mốc 1 phút", { isMine: true, createdAt: ago(CALL_RING_MS) }, "ongoing"],
    ["của mình, quá 1 phút", { isMine: true, createdAt: ago(CALL_RING_MS + 1) }, "ended"],
    ["người khác, quá 1 phút", { isMine: false, createdAt: ago(CALL_RING_MS + 1) }, "missed"],
  ])(
    "ResolveCallState_KhongCoPhien_%s_TraTrangThaiDung",
    (_label, input, expected) => {
      expect(resolveCallState({ ...input, now: NOW })).toBe(expected);
    },
  );

  it("ResolveCallState_CoPhienDangGoi_TraOngoingDuTinCu", () => {
    const url = "https://meet.jit.si/TaMi-abc";
    markCallOngoing(url, NOW);
    expect(
      resolveCallState({
        isMine: true,
        createdAt: ago(60 * 60_000),
        url,
        now: NOW,
      }),
    ).toBe("ongoing");
  });

  it("ResolveCallState_CoPhienDaKetThuc_TraEndedDuTinNguoiKhac", () => {
    const messageId = "m-call";
    markCallEnded(messageId, NOW);
    expect(
      resolveCallState({
        isMine: false,
        createdAt: ago(10_000),
        messageId,
        now: NOW,
      }),
    ).toBe("ended");
  });

  it("ResolveCallState_UuTienPhienTheoMessageIdHonUrl", () => {
    const url = "https://meet.jit.si/TaMi-abc";
    markCallOngoing(url, NOW);
    markCallEnded("m-call", NOW);
    expect(
      resolveCallState({
        isMine: false,
        createdAt: ago(10_000),
        url,
        messageId: "m-call",
        now: NOW,
      }),
    ).toBe("ended");
  });

  it("ResolveCallState_ThieuCreatedAt_TraOngoing", () => {
    expect(resolveCallState({ isMine: false, now: NOW })).toBe("ongoing");
  });
});

describe("phiên gọi trong localStorage", () => {
  it("CallMessageKey_CoIdDungId_KhongCoIdDungUrl", () => {
    expect(callMessageKey({ id: "m1" }, "https://meet.jit.si/x")).toBe("m1");
    expect(callMessageKey({}, "https://meet.jit.si/x")).toBe("https://meet.jit.si/x");
  });

  it("MarkCallOngoing_RoiMarkCallEnded_CapNhatTrangThai", () => {
    markCallOngoing("m1", 123);
    expect(getCallSession({ messageId: "m1" })).toEqual({
      status: "ongoing",
      at: 123,
    });

    markCallEnded("m1", 456);
    expect(getCallSession({ messageId: "m1" })).toEqual({
      status: "ended",
      at: 456,
    });
  });

  it("OnCallSessionChange_CoThayDoiPhien_GoiListenerVaHuyDangKy", () => {
    const listener = vi.fn();
    const unsubscribe = onCallSessionChange(listener);

    markCallOngoing("m1", 123);
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    markCallEnded("m1", 456);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("GetCallSession_LocalStorageHong_TraNullKhongNemLoi", () => {
    localStorage.setItem("tami:call-sessions", "{khong-phai-json");
    expect(getCallSession({ messageId: "m1" })).toBeNull();
  });

  it.each([
    ["ringing", markCallRinging],
    ["connecting", markCallConnecting],
    ["completed", markCallCompleted],
    ["missed", markCallMissed],
    ["declined", markCallDeclined],
  ])(
    "MarkCallState_%s_TraDungTrangThaiKhiResolve",
    (status, marker) => {
      const url = `https://jitsi.riot.im/TaMi-${status}`;
      marker(url, NOW);
      expect(getCallSession({ url })?.status).toBe(status);
      expect(
        resolveCallState({
          isMine: true,
          createdAt: ago(60 * 60_000),
          url,
          now: NOW,
        }),
      ).toBe(status);
    },
  );
});
