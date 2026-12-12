import AsyncStorage from "@react-native-async-storage/async-storage";
import { uploadAsync } from "expo-file-system/legacy";
import { API_URL } from "@/constants";
import { uploadAvatar } from "@/utils/uploadAvatar";

jest.mock("expo-file-system/legacy", () => ({
  uploadAsync: jest.fn(),
  FileSystemUploadType: { MULTIPART: 1 },
}));
const mockedUpload = uploadAsync as jest.Mock;
const image = { uri: "file:///a.jpg", mimeType: "image/png" } as any;
const respond = (status: number, body: any) =>
  mockedUpload.mockResolvedValue({ status, body: typeof body === "string" ? body : JSON.stringify(body) });

describe("uploadAvatar", () => {
  it("UploadAvatar_ChuaCoToken_NemLoiVaKhongGoiUpload", async () => {
    await expect(uploadAvatar(image)).rejects.toThrow("Missing auth token");
    expect(mockedUpload).not.toHaveBeenCalled();
  });

  it("UploadAvatar_ThanhCong_TraVeUrlTuData", async () => {
    await AsyncStorage.setItem("token", "jwt-1");
    respond(200, { success: true, data: { url: "https://cdn/a.png" } });

    expect(await uploadAvatar(image)).toBe("https://cdn/a.png");
  });

  it("UploadAvatar_ThanhCong_GoiDungUrlFieldNameHeaderVaMime", async () => {
    await AsyncStorage.setItem("token", "jwt-1");
    respond(200, { success: true, data: { url: "u" } });

    await uploadAvatar(image);

    expect(mockedUpload).toHaveBeenCalledWith(`${API_URL}/api/upload/avatar`, "file:///a.jpg", {
      httpMethod: "POST",
      uploadType: 1,
      fieldName: "avatar",
      mimeType: "image/png",
      headers: { Authorization: "Bearer jwt-1" },
    });
  });

  it("UploadAvatar_AnhKhongCoMime_MacDinhImageJpeg", async () => {
    await AsyncStorage.setItem("token", "t");
    respond(200, { success: true, data: { url: "u" } });
    await uploadAvatar({ uri: "file:///a.jpg" } as any);
    expect(mockedUpload.mock.calls[0][2].mimeType).toBe("image/jpeg");
  });

  it.each([
    ["HTTP 500", 500, { success: false, message: "Server lỗi" }, "Server lỗi"],
    ["HTTP 200 nhưng success=false", 200, { success: false, message: "File quá lớn" }, "File quá lớn"],
    ["HTTP 401 không có message", 401, { success: false }, "Upload avatar failed"],
  ])("UploadAvatar_%s_NemLoiVoiThongBaoDung", async (_label, status, body, message) => {
    await AsyncStorage.setItem("token", "t");
    respond(status, body);
    await expect(uploadAvatar(image)).rejects.toThrow(message);
  });
});
