import { useState } from "react";
import {
  BellIcon,
  BellOffIcon,
  CheckIcon,
  ChevronDownIcon,
  GlobeIcon,
  HelpCircleIcon,
  LogOutIcon,
  PencilIcon,
  ShieldCheckIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import Modal from "../common/Modal";
import Avatar from "../common/Avatar";
import { useAuth } from "../../contexts/authStore";
import useNotifyPrefs from "../../hooks/useNotifyPrefs";
import {
  getNotificationPermission,
  playNotificationSound,
  requestNotificationPermission,
} from "../../lib/notify";

const APP_VERSION = "1.0.0";

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={(event) => {
        event.stopPropagation();
        onChange?.();
      }}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
        checked ? "bg-primary" : "bg-base-300"
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-md transition-all duration-200 ${
          checked ? "left-[1.375rem]" : "left-0.5"
        }`}
      />
    </button>
  );
}

function MenuRow({
  icon: Icon,
  color = "#e11d48",
  label,
  hint,
  right,
  onClick,
  chevron = false,
  expanded = false,
}) {
  const Component = onClick ? "button" : "div";
  return (
    <Component
      {...(onClick ? { type: "button", onClick } : {})}
      className={`flex w-full items-center gap-3 px-3 py-2.5 text-left ${
        onClick ? "transition hover:bg-base-300/40" : ""
      }`}
    >
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: `${color}22`, color }}
      >
        <Icon className="h-4 w-4" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{label}</span>
        {hint && (
          <span className="block truncate text-[11px] text-base-content/45">
            {hint}
          </span>
        )}
      </span>

      {right}

      {chevron && (
        <ChevronDownIcon
          className={`h-4 w-4 shrink-0 text-base-content/35 transition-transform duration-200 ${
            expanded ? "rotate-180" : ""
          }`}
        />
      )}
    </Component>
  );
}

function SectionTitle({ children }) {
  return (
    <p className="px-1 text-[10px] font-bold uppercase tracking-[0.16em] text-base-content/40">
      {children}
    </p>
  );
}

export default function SettingsModal({ open, onClose, onEditProfile }) {
  const { user, signOut } = useAuth();
  const { prefs, updatePrefs } = useNotifyPrefs();

  const [permission, setPermission] = useState(() =>
    getNotificationPermission(),
  );
  const [openSection, setOpenSection] = useState("");
  const [confirmLogout, setConfirmLogout] = useState(false);

  const handleToggleNotifications = async () => {
    if (prefs.notifications) {
      updatePrefs({ notifications: false });
      return;
    }
    // Bật lại: xin quyền thông báo hệ thống nếu chưa từng xin
    const result = await requestNotificationPermission();
    setPermission(result);
    updatePrefs({ notifications: true });
  };

  const handleToggleSound = () => {
    const next = updatePrefs({ sound: !prefs.sound });
    if (next.sound) playNotificationSound();
  };

  const handleAskPermission = async () => {
    const result = await requestNotificationPermission();
    setPermission(result);
  };

  const permissionHint =
    permission === "granted"
      ? "Đã cho phép hiển thị thông báo ngoài tab"
      : permission === "denied"
        ? "Đang bị chặn trong cài đặt trình duyệt"
        : permission === "unsupported"
          ? "Trình duyệt không hỗ trợ"
          : "Chưa cấp quyền";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cài đặt"
      subtitle="Tài khoản & trải nghiệm trò chuyện"
    >
      <div className="flex flex-col gap-4">
        {/* Thẻ hồ sơ kiểu mobile */}
        <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-gradient-to-br from-primary/15 via-base-200/60 to-base-200/20 p-4">
          <div className="flex items-center gap-3">
            <div className="relative shrink-0">
              <Avatar
                src={user?.avatar}
                name={user?.name}
                size={64}
              />
              <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                <span className="relative inline-flex h-4 w-4 rounded-full border-2 border-base-200 bg-success" />
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                {user?.name || "Người dùng"}
              </p>
              <p className="truncate text-xs text-base-content/50">
                {user?.email}
              </p>
              <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
                Đang hoạt động
              </span>
            </div>

            <button
              type="button"
              onClick={onEditProfile}
              className="btn btn-ghost btn-sm btn-circle shrink-0"
              title="Chỉnh sửa hồ sơ"
              aria-label="Chỉnh sửa hồ sơ"
            >
              <PencilIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tài khoản */}
        <div className="flex flex-col gap-2">
          <SectionTitle>Tài khoản của tôi</SectionTitle>
          <div className="overflow-hidden rounded-2xl border border-white/5 bg-base-200/50 divide-y divide-white/5">
            <MenuRow
              icon={PencilIcon}
              color="#a78bfa"
              label="Chỉnh sửa hồ sơ"
              hint="Tên hiển thị và ảnh đại diện"
              onClick={onEditProfile}
            />
            <MenuRow
              icon={prefs.notifications ? BellIcon : BellOffIcon}
              color="#e87979"
              label="Thông báo"
              hint={
                prefs.notifications
                  ? "Đang bật thông báo tin nhắn & lời mời"
                  : "Đã tắt toàn bộ thông báo"
              }
              right={
                <Toggle
                  checked={prefs.notifications}
                  onChange={handleToggleNotifications}
                  label="Bật tắt thông báo"
                />
              }
            />
          </div>
        </div>

        {/* Cài đặt */}
        <div className="flex flex-col gap-2">
          <SectionTitle>Cài đặt</SectionTitle>
          <div className="overflow-hidden rounded-2xl border border-white/5 bg-base-200/50 divide-y divide-white/5">
            <MenuRow
              icon={prefs.sound ? Volume2Icon : VolumeXIcon}
              color="#34d399"
              label="Âm thanh thông báo"
              hint={
                prefs.sound
                  ? "Có tiếng ting khi nhận tin mới"
                  : "Đang tắt âm thanh"
              }
              right={
                <Toggle
                  checked={prefs.sound}
                  onChange={handleToggleSound}
                  label="Bật tắt âm thanh thông báo"
                />
              }
            />

            <MenuRow
              icon={GlobeIcon}
              color="#38bdf8"
              label="Thông báo trình duyệt"
              hint={permissionHint}
              onClick={
                permission === "default" ? handleAskPermission : undefined
              }
              right={
                permission === "granted" ? (
                  <CheckIcon className="h-4 w-4 shrink-0 text-success" />
                ) : permission === "default" ? (
                  <span className="btn btn-primary btn-xs shrink-0">Bật</span>
                ) : null
              }
            />

            <MenuRow
              icon={ShieldCheckIcon}
              color="#60a5fa"
              label="Quyền riêng tư"
              onClick={() =>
                setOpenSection((prev) =>
                  prev === "privacy" ? "" : "privacy",
                )
              }
              chevron
              expanded={openSection === "privacy"}
            />
            {openSection === "privacy" && (
              <div className="px-4 py-3 text-xs leading-relaxed text-base-content/55">
                TaMi chỉ hiển thị tên, ảnh đại diện và email của bạn cho
                bạn bè, thành viên nhóm và người tìm thấy bạn bằng email.
                Khi hủy kết bạn, cả hai sẽ không thể nhắn tin cho nhau trên
                web cho đến khi kết bạn lại.
              </div>
            )}

            <MenuRow
              icon={HelpCircleIcon}
              color="#fbbf24"
              label="Trợ giúp"
              onClick={() =>
                setOpenSection((prev) => (prev === "help" ? "" : "help"))
              }
              chevron
              expanded={openSection === "help"}
            />
            {openSection === "help" && (
              <div className="px-4 py-3 text-xs leading-relaxed text-base-content/55">
                TaMi Web • Phiên bản {APP_VERSION}. Nếu cần hỗ trợ, hãy
                liên hệ quản trị viên TaMi kèm email tài khoản của bạn.
              </div>
            )}
          </div>
        </div>

        {/* Đăng xuất */}
        <div className="mt-1">
          {confirmLogout ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmLogout(false)}
                className="btn btn-ghost flex-1"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  signOut();
                }}
                className="btn btn-error flex-1"
              >
                Đăng xuất
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              className="btn btn-outline btn-error w-full gap-2"
            >
              <LogOutIcon className="h-4 w-4" />
              Đăng xuất
            </button>
          )}
        </div>

        <p className="text-center text-[10px] text-base-content/35">
          TaMi • Phiên bản {APP_VERSION}
        </p>
      </div>
    </Modal>
  );
}
