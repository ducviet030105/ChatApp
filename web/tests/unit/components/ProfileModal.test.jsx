import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  user: { name: "Vux", email: "vux@test.com", avatar: "http://img/old.png" },
  signOut: vi.fn(),
  updateProfile: vi.fn(),
  upload: vi.fn(),
}));
vi.mock("../../../src/contexts/authStore", () => ({ useAuth: () => ({ user: h.user, signOut: h.signOut }) }));
vi.mock("../../../src/contexts/chatStore", () => ({ useChat: () => ({ updateProfile: h.updateProfile }) }));
vi.mock("../../../src/lib/cloudinary", () => ({ uploadToCloudinary: h.upload }));

import ProfileModal from "../../../src/components/chat/ProfileModal";

const nameBox = () => screen.getByPlaceholderText("Tên của bạn");
// <dialog> của DaisyUI không có thuộc tính `open` ⇒ userEvent không focus/gõ được; dùng fireEvent cho ô nhập
const setName = (value) => fireEvent.change(nameBox(), { target: { value } });
const saveBtn = () => screen.getByRole("button", { name: /Lưu thay đổi/, hidden: true });
const renderModal = (props = {}) => {
  const onClose = vi.fn();
  const utils = render(<ProfileModal open onClose={onClose} {...props} />);
  return { onClose, ...utils };
};

beforeEach(() => {
  vi.clearAllMocks();
  h.updateProfile.mockResolvedValue({ success: true });
  URL.createObjectURL = vi.fn(() => "blob:avatar");
  URL.revokeObjectURL = vi.fn();
});

describe("ProfileModal", () => {
  it("Render_Open_HienTenVaEmailHienTaiEmailChiDoc", () => {
    renderModal();
    expect(nameBox()).toHaveValue("Vux");
    const email = screen.getByDisplayValue("vux@test.com");
    expect(email).toHaveAttribute("readonly");
  });

  it.each([[""], ["   "]])("Save_Ten(%j)_HienLoiTenTrongVaKhongGoiUpdate", async (value) => {
    renderModal();
    setName(value);

    await userEvent.click(saveBtn());

    expect(screen.getByText("Tên không được để trống")).toBeInTheDocument();
    expect(h.updateProfile).not.toHaveBeenCalled();
  });

  it("Save_ChiDoiTen_GoiUpdateVoiTenDaTrimVaGiuAvatarCuKhongUpload", async () => {
    // Arrange
    const { onClose } = renderModal();
    setName("  Tên Mới ");

    // Act
    await userEvent.click(saveBtn());

    // Assert
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(h.updateProfile).toHaveBeenCalledWith({ name: "Tên Mới", avatar: "http://img/old.png" });
    expect(h.upload).not.toHaveBeenCalled();
  });

  it("Save_ChonAnhMoi_UploadVaoThuMucProfilesRoiLuuUrlMoi", async () => {
    // Arrange
    h.upload.mockResolvedValue("https://cdn/new.png");
    const { onClose, container } = renderModal();
    const file = new File(["x"], "new.png", { type: "image/png" });
    fireEvent.change(container.ownerDocument.querySelector('input[type="file"]'), { target: { files: [file] } });

    // Act
    await userEvent.click(saveBtn());

    // Assert
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(h.upload).toHaveBeenCalledWith(file, "Tami/profiles", "image");
    expect(h.updateProfile).toHaveBeenCalledWith({ name: "Vux", avatar: "https://cdn/new.png" });
  });

  it("PickFile_ChonAnh_HienXemTruocNgay", () => {
    renderModal();
    const file = new File(["x"], "new.png", { type: "image/png" });

    fireEvent.change(document.querySelector('input[type="file"]'), { target: { files: [file] } });

    expect(screen.getAllByRole("img", { hidden: true })[0]).toHaveAttribute("src", "blob:avatar");
  });

  it("Save_UploadThatBai_HienLoiKhongGoiUpdateKhongDong", async () => {
    h.upload.mockRejectedValue(new Error("Invalid preset"));
    const { onClose } = renderModal();
    fireEvent.change(document.querySelector('input[type="file"]'), {
      target: { files: [new File(["x"], "a.png", { type: "image/png" })] },
    });

    await userEvent.click(saveBtn());

    expect(await screen.findByText("Invalid preset")).toBeInTheDocument();
    expect(h.updateProfile).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Save_ServerTuChoi_HienLoiVaKhongDong", async () => {
    h.updateProfile.mockRejectedValue(new Error("Không tìm thấy người dùng"));
    const { onClose } = renderModal();

    await userEvent.click(saveBtn());

    expect(await screen.findByText("Không tìm thấy người dùng")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(saveBtn()).toBeEnabled();
  });

  it("Save_LoiKhongCoMessage_HienThongBaoMacDinh", async () => {
    h.updateProfile.mockRejectedValue({});
    renderModal();
    await userEvent.click(saveBtn());
    expect(await screen.findByText("Không thể cập nhật hồ sơ")).toBeInTheDocument();
  });

  it("Click_DangXuat_DongModalRoiGoiSignOut", async () => {
    const { onClose } = renderModal();

    await userEvent.click(screen.getByRole("button", { name: /Đăng xuất/, hidden: true }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(h.signOut).toHaveBeenCalledTimes(1);
  });

  it("Open_MoLaiSauKhiSuaDoDangVoiKeyMoi_ResetVeTenHienTai", async () => {
    // ChatPage đổi `key` theo trạng thái đóng/mở nên modal được mount lại (reset state)
    const { rerender } = renderModal();
    setName("Đang gõ dở");

    rerender(<ProfileModal key="profile-closed" open={false} onClose={() => {}} />);
    rerender(<ProfileModal key="profile-open" open onClose={() => {}} />);

    expect(nameBox()).toHaveValue("Vux");
  });
});
