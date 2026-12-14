import { XIcon } from "lucide-react";

export default function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  wide = false,
  inline = false,
}) {
  const header = (
    <div className="flex items-start justify-between gap-3 border-b border-white/5 p-4">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold truncate">{title}</h2>
        {subtitle && (
          <p className="mt-0.5 truncate text-[11px] text-base-content/50">
            {subtitle}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="btn btn-sm btn-circle btn-ghost shrink-0"
        aria-label="Đóng"
      >
        <XIcon className="h-4 w-4" />
      </button>
    </div>
  );

  // Dạng panel nằm cạnh khung chat (không có backdrop)
  if (inline) {
    if (!open) return null;
    return (
      <aside
        className="tami-glass tami-panel-in absolute inset-y-0 right-0 z-20 flex h-full w-[min(360px,92vw)] shrink-0 flex-col border-l border-white/10 shadow-2xl md:static md:w-[330px] lg:w-[350px]"
      >
        {header}
        <div className="tami-scroll flex-1 overflow-y-auto p-4">
          {children}
        </div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-white/5 p-3">
            {footer}
          </div>
        )}
      </aside>
    );
  }

  return (
    <dialog className={`modal ${open ? "modal-open" : ""}`}>
      <div
        className={`tami-glass modal-box border border-white/10 p-0 ${
          wide ? "max-w-2xl" : "max-w-md"
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/5 p-5 pb-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold truncate">{title}</h2>
            {subtitle && (
              <p className="text-sm text-base-content/60 mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-sm btn-circle btn-ghost shrink-0"
            aria-label="Đóng"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 max-h-[68vh] overflow-y-auto">{children}</div>

        {footer && (
          <div className="p-4 border-t border-white/5 flex justify-end gap-2">
            {footer}
          </div>
        )}
      </div>

      <form
        method="dialog"
        className="modal-backdrop bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      >
        <button tabIndex={-1}>close</button>
      </form>
    </dialog>
  );
}
