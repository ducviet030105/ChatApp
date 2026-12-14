import axios from "axios";
import { CLOUDINARY_CLOUD_NAME } from "@/constants";
import { getAvatarPath, uploadFileToCloudinary } from "@/services/imageServices";

jest.mock("axios");
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe("getAvatarPath", () => {
  it("GetAvatarPath_DauVaoLaChuoiUrl_TraLaiNguyenChuoi", () => {
    expect(getAvatarPath("http://img/a.png")).toBe("http://img/a.png");
  });

  it("GetAvatarPath_DauVaoLaFileObject_TraVeUri", () => {
    expect(getAvatarPath({ uri: "file:///a.jpg" })).toBe("file:///a.jpg");
  });

  it.each([[null], [undefined], [""]])("GetAvatarPath_Rong(%p)_TraAnhMacDinhCuaUser", (input) => {
    expect(getAvatarPath(input)).toBeTruthy();
  });

  it("GetAvatarPath_RongVaLaNhom_TraAnhMacDinhCuaNhomKhacAnhUser", () => {
    expect(getAvatarPath(null, true)).toBeTruthy();
    expect(getAvatarPath(null, true)).not.toEqual(getAvatarPath(null, false));
  });

  it("GetAvatarPath_CoAnhVaLaNhom_VanUuTienAnhThat", () => {
    expect(getAvatarPath("http://img/g.png", true)).toBe("http://img/g.png");
  });
});

describe("uploadFileToCloudinary", () => {
  const file = { uri: "file:///data/photo.jpg", name: "photo.jpg", mimeType: "image/jpeg" };

  it("Upload_KhongCoFile_TraSuccessVoiDataNullVaKhongGoiMang", async () => {
    const result = await uploadFileToCloudinary(null as any, "Tami/profiles");
    expect(result).toEqual({ success: true, data: null });
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it("Upload_DauVaoDaLaUrl_TraLaiNguyenKhongGoiMang", async () => {
    const result = await uploadFileToCloudinary("http://img/a.png" as any, "Tami/profiles");
    expect(result).toEqual({ success: true, data: "http://img/a.png" });
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it("Upload_FileKhongCoUri_TraSuccessFalseInvalidUri", async () => {
    const result = await uploadFileToCloudinary({ name: "x" } as any, "Tami/profiles");
    expect(result).toEqual({ success: false, message: "Invalid file URI" });
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it("Upload_FileHopLe_PostDungUrlCloudNameVaResourceType", async () => {
    mockedAxios.post.mockResolvedValue({ data: { secure_url: "https://cdn/x.jpg" } });

    const result = await uploadFileToCloudinary(file as any, "Tami/profiles", "image");

    expect(result).toEqual({ success: true, data: "https://cdn/x.jpg" });
    const [url, , config] = mockedAxios.post.mock.calls[0] as any[];
    expect(url).toBe(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`);
    expect(config.headers["Content-Type"]).toBe("multipart/form-data");
  });

  it("Upload_FileHopLe_FormDataChuaFileUploadPresetVaFolder", async () => {
    // Arrange
    const appendSpy = jest.spyOn(FormData.prototype, "append");
    mockedAxios.post.mockResolvedValue({ data: { secure_url: "https://cdn/x.jpg" } });

    // Act
    await uploadFileToCloudinary(file as any, "Tami/profiles");

    // Assert
    const calls = Object.fromEntries(appendSpy.mock.calls.map(([k, v]) => [k, v]));
    expect(calls.file).toEqual({ uri: file.uri, name: "photo.jpg", type: "image/jpeg" });
    expect(calls.upload_preset).toBe("images");
    expect(calls.folder).toBe("Tami/profiles");
  });

  it("Upload_FileKhongCoNameVaMime_LayTenTuUriVaMimeMacDinh", async () => {
    const appendSpy = jest.spyOn(FormData.prototype, "append");
    mockedAxios.post.mockResolvedValue({ data: { secure_url: "u" } });

    await uploadFileToCloudinary({ uri: "file:///x/y/pic.png" } as any, "f");

    const filePart: any = appendSpy.mock.calls.find(([k]) => k === "file")![1];
    expect(filePart).toMatchObject({ name: "pic.png", type: "application/octet-stream" });
  });

  it("Upload_ResourceTypeRaw_UrlChuaRawUpload", async () => {
    mockedAxios.post.mockResolvedValue({ data: { secure_url: "u" } });
    await uploadFileToCloudinary(file as any, "Tami/files", "raw");
    expect((mockedAxios.post.mock.calls[0] as any[])[0]).toContain("/raw/upload");
  });

  it("Upload_CloudinaryBaoLoi_TraSuccessFalseVoiMessageCuaCloudinary", async () => {
    mockedAxios.post.mockRejectedValue({ response: { data: { error: { message: "Invalid preset" } } } });
    const result = await uploadFileToCloudinary(file as any, "f");
    expect(result).toEqual({ success: false, message: "Invalid preset" });
  });

  it("Upload_LoiMangKhongCoResponse_TraMessageCuaError", async () => {
    mockedAxios.post.mockRejectedValue(new Error("Network Error"));
    expect((await uploadFileToCloudinary(file as any, "f")).message).toBe("Network Error");
  });

  it("Upload_LoiKhongCoThongTin_TraThongBaoMacDinh", async () => {
    mockedAxios.post.mockRejectedValue({});
    expect((await uploadFileToCloudinary(file as any, "f")).message).toBe("Could not upload file");
  });
});
