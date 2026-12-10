import { useEffect, useState } from "react";
import { UsersIcon } from "lucide-react";
import { getInitials } from "../../lib/utils";

export default function Avatar({
  src,
  name,
  size = 40,
  isGroup = false,
  className = "",
}) {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [src]);

  const style = { width: size, height: size, minWidth: size };

  if (src && !broken) {
    return (
      <img
        src={src}
        alt={name || "avatar"}
        style={style}
        onError={() => setBroken(true)}
        className={`rounded-full object-cover bg-base-300 ${className}`}
      />
    );
  }

  return (
    <div
      style={style}
      className={`rounded-full bg-base-300 text-base-content/80 flex items-center justify-center font-semibold ${className}`}
    >
      {isGroup ? (
        <UsersIcon
          style={{ width: size * 0.5, height: size * 0.5 }}
        />
      ) : (
        <span style={{ fontSize: Math.max(11, size * 0.36) }}>
          {getInitials(name)}
        </span>
      )}
    </div>
  );
}
