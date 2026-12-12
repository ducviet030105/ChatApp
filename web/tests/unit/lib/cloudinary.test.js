import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_FILE_SIZE, uploadToCloudinary } from "../../../src/lib/cloudinary";

const mockFetch = (body, ok = true) => {
  const fn = vi.fn().mockResolvedValue({ ok, json: () => Promise.resolve(body) });
  vi.stubGlobal("fetch", fn);
  return fn;
};

beforeEach(() => vi.unstubAllGlobals());

describe("uploadToCloudinary", () => {
  it("Upload_KhongCoFile_TraChuoiRongVaKhongGoiMang", async () => {
    const fetchMock = mockFetch({});
    expect(await uploadToCloudinary(null)).toBe("");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Upload_DauVaoDaLaUrl_TraLaiNguyenVaKhongGoiMang", async () => {
    const fetchMock = mockFetch({});
    expect(await uploadToCloudinary("http://img/a.png")).toBe("http://img/a.png");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Upload_FileHopLe_PostDungUrlCloudNameVaResourceType", async () => {
    // Arrange
    const fetchMock = mockFetch({ secure_url: "https://cdn/x.png" });
    const file = new File(["x"], "x.png", { type: "image/png" });

    // Act
    const url = await uploadToCloudinary(file, "Tami/profiles", "image");

    // Assert
    expect(url).toBe("https://cdn/x.png");
    const [endpoint, init] = fetchMock.mock.calls[0];
    expect(endpoint).toBe("https://api.cloudinary.com/v1_1/demo/image/upload");
    expect(init.method).toBe("POST");
  });

  it("Upload_FileHopLe_FormDataChuaFilePresetVaFolder", async () => {
    const fetchMock = mockFetch({ secure_url: "https://cdn/x.png" });
    const file = new File(["x"], "x.png", { type: "image/png" });

    await uploadToCloudinary(file, "Tami/profiles");

    const form = fetchMock.mock.calls[0][1].body;
    expect(form.get("file")).toBeInstanceOf(File);
    expect(form.get("upload_preset")).toBe("preset");
    expect(form.get("folder")).toBe("Tami/profiles");
  });

  it("Upload_FileRaw_DungResourceTypeRawTrongUrl", async () => {
    const fetchMock = mockFetch({ secure_url: "https://cdn/doc.pdf" });
    await uploadToCloudinary(new File(["x"], "doc.pdf"), "Tami/files", "raw");
    expect(fetchMock.mock.calls[0][0]).toContain("/raw/upload");
  });

  it("Upload_CloudinaryBaoLoi_NemLoiVoiMessageCuaCloudinary", async () => {
    mockFetch({ error: { message: "Invalid preset" } }, false);
    await expect(uploadToCloudinary(new File(["x"], "x.png"))).rejects.toThrow("Invalid preset");
  });

  it("Upload_ResponseKhongCoSecureUrl_NemLoiMacDinh", async () => {
    mockFetch({});
    await expect(uploadToCloudinary(new File(["x"], "x.png"))).rejects.toThrow("Không thể tải tệp lên Cloudinary");
  });

  it("MaxFileSize_GioiHan_La10MB", () => {
    expect(MAX_FILE_SIZE).toBe(10 * 1024 * 1024);
  });
});
