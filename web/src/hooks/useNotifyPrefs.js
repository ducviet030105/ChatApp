import { useCallback, useEffect, useState } from "react";
import { getNotifyPrefs, setNotifyPrefs } from "../lib/notify";

/**
 * Đọc/ghi tuỳ chọn thông báo và tự đồng bộ giữa các component
 * (nút chuông ở sidebar, modal Cài đặt, ...).
 */
export default function useNotifyPrefs() {
  const [prefs, setPrefs] = useState(() => getNotifyPrefs());

  useEffect(() => {
    const sync = () => setPrefs(getNotifyPrefs());
    window.addEventListener("tami:notify-prefs", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("tami:notify-prefs", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const updatePrefs = useCallback((patch) => {
    const next = setNotifyPrefs(patch);
    setPrefs(next);
    return next;
  }, []);

  return { prefs, updatePrefs };
}
