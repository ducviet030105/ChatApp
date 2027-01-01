import { describe, expect, it } from "vitest";
import {
  JITSI_DOMAIN,
  buildJitsiUrl,
  getJitsiDomainForUrl,
  getRoomNameFromUrl,
  resolveJitsiUrl,
} from "../../../src/lib/jitsi";

describe("jitsi helper", () => {
  it("MacDinh_DungMayChuJitsiRiotIm", () => {
    expect(JITSI_DOMAIN).toBe("jitsi.riot.im");
  });

  it("LinkCuMeetJitSi_TuChuyenDomainVaGiuTenPhong", () => {
    expect(
      getJitsiDomainForUrl("https://meet.jit.si/TaMi-room#config.x=1"),
    ).toBe("jitsi.riot.im");
    expect(
      resolveJitsiUrl("https://meet.jit.si/TaMi-room#config.x=1"),
    ).toBe("https://jitsi.riot.im/TaMi-room#config.x=1");
  });

  it("LinkMayChuKhac_GiuNguyenDomain", () => {
    const url = "https://meet.example.org/Phong-ABC";
    expect(getJitsiDomainForUrl(url)).toBe("meet.example.org");
    expect(resolveJitsiUrl(url)).toBe(url);
    expect(getRoomNameFromUrl(url)).toBe("Phong-ABC");
  });

  it("BuildJitsiUrl_TaoPhongMoiTheoLoaiCuocGoi", () => {
    const videoUrl = buildJitsiUrl({
      video: true,
      conversationId: "665f1a2b3c4d5e6f7a8b9c0d",
      now: 1_700_000_000_000,
      random: () => 0.123456789,
    });
    expect(videoUrl).toMatch(
      /^https:\/\/jitsi\.riot\.im\/TaMi-7a8b9c0d-video-[a-z0-9]+-[a-z0-9]+$/,
    );
    expect(videoUrl).not.toContain("#");

    const voiceUrl = buildJitsiUrl({
      video: false,
      conversationId: "665f1a2b3c4d5e6f7a8b9c0d",
      now: 1_700_000_000_000,
      random: () => 0.123456789,
    });
    expect(voiceUrl).toContain("-voice-");
    expect(voiceUrl.endsWith("#config.startWithVideoMuted=true")).toBe(true);
  });
});
