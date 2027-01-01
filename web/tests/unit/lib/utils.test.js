import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SYSTEM_PREFIX,
  fileNameFromUrl,
  formatClock,
  formatConversationTime,
  formatDayLabel,
  formatTime,
  getInitials,
  idOf,
  isImageUrl,
  isSameDay,
  parseCallMessage,
  systemText,
} from "../../../src/lib/utils";

// Đồng hồ giả: thứ Sáu 11/12/2026 15:30 (giờ local) ⇒ test không phụ thuộc thời điểm chạy (flaky test)
const NOW = new Date(2026, 11, 11, 15, 30, 0);
const ago = (ms) => new Date(NOW.getTime() - ms);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

describe("idOf", () => {
  it.each([
    ["chuỗi", "abc", "abc"],
    ["object có _id", { _id: "1" }, "1"],
    ["object có id", { id: "2" }, "2"],
    ["_id ưu tiên hơn id", { _id: "1", id: "2" }, "1"],
    ["số", 5, "5"],
  ])("IdOf_%s_TraVeChuoiId", (_label, input, expected) => {
    expect(idOf(input)).toBe(expected);
  });

  it.each([[null], [undefined], [""]])("IdOf_%s_TraVeChuoiRong", (input) => {
    expect(idOf(input)).toBe("");
  });
});

describe("getInitials", () => {
  it.each([
    ["Nguyen Van A", "NA"],
    ["  tran   thi b  ", "TB"],
    ["vux", "V"],
  ])("GetInitials_%s_Tra%s", (name, expected) => {
    expect(getInitials(name)).toBe(expected);
  });

  it.each([[""], ["   "], [null], [undefined]])("GetInitials_TenRong(%s)_TraDauHoi", (name) => {
    expect(getInitials(name)).toBe("?");
  });
});

describe("isImageUrl", () => {
  it.each(["a.jpg", "a.JPEG", "http://x/a.png", "a.webp?x=1", "a.svg", "a.heic", "a.avif"])(
    "IsImageUrl_%s_TraTrue",
    (url) => expect(isImageUrl(url)).toBe(true),
  );

  it.each(["doc.pdf", "a.png.exe", "http://x/png", "", null, undefined])(
    "IsImageUrl_%s_TraFalse",
    (url) => expect(isImageUrl(url)).toBe(false),
  );
});

describe("fileNameFromUrl", () => {
  it("FileNameFromUrl_UrlCoQuery_LayTenFileBoQuery", () => {
    expect(fileNameFromUrl("http://cdn/x/report.pdf?v=2")).toBe("report.pdf");
  });

  it("FileNameFromUrl_TenCoMaHoaUrl_GiaiMa", () => {
    expect(fileNameFromUrl("http://cdn/b%C3%A1o%20c%C3%A1o.pdf")).toBe("báo cáo.pdf");
  });

  it.each([[""], [null], [undefined], ["http://cdn/folder/"]])(
    "FileNameFromUrl_KhongCoTen(%s)_TraNhanMacDinh",
    (url) => expect(fileNameFromUrl(url)).toBe("Tệp đính kèm"),
  );

  it("FileNameFromUrl_MaHoaLoi_TraNhanMacDinhKhongNemLoi", () => {
    expect(fileNameFromUrl("http://cdn/%E0%A4%A")).toBe("Tệp đính kèm");
  });
});

describe("systemText", () => {
  it("SystemText_CoPrefixSystem_TraNoiDungDaCatPrefixVaTrim", () => {
    expect(systemText(`${SYSTEM_PREFIX}  An đã rời nhóm `)).toBe("An đã rời nhóm");
  });

  it.each([["tin thường"], [""], [null], [undefined]])(
    "SystemText_KhongPhaiTinHeThong(%s)_TraChuoiRong",
    (content) => expect(systemText(content)).toBe(""),
  );
});

