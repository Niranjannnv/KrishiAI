import React, { useEffect, useRef } from "react";

/** Covers the whole screen. The browser keeps the keyboard inside it, and Esc or the back gesture closes it. */
export default function FullScreen({ label, onClose, className = "", children }) {
  const dialog = useRef(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el.open) el.showModal();
    return () => el.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={`full-screen ${className}`}
    >
      {children}
    </dialog>
  );
}
