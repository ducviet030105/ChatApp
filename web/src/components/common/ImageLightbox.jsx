import {
  DownloadIcon,
  FileTextIcon,
  XIcon,
} from "lucide-react";
import Modal from "./Modal";

export default function ImageLightbox({ url, onClose }) {
  return (
    <Modal
      open={!!url}
      onClose={onClose}
      title="Hình ảnh"
      wide
      footer={
        <button
          type="button"
          onClick={onClose}
          className="btn btn-sm gap-1"
        >
          <XIcon className="w-4 h-4" /> Đóng
        </button>
      }
    >
      {url ? (
        <div className="flex flex-col items-center gap-3">
          <img
            src={url}
            alt="attachment"
            className="max-h-[60vh] w-auto max-w-full rounded-xl object-contain bg-base-300"
          />
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm btn-ghost gap-1"
          >
            <DownloadIcon className="w-4 h-4" /> Mở ảnh gốc
          </a>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-sm text-base-content/60">
          <FileTextIcon className="w-4 h-4" /> Không có ảnh
        </div>
      )}
    </Modal>
  );
}
