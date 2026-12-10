import { useEffect, useRef, useState } from "react";
import {
  FileTextIcon,
  Loader2Icon,
  PaperclipIcon,
  SendIcon,
  WifiOffIcon,
  XIcon,
} from "lucide-react";
import {
  MAX_FILE_SIZE,
  uploadToCloudinary,
} from "../../lib/cloudinary";

export default function ChatComposer({
  onSend,
  disabled = false,
  placeholder = "Nhắn tin...",
}) {
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    if (!file || !file.type?.startsWith("image/")) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const reset = () => {
    setText("");
    setFile(null);
    setPreview("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

  const handleSend = async () => {
    if (sending || disabled) return;
    const trimmed = text.trim();
    if (!trimmed && !file) return;

    setError("");
    setSending(true);
    try {
      let attachment = null;
      let content = trimmed;

      if (file) {
        if (file.size > MAX_FILE_SIZE) {
          throw new Error("Tệp tối đa 10MB");
        }
        const isImage = file.type?.startsWith("image/");
        attachment = await uploadToCloudinary(
          file,
          isImage
            ? "Tami/conversationImage"
            : "Tami/conversationFile",
          isImage ? "image" : "raw",
        );
        if (!isImage && !content) content = file.name;
      }

      const ok = await onSend({ content, attachment });
      if (ok === false) {
        throw new Error("Mất kết nối, vui lòng thử lại");
      }
      reset();
    } catch (err) {
      setError(err?.message || "Không thể gửi tin nhắn");
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const onTextChange = (e) => {
    setText(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  };

  const pickFile = (f) => {
    if (!f) return;
    if (f.size > MAX_FILE_SIZE) {
      setError("Tệp tối đa 10MB");
      return;
    }
    setFile(f);
    setError("");
  };

  return (
    <div className="tami-glass border-t border-white/5 px-3 py-2.5">
      {error && (
        <div className="mb-2 text-xs text-error">{error}</div>
      )}

      {disabled && (
        <div className="mb-2 flex items-center gap-1.5 text-xs text-warning">
          <WifiOffIcon className="h-3.5 w-3.5 shrink-0" />
          Không có kết nối. Vui lòng đợi mạng ổn định để gửi tin nhắn.
        </div>
      )}

      {file && (
        <div className="mb-2 flex items-center gap-2 rounded-xl bg-base-300/50 p-2">
          {preview ? (
            <img
              src={preview}
              alt="preview"
              className="h-12 w-12 rounded-lg object-cover"
            />
          ) : (
            <div className="h-12 w-12 rounded-lg bg-base-300 flex items-center justify-center">
              <FileTextIcon className="w-5 h-5 text-base-content/60" />
            </div>
          )}
          <span className="flex-1 truncate text-xs text-base-content/70">
            {file.name}
          </span>
          <button
            type="button"
            onClick={() => setFile(null)}
            className="btn btn-ghost btn-xs btn-circle"
            aria-label="Bỏ tệp"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex items-end gap-1.5">
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) => pickFile(e.target.files?.[0])}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="btn btn-ghost btn-sm btn-circle text-base-content/60"
          title="Đính kèm ảnh hoặc tệp"
        >
          <PaperclipIcon className="w-5 h-5" />
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={onTextChange}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className="flex-1 resize-none rounded-2xl border border-white/5 bg-base-100/50 px-3 py-2 text-sm outline-none backdrop-blur placeholder:text-base-content/40 focus:border-info/60 max-h-[120px]"
        />

        <button
          type="button"
          onClick={handleSend}
          disabled={disabled || sending || (!text.trim() && !file)}
          title={disabled ? "Không có kết nối" : "Gửi tin nhắn"}
          className="btn btn-info btn-sm btn-circle shrink-0 shadow-lg shadow-info/25 disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Gửi"
        >
          {sending ? (
            <Loader2Icon className="w-4 h-4 animate-spin" />
          ) : (
            <SendIcon className="w-4 h-4" />
          )}
        </button>
      </div>
    </div>
  );
}
