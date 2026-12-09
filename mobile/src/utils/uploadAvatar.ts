import { API_URL } from "@/constants";
import * as ImagePicker from "expo-image-picker";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { uploadAsync, FileSystemUploadType } from "expo-file-system/legacy";

export const uploadAvatar = async (
  image: ImagePicker.ImagePickerAsset,
): Promise<string> => {
  const token = await AsyncStorage.getItem("token");
  if (!token) throw new Error("Missing auth token");

  const response = await uploadAsync(`${API_URL}/api/upload/avatar`, image.uri, {
    httpMethod: "POST",
    uploadType: FileSystemUploadType.MULTIPART,
    fieldName: "avatar",
    mimeType: image.mimeType || "image/jpeg",
    headers: { Authorization: `Bearer ${token}` },
  });

  console.log("Upload status:", response.status, response.body);

  const result = JSON.parse(response.body);

  if (response.status < 200 || response.status >= 300 || !result.success) {
    throw new Error(result.message || "Upload avatar failed");
  }

  return result.data.url;
};
