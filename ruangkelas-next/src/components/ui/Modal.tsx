"use client";

import { useEffect, type ReactNode } from "react";

interface ModalProps {
  open: boolean;
  eyebrow: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ open, eyebrow, title, onClose, children }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14241c]/50 backdrop-blur-[1.5px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] bg-[#fffdf8] border border-[#dfd9c7] rounded-[18px] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#1c3529] border-b border-[#a37e50]/35 flex items-center justify-between shrink-0">
          <div>
            <p className="font-bold text-[11px] tracking-[1px] text-[#f7e49c] uppercase">{eyebrow}</p>
            <h2 className="font-bold text-[20px] text-[#f4f2e8]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-[8px] border border-[#f4f2e8]/25 bg-white/8 text-[12px] font-bold text-[#f4f2e8] hover:bg-white/15 cursor-pointer transition-colors"
          >
            Tutup
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex flex-col gap-4 custom-scrollbar">{children}</div>
      </div>
    </div>
  );
}
