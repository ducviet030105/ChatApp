import { useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  CameraIcon,
  CheckIcon,
  Loader2Icon,
  SearchIcon,
  UserPlusIcon,
  UsersIcon,
} from "lucide-react";
import Modal from "../common/Modal";
import Avatar from "../common/Avatar";
import { useChat } from "../../contexts/ChatContext";
import { uploadToCloudinary } from "../../lib/cloudinary";
import { idOf } from "../../lib/utils";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const letterOf = (name) => {
  const c = (name || "#")
    .trim()
    .charAt(0)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "D")
    .toUpperCase();
  return /[A-Z]/.test(c) ? c : "#";
};

function groupByLetter(list) {
  const map = {};
  const sorted = [...list].sort((a, b) =>
    (a.name || "").localeCompare(b.name || "", "vi"),
  );
  sorted.forEach((u) => {
    const l = letterOf(u.name);
    if (!map[l]) map[l] = [];
    map[l].push(u);
  });
  return Object.keys(map)
    .sort((a, b) =>
      a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b),
    )
    .map((title) => ({ title, data: map[title] }));
}

export default function NewChatModal({
  open,
  initialMode = "direct",
  onClose,
  onCreated,
  onOpenFriends,
}) {
  const {
    friends,
    createDirectConversation,
    createGroup,
    searchFriendByEmail,
    refreshFriends,
  } = useChat();

  const [mode, setMode] = useState(initialMode);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [selected, setSelected] = useState([]);
  const [groupName, setGroupName] = useState("");
  const [groupFile, setGroupFile] = useState(null);
  const [groupPreview, setGroupPreview] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setQuery("");
    setFound(null);
    setSearching(false);
    setSearchError("");
    setSelected([]);
    setGroupName("");
    setGroupFile(null);
    setGroupPreview("");
    setCreating(false);
    setError("");
    refreshFriends();
  }, [open, initialMode, refreshFriends]);

  useEffect(() => {
    if (!groupFile) {
      setGroupPreview("");
      return;
    }
    const url = URL.createObjectURL(groupFile);
    setGroupPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [groupFile]);

  const q = query.trim().toLowerCase();
  const isEmail = EMAIL_RE.test(q);

  useEffect(() => {
    if (!open || mode !== "direct") return;
    if (!isEmail) {
      setFound(null);
      setSearchError("");
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const data = await searchFriendByEmail(q);
        if (cancelled) return;
        setFound(data);
        setSearchError("");
      } catch (err) {
        if (cancelled) return;
        setFound(null);
        setSearchError(err?.message || "Không tìm thấy người dùng");
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [q, isEmail, open, mode, searchFriendByEmail]);

  const filteredFriends = useMemo(
    () =>
      friends.filter(
        (f) =>
          !q ||
          f.name?.toLowerCase().includes(q) ||
          f.email?.toLowerCase().includes(q),
      ),
    [friends, q],
  );

  const sections = useMemo(
    () => groupByLetter(filteredFriends),
    [filteredFriends],
  );

  const foundExtra =
    !!found &&
    !friends.some((f) => idOf(f.id) === idOf(found.id));

  const toggle = (u) => {
    setSelected((prev) =>
      prev.some((s) => idOf(s.id) === idOf(u.id))
        ? prev.filter((s) => idOf(s.id) !== idOf(u.id))
        : [...prev, u],
    );
  };

  const handlePickUser = async (u) => {
    if (mode === "group") {
      toggle(u);
      return;
    }
    setCreating(true);
    setError("");
    try {
      const conv = await createDirectConversation(u.id);
      onCreated?.(conv);
      onClose?.();
    } catch (err) {
      setError(err?.message || "Không thể tạo hội thoại");
    } finally {
      setCreating(false);
    }
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim()) {
      setError("Vui lòng nhập tên nhóm");
      return;
    }
    if (selected.length < 2) {
      setError("Cần ít nhất 3 người (gồm bạn) để tạo nhóm");
      return;
    }

    setCreating(true);
    setError("");
    try {
      let avatar = "";
      if (groupFile) {
        avatar = await uploadToCloudinary(
          groupFile,
          "Tami/PhotoConversation",
          "image",
        );
      }
      const conv = await createGroup({
        name: groupName.trim(),
        avatar,
        participantIds: selected.map((s) => s.id),
      });
      onCreated?.(conv);
      onClose?.();
    } catch (err) {
      setError(err?.message || "Không thể tạo nhóm");
    } finally {
      setCreating(false);
    }
  };

  const renderFriend = (u) => {
    const checked = selected.some(
      (s) => idOf(s.id) === idOf(u.id),
    );
    return (
      <button
        key={idOf(u.id)}
        type="button"
        onClick={() => handlePickUser(u)}
        disabled={creating}
        className="w-full flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-base-300/50 text-left disabled:opacity-60"
      >
        <Avatar src={u.avatar} name={u.name} size={42} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">
            {u.name || "Người dùng"}
          </p>
          {u.email && (
            <p className="text-xs text-base-content/50 truncate">
              {u.email}
            </p>
          )}
        </div>
        {mode === "group" && (
          <span
            className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
              checked
                ? "bg-primary border-primary text-primary-content"
                : "border-base-content/30"
            }`}
          >
            {checked && <CheckIcon className="w-3.5 h-3.5" />}
          </span>
        )}
      </button>
    );
  };

  const footer =
    mode === "group" ? (
      <>
        <button
          type="button"
          onClick={onClose}
          className="btn btn-ghost btn-sm"
        >
          Hủy
        </button>
        <button
          type="button"
          onClick={handleCreateGroup}
          disabled={creating || selected.length < 2}
          className="btn btn-primary btn-sm gap-1"
        >
          {creating && (
            <Loader2Icon className="w-4 h-4 animate-spin" />
          )}
          Tạo nhóm ({selected.length + 1})
        </button>
      </>
    ) : null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === "group" ? "Nhóm mới" : "Tin nhắn mới"}
      subtitle={
        mode === "group"
          ? "Cần ít nhất 3 người (gồm bạn) · Chọn 2 bạn bè và đặt tên nhóm"
          : "Chọn một người bạn để bắt đầu trò chuyện"
      }
      wide
      footer={footer}
    >
      {mode === "group" && (
        <div className="flex items-center gap-3 mb-3">
          <label className="relative cursor-pointer shrink-0">
            <Avatar
              src={groupPreview || undefined}
              name={groupName || "Nhóm"}
              size={64}
              isGroup
            />
            <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-primary text-primary-content flex items-center justify-center border-2 border-base-200">
              <CameraIcon className="w-3 h-3" />
            </span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) =>
                setGroupFile(e.target.files?.[0] || null)
              }
            />
          </label>
          <input
            type="text"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="Tên nhóm"
            className="flex-1 input input-bordered rounded-xl bg-base-100"
          />
        </div>
      )}

      {mode === "group" && selected.length < 2 && (
        <p className="mb-2 px-2 text-xs text-base-content/50">
          Chọn thêm {2 - selected.length} người để đủ 3 thành viên.
        </p>
      )}

      {mode === "group" && selected.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-2 mb-1">
          {selected.map((s) => (
            <button
              key={idOf(s.id)}
              type="button"
              onClick={() => toggle(s)}
              className="flex flex-col items-center gap-1 shrink-0"
              title="Bỏ chọn"
            >
              <Avatar
                src={s.avatar}
                name={s.name}
                size={46}
              />
              <span className="text-[11px] text-base-content/60 max-w-[60px] truncate">
                {s.name}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="relative mb-3">
        <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-base-content/40" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm bạn bè hoặc nhập email"
          className="input input-bordered w-full rounded-xl bg-base-100 pl-9"
        />
      </div>

      {error && (
        <div className="mb-3 flex items-start gap-2 text-sm text-error bg-error/10 border border-error/20 rounded-xl px-3 py-2">
          <AlertCircleIcon className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {mode === "direct" && !q && (
        <button
          type="button"
          onClick={() => setMode("group")}
          className="w-full flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-base-300/50 text-left mb-2"
        >
          <span className="w-[42px] h-[42px] rounded-full bg-primary text-primary-content flex items-center justify-center">
            <UsersIcon className="w-5 h-5" />
          </span>
          <div>
            <p className="text-sm font-medium">Nhóm mới</p>
            <p className="text-xs text-base-content/50">
              Trò chuyện cùng nhiều người
            </p>
          </div>
        </button>
      )}

      {mode === "direct" && isEmail && searching && (
        <div className="flex items-center justify-center py-4">
          <Loader2Icon className="w-5 h-5 animate-spin text-primary" />
        </div>
      )}

      {mode === "direct" && isEmail && !!searchError && !searching && (
        <div className="mb-2 flex items-center gap-2 rounded-xl bg-base-300/40 px-3 py-2">
          <AlertCircleIcon className="w-4 h-4 text-base-content/50 shrink-0" />
          <span className="flex-1 text-xs text-base-content/60">
            {searchError}
          </span>
          <button
            type="button"
            onClick={() => {
              onClose?.();
              onOpenFriends?.();
            }}
            className="text-xs font-semibold text-primary hover:underline shrink-0"
          >
            Thêm bạn
          </button>
        </div>
      )}

      {mode === "direct" && foundExtra && found && (
        <div className="mb-2">
          <p className="text-[11px] font-bold text-base-content/40 uppercase tracking-wider px-2 mb-1">
            Kết quả
          </p>
          {renderFriend(found)}
        </div>
      )}

      {sections.map((section) => (
        <div key={section.title}>
          <p className="text-[11px] font-bold text-base-content/40 uppercase tracking-wider px-2 mt-2 mb-1">
            {section.title}
          </p>
          {section.data.map(renderFriend)}
        </div>
      ))}

      {friends.length === 0 && (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <UserPlusIcon className="w-10 h-10 text-base-content/20" />
          <p className="text-sm text-base-content/60">
            Chưa có bạn bè nào.
            <br />
            Hãy kết bạn trước khi bắt đầu trò chuyện.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose?.();
              onOpenFriends?.();
            }}
            className="btn btn-primary btn-sm mt-1"
          >
            Tìm bạn
          </button>
        </div>
      )}
    </Modal>
  );
}
