"use client";

export interface ToastItem {
  id: number;
  message: string;
}

export function ToastStack({ items }: { items: ToastItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="fixed bottom-[86px] md:bottom-6 right-4 md:right-6 z-50 flex flex-col gap-2 pointer-events-none">
      {items.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto bg-[#1c3529] text-[#f4f2e8] text-[13px] font-medium px-4 py-3 rounded-[12px] shadow-lg border border-[#f7e49c]/35 flex items-center gap-2 fade-in"
        >
          <span className="w-2 h-2 rounded-full bg-[#f7e49c] shrink-0" />
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
