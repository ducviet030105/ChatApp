const CLOUD_NAME =
  import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "dv1gprkha";
const UPLOAD_PRESET =
  import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || "images";

/**
 * Upload file lên Cloudinary (unsigned preset), trả về secure_url.
 * - file: File | string (nếu đã là URL thì trả lại nguyên)
 * - folder: thư mục trên Cloudinary, ví dụ "Tami/profiles"
 * - resourceType: "image" | "raw" | "auto"
 */
export async function uploadToCloudinary(
  file,
  folder = "Tami",
  resourceType = "image",
) {
  if (!file) return "";
  if (typeof file === "string") return file;

  const form = new FormData();
  form.append("file", file);
  form.append("upload_preset", UPLOAD_PRESET);
  if (folder) form.append("folder", folder);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`,
    { method: "POST", body: form },
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.secure_url) {
    throw new Error(data?.error?.message || "Không thể tải tệp lên Cloudinary");
  }
  return data.secure_url;
}

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
