import { CLOUDINARY_CLOUD_NAME, CLOUDINARY_UPLOAD_PRESET } from "@/constants";
import { ResourceType, ResponseProps, UploadFileProps } from "../../types";
import axios from "axios";

export const getAvatarPath = (file: any, isGroup = false) => {
  if (file && typeof file == "string") return file;
  if (file && typeof file == "object") return file.uri;
  if (isGroup) return require("../../assets/images/defaultGroupAvatar.png");
  return require("../../assets/images/defaultAvatar.png");
};

export const uploadFileToCloudinary = async (
  file: UploadFileProps,
  folderName: string,
  resourceType: ResourceType = "image",
): Promise<ResponseProps> => {
  try {
    if (!file) return { success: true, data: null };
    if (typeof file === "string") return { success: true, data: file };
    if (!file.uri) {
      return {
        success: false,
        message: "Invalid file URI",
      };
    }
    if (file && file.uri) {
      const formData = new FormData();
      const fileName = file.name || file.uri.split("/").pop() || "upload";
      formData.append("file", {
        uri: file?.uri,
        name: fileName,
        type: file.mimeType || "application/octet-stream",
      } as any);
      formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
      formData.append("folder", folderName);

      const uploadUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`;

      const response = await axios.post(uploadUrl, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      return { success: true, data: response?.data?.secure_url };
    }
    return { success: true, data: null };
  } catch (error: any) {
    return {
      success: false,
      message:
        error.response?.data?.error?.message ||
        error.message ||
        "Could not upload file",
    };
  }
};