describe("parseCallMessage", () => {
  it("ParseCallMessage_TinGoiVideo_TraDungLoaiVaUrl", () => {
    expect(
      parseCallMessage("📹 Tham gia cuộc gọi: https://meet.jit.si/TaMi-abc"),
    ).toEqual({ video: true, url: "https://meet.jit.si/TaMi-abc" });
  });

  it("ParseCallMessage_TinGoiThoaiCoHash_TraDungLoaiVaUrl", () => {
    expect(
      parseCallMessage(
        "  📞 Tham gia cuộc gọi: https://meet.jit.si/TaMi-abc#config.startWithVideoMuted=true  ",
      ),
    ).toEqual({
      video: false,
      url: "https://meet.jit.si/TaMi-abc#config.startWithVideoMuted=true",
    });
  });

  it.each([
    ["văn bản thường", "xin chào"],
    ["thiếu emoji", "Tham gia cuộc gọi: https://meet.jit.si/x"],
    ["thiếu url", "📹 Tham gia cuộc gọi:"],
    ["url không phải http", "📹 Tham gia cuộc gọi: meet.jit.si/x"],
    ["rỗng", ""],
    ["null", null],
  ])("ParseCallMessage_KhongPhaiTinGoi(%s)_TraNull", (_label, input) => {
    expect(parseCallMessage(input)).toBeNull();
  });
});

describe("isSameDay", () => {
  it("IsSameDay_HaiGioKhacNhauCungNgay_TraTrue", () => {
    expect(isSameDay(new Date(2026, 0, 1, 1), new Date(2026, 0, 1, 23))).toBe(true);
  });

  it("IsSameDay_HaiNgayKhacNhau_TraFalse", () => {
    expect(isSameDay(new Date(2026, 0, 1), new Date(2026, 0, 2))).toBe(false);
  });

  it.each([[null, new Date()], [new Date(), undefined]])("IsSameDay_ThieuThamSo_TraFalse", (a, b) => {
    expect(isSameDay(a, b)).toBe(false);
  });
});

describe("formatClock", () => {
  it("FormatClock_NgayHopLe_TraGioPhutDangHHmm", () => {
    expect(formatClock(new Date(2026, 5, 1, 9, 5))).toMatch(/^0?9:05$|^09:05$/);
  });

  it.each([[null], [undefined], [""]])("FormatClock_%s_TraChuoiRong", (v) => {
    expect(formatClock(v)).toBe("");
  });
});

describe("formatTime", () => {
  it("FormatTime_DuoiMotPhut_TraNow", () => expect(formatTime(ago(30_000))).toBe("now"));
  it("FormatTime_NamPhutTruoc_Tra5m", () => expect(formatTime(ago(5 * MIN))).toBe("5m"));
  it("FormatTime_BaGioTruoc_TraGioPhut", () => expect(formatTime(ago(3 * HOUR))).toMatch(/\d{1,2}:\d{2}/));
  it("FormatTime_ChinChuTruoc_TraThuTrongTuan", () => expect(formatTime(ago(3 * DAY))).toMatch(/\S+/));
  it("FormatTime_HaiTuanTruoc_TraNgayThang", () => expect(formatTime(ago(14 * DAY))).toMatch(/\d/));
  it("FormatTime_KhongCoNgay_TraChuoiRong", () => expect(formatTime(null)).toBe(""));
});

describe("formatDayLabel", () => {
  it("FormatDayLabel_HomNay_TraHomNay", () => expect(formatDayLabel(ago(HOUR))).toBe("Hôm nay"));
  it("FormatDayLabel_HomQua_TraHomQua", () => expect(formatDayLabel(ago(DAY))).toBe("Hôm qua"));
  it("FormatDayLabel_NgayCu_TraDDMMYYYY", () => {
    expect(formatDayLabel(new Date(2026, 0, 5))).toMatch(/^05[/\-.]01[/\-.]2026$/);
  });
  it("FormatDayLabel_KhongCoNgay_TraChuoiRong", () => expect(formatDayLabel(undefined)).toBe(""));
});

describe("formatConversationTime", () => {
  it("FormatConversationTime_DuoiMotPhut_TraNow", () => {
    expect(formatConversationTime(ago(10_000))).toBe("now");
  });
  it("FormatConversationTime_CungNgay_TraGioPhut", () => {
    expect(formatConversationTime(ago(2 * HOUR))).toMatch(/\d{1,2}:\d{2}/);
  });
  it("FormatConversationTime_HomQua_TraHomQua", () => {
    expect(formatConversationTime(ago(DAY))).toBe("Hôm qua");
  });
  it("FormatConversationTime_NgayCu_TraDDMM", () => {
    // dấu ngăn cách phụ thuộc bản ICU của Node/trình duyệt (05/01 hoặc 05-01)
    expect(formatConversationTime(new Date(2026, 0, 5))).toMatch(/^05[/\-.]01$/);
  });
  it("FormatConversationTime_KhongCoNgay_TraChuoiRong", () => {
    expect(formatConversationTime(null)).toBe("");
  });
});
