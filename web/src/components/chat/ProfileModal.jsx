import { useEffect, useState } from "react";
import {
  AlertCircleIcon,
  CameraIcon,
  Loader2Icon,
  LogOutIcon,
  SaveIcon,
} from "lucide-react";
import Modal from "../common/Modal";
import Avatar from "../common/Avatar";
import { useAuth } from "../../contexts/AuthContext";
import { useChat } from "../../contexts/ChatContext";
import { uploadToCloudinary } from "../../lib/cloudinary";

export default function ProfileModal({ open, onClose }) {
  const { user, signOut } = useAuth();
  const { updateProfile } = useChat();

  const [name, setName] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(user?.name || "");
    setFile(null);
    setPreview("");
    setError("");
    setSaving(false);
  }, [open, user]);

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleSave = async (e) => {
    e?.preventDefault?.();
    if (!name.trim()) {
      setError("Tên không được để trống");
      return;
    }

    setSaving(true);
    setError("");
    try {
      let avatar = user?.avatar || "";
      if (file) {
        avatar = await uploadToCloudinary(file, "Tami/profiles", "image");
      }
      await updateProfile({ name: name.trim(), avatar });
      onClose?.();
    } catch (err) {
      setError(err?.message || "Không thể cập nhật hồ sơ");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Hồ sơ của bạn">
      <form onSubmit={handleSave} className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <label className="relative cursor-pointer shrink-0">
            <Avatar
              src={preview || user?.avatar || undefined}
              name={name || user?.name}
              size={84}
            />
            <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-primary text-primary-content flex items-center justify-center border-2 border-base-200">
              <CameraIcon className="w-3.5 h-3.5" />
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>
          <div className="min-w-0">
            <p className="font-semibold truncate">{name || "Người dùng"}</p>
            <p className="text-xs text-base-content/50 truncate">
              {user?.email}
            </p>
            <p className="text-[11px] text-base-content/40 mt-1">
              Nhấn vào ảnh để thay đổi
            </p>
          </div>
        </div>

        <label className="form-control w-full">
          <span className="label-text text-xs font-semibold text-base-content/60 mb-1">
            Tên hiển thị
          </span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input input-bordered w-full rounded-xl bg-base-100"
            placeholder="Tên của bạn"
          />
        </label>

        <label className="form-control w-full">
          <span className="label-text text-xs font-semibold text-base-content/60 mb-1">
            Email
          </span>
          <input
            type="email"
            value={user?.email || ""}
            readOnly
            className="input input-bordered w-full rounded-xl bg-base-300/50 text-base-content/60"
          />
        </label>

        {error && (
          <div className="flex items-start gap-2 text-sm text-error bg-error/10 border border-error/20 rounded-xl px-3 py-2">
            <AlertCircleIcon className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="btn btn-primary flex-1 gap-1"
          >
            {saving ? (
              <Loader2Icon className="w-4 h-4 animate-spin" />
            ) : (
              <SaveIcon className="w-4 h-4" />
            )}
            Lưu thay đổi
          </button>
          <button
            type="button"
            onClick={() => {
              onClose?.();
              signOut();
            }}
            className="btn btn-ghost text-error gap-1"
          >
            <LogOutIcon className="w-4 h-4" /> Đăng xuất
          </button>
        </div>
      </form>
    </Modal>
  );
}
