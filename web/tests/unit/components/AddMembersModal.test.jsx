import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  chat: { friends: [], addMembers: vi.fn(), refreshFriends: vi.fn() },
}));
vi.mock("../../../src/contexts/ChatContext", () => ({ useChat: () => h.chat }));

import AddMembersModal from "../../../src/components/chat/AddMembersModal";

const FRIENDS = [
  { id: "f1", name: "An", email: "an@test.com" },
  { id: "f2", name: "Bình", email: "binh@mail.com" },
  { id: "f3", name: "Chi", email: "chi@test.com" },
];
const renderModal = (props = {}) => {
  const onClose = vi.fn();
  const onAdded = vi.fn();
  render(<AddMembersModal open conversationId="g1" existingIds={[]} onClose={onClose} onAdded={onAdded} {...props} />);
  return { onClose, onAdded };
};
const addBtn = () => screen.getByRole("button", { name: /Thêm \(\d+\)/, hidden: true });
// <dialog> chưa có thuộc tính `open` ⇒ userEvent không gõ được; dùng fireEvent cho ô tìm kiếm
const search = (value) => fireEvent.change(screen.getByPlaceholderText("Tìm bạn bè"), { target: { value } });
const pick = (name) => userEvent.click(screen.getByText(name));

beforeEach(() => {
  vi.clearAllMocks();
  h.chat.friends = FRIENDS;
  h.chat.addMembers.mockResolvedValue({ added: 1 });
});

describe("AddMembersModal – danh sách", () => {
  it("Open_MoModal_TaiLaiDanhSachBanBe", () => {
    renderModal();
    expect(h.chat.refreshFriends).toHaveBeenCalledTimes(1);
  });

  it("Render_CoBanBe_HienTatCaBanBeChuaTrongNhom", () => {
    renderModal();
    expect(screen.getByText("An")).toBeInTheDocument();
    expect(screen.getByText("Bình")).toBeInTheDocument();
    expect(screen.getByText("Chi")).toBeInTheDocument();
  });

  it("Render_BanBeDaLaThanhVien_KhongHienTrongDanhSach", () => {
    renderModal({ existingIds: ["f1", { _id: "f3" }] });
    expect(screen.queryByText("An")).not.toBeInTheDocument();
    expect(screen.queryByText("Chi")).not.toBeInTheDocument();
    expect(screen.getByText("Bình")).toBeInTheDocument();
  });

  it("Render_TatCaBanBeDaTrongNhom_HienThongBaoKhongConAiDeThem", () => {
    renderModal({ existingIds: ["f1", "f2", "f3"] });
    expect(screen.getByText("Không còn bạn bè nào để thêm.")).toBeInTheDocument();
  });

  it("Render_ChuaCoBanBeNao_HienThongBaoKhongConAiDeThem", () => {
    h.chat.friends = [];
    renderModal();
    expect(screen.getByText("Không còn bạn bè nào để thêm.")).toBeInTheDocument();
  });
});

describe("AddMembersModal – tìm kiếm", () => {
  it.each([
    ["theo tên (không phân biệt hoa/thường)", "BÌNH", ["Bình"]],
    ["theo email", "mail.com", ["Bình"]],
    ["có khoảng trắng hai đầu", "  chi ", ["Chi"]],
  ])("Search_%s_ChiConLaiKetQuaDung", async (_label, query, expected) => {
    renderModal();

    search(query);

    for (const name of expected) expect(screen.getByText(name)).toBeInTheDocument();
    expect(screen.queryAllByText(/^(An|Bình|Chi)$/)).toHaveLength(expected.length);
  });

  it("Search_KhongCoKetQua_HienThongBaoRong", async () => {
    renderModal();
    search("zzz");
    expect(screen.getByText("Không còn bạn bè nào để thêm.")).toBeInTheDocument();
  });
});

describe("AddMembersModal – chọn và thêm", () => {
  it("Add_ChuaChonAi_NutThemBiVoHieuHoa", () => {
    renderModal();
    expect(addBtn()).toBeDisabled();
    expect(addBtn()).toHaveTextContent("Thêm (0)");
  });

  it("Pick_ChonRoiBoChon_BoDemVaKhoaNutLai", async () => {
    renderModal();

    await pick("An");
    await pick("Chi");
    expect(addBtn()).toHaveTextContent("Thêm (2)");

    await pick("An");
    expect(addBtn()).toHaveTextContent("Thêm (1)");
    await pick("Chi");
    expect(addBtn()).toBeDisabled();
  });

  it("Add_ChonHaiNguoi_GoiAddMembersVoiConversationIdVaDanhSachIdRoiDong", async () => {
    // Arrange
    const { onClose, onAdded } = renderModal();
    await pick("An");
    await pick("Bình");

    // Act
    await userEvent.click(addBtn());

    // Assert
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(h.chat.addMembers).toHaveBeenCalledWith("g1", ["f1", "f2"]);
    expect(onAdded).toHaveBeenCalledTimes(1);
  });

  it("Add_ServerTuChoi_HienLoiKhongDongVaChoThuLai", async () => {
    h.chat.addMembers.mockRejectedValue(new Error("Bạn không có quyền thêm thành viên"));
    const { onClose, onAdded } = renderModal();
    await pick("An");

    await userEvent.click(addBtn());

    expect(await screen.findByText("Bạn không có quyền thêm thành viên")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(onAdded).not.toHaveBeenCalled();
    expect(addBtn()).toBeEnabled();
  });

  it("Add_LoiKhongCoMessage_HienThongBaoMacDinh", async () => {
    h.chat.addMembers.mockRejectedValue({});
    renderModal();
    await pick("An");
    await userEvent.click(addBtn());
    expect(await screen.findByText("Không thể thêm thành viên")).toBeInTheDocument();
  });

  it("Click_Huy_GoiOnCloseKhongGoiAddMembers", async () => {
    const { onClose } = renderModal();
    await userEvent.click(screen.getByRole("button", { name: "Hủy", hidden: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(h.chat.addMembers).not.toHaveBeenCalled();
  });
});
