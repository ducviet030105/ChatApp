import { useEffect, useMemo, useRef, useState } from "react";
import {
  FileTextIcon,
  Loader2Icon,
  PaperclipIcon,
  SendIcon,
  SmileIcon,
  WifiOffIcon,
  XIcon,
} from "lucide-react";
import {
  MAX_FILE_SIZE,
  uploadToCloudinary,
} from "../../lib/cloudinary";

const EMOJIS = [
  "😀", "😁", "😂", "🤣", "😊", "😍", "😘", "😎",
  "🤩", "🥳", "😢", "😭", "😡", "🤔", "😴", "🤗",
  "👍", "👎", "👏", "🙏", "❤️", "🔥", "🎉", "✨",
  "💯", "🤝", "☕", "🌹", "🍀", "⭐", "💪", "👋",
];

export default function ChatComposer({
  onSend,
  disabled = false,
  placeholder = "Nhắn tin...",
}) {
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const emojiRef = useRef(null);

  useEffect(() => {
    if (!emojiOpen) return undefined;

    const onPointerDown = (event) => {
      if (emojiRef.current?.contains(event.target)) return;
      setEmojiOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setEmojiOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [emojiOpen]);

  const preview = useMemo(() => {
    if (!file || !file.type?.startsWith("image/")) return "";
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    if (!preview) return undefined;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const reset = () => {
    setText("");
    setFile(null);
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

  const insertEmoji = (emoji) => {
    setText((prev) => `${prev}${emoji}`);
    textareaRef.current?.focus();
  };

  return (
    <div className="tami-glass relative border-t border-white/5 px-3 py-2.5">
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

        <div ref={emojiRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setEmojiOpen((prev) => !prev)}
            className={`btn btn-ghost btn-sm btn-circle ${
              emojiOpen ? "text-primary" : "text-base-content/60"
            }`}
            title="Chèn emoji"
            aria-label="Chèn emoji"
            aria-expanded={emojiOpen}
          >
            <SmileIcon className="w-5 h-5" />
          </button>

          {emojiOpen && (
            <div className="absolute bottom-full left-0 z-30 mb-2 w-[min(18rem,82vw)] rounded-2xl border border-base-300/70 bg-base-100/95 p-2 shadow-2xl backdrop-blur">
              <p className="px-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-base-content/40">
                Cảm xúc
              </p>
              <div className="grid grid-cols-8 gap-0.5">
                {EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => insertEmoji(emoji)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-lg transition hover:scale-110 hover:bg-base-300/60 active:scale-95"
                    aria-label={`Chèn ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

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
