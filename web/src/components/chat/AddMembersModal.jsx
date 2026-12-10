import { useEffect, useMemo, useState } from "react";
import {
  AlertCircleIcon,
  CheckIcon,
  Loader2Icon,
  SearchIcon,
  UserPlusIcon,
} from "lucide-react";
import Modal from "../common/Modal";
import Avatar from "../common/Avatar";
import { useChat } from "../../contexts/ChatContext";
import { idOf } from "../../lib/utils";

export default function AddMembersModal({
  open,
  conversationId,
  existingIds = [],
  onClose,
  onAdded,
}) {
  const { friends, addMembers, refreshFriends } = useChat();

  const [selected, setSelected] = useState([]);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setSelected([]);
    setSearch("");
    setError("");
    setSaving(false);
    refreshFriends();
  }, [open, refreshFriends]);

  const existingSet = useMemo(
    () => new Set(existingIds.map((id) => idOf(id))),
    [existingIds],
  );

  const q = search.trim().toLowerCase();
  const available = useMemo(
    () =>
      friends.filter(
        (f) =>
          !existingSet.has(idOf(f.id)) &&
          (!q ||
            f.name?.toLowerCase().includes(q) ||
            f.email?.toLowerCase().includes(q)),
      ),
    [friends, existingSet, q],
  );

  const toggle = (u) => {
    setSelected((prev) =>
      prev.some((s) => idOf(s.id) === idOf(u.id))
        ? prev.filter((s) => idOf(s.id) !== idOf(u.id))
        : [...prev, u],
    );
  };

  const handleAdd = async () => {
    if (!selected.length) return;
    setSaving(true);
    setError("");
    try {
      await addMembers(
        conversationId,
        selected.map((s) => s.id),
      );
      onAdded?.();
      onClose?.();
    } catch (err) {
      setError(err?.message || "Không thể thêm thành viên");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Thêm thành viên"
      subtitle="Chỉ có thể thêm bạn bè vào nhóm"
      footer={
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
            onClick={handleAdd}
            disabled={saving || selected.length === 0}
            className="btn btn-primary btn-sm gap-1"
          >
            {saving ? (
              <Loader2Icon className="w-4 h-4 animate-spin" />
            ) : (
              <UserPlusIcon className="w-4 h-4" />
            )}
            Thêm ({selected.length})
          </button>
        </>
      }
    >
      <div className="relative mb-3">
        <SearchIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-base-content/40" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm bạn bè"
          className="input input-bordered w-full rounded-xl bg-base-100 pl-9"
        />
      </div>

      {error && (
        <div className="mb-3 flex items-start gap-2 text-sm text-error bg-error/10 border border-error/20 rounded-xl px-3 py-2">
          <AlertCircleIcon className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {available.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center">
          <UserPlusIcon className="w-10 h-10 text-base-content/20" />
          <p className="text-sm text-base-content/60">
            Không còn bạn bè nào để thêm.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          {available.map((f) => {
            const checked = selected.some(
              (s) => idOf(s.id) === idOf(f.id),
            );
            return (
              <button
                key={idOf(f.id)}
                type="button"
                onClick={() => toggle(f)}
                className="w-full flex items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-base-300/40"
              >
                <Avatar src={f.avatar} name={f.name} size={42} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {f.name || "Người dùng"}
                  </p>
                  <p className="text-xs text-base-content/50 truncate">
                    {f.email}
                  </p>
                </div>
                <span
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    checked
                      ? "bg-primary border-primary text-primary-content"
                      : "border-base-content/30"
                  }`}
                >
                  {checked && <CheckIcon className="w-3.5 h-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
