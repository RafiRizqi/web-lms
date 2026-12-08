"use client";

import type { ReactNode } from "react";

export type DashboardIconName =
  | "play"
  | "book"
  | "check"
  | "task"
  | "calendar"
  | "users"
  | "megaphone"
  | "shield"
  | "chat"
  | "plus"
  | "arrowRight"
  | "chevronRight";

const ICON_PATHS: Record<DashboardIconName, string> = {
  play: "M6.25 4.75L15.25 10L6.25 15.25V4.75Z",
  book: "M10 15.75C12.25 14.35 14.75 14.35 17 15.1V4.4C15.25 3.65 12.25 3.65 10 5.9C7.75 3.65 4.75 3.65 3 4.4V15.1C5.25 14.35 7.75 14.35 10 15.75ZM10 5.9V15.75",
  check: "M16.667 10a6.667 6.667 0 1 1-13.334 0 6.667 6.667 0 0 1 13.334 0ZM7.25 10.25l1.85 1.85 3.65-3.85",
  task: "M7.5 3.5H5.75A1.75 1.75 0 0 0 4 5.25v10.5A1.75 1.75 0 0 0 5.75 17.5h8.5A1.75 1.75 0 0 0 16 15.75V5.25A1.75 1.75 0 0 0 14.25 3.5H12.5M7.5 3.5A1.5 1.5 0 0 1 9 2h2a1.5 1.5 0 0 1 1.5 1.5M7.5 3.5A1.5 1.5 0 0 0 9 5h2a1.5 1.5 0 0 0 1.5-1.5M7.25 10h5.5M7.25 13.25h3.5",
  calendar: "M6.5 2.5v2.25M13.5 2.5v2.25M3 7.75h14M4.75 3.75h10.5A1.75 1.75 0 0 1 17 5.5v10A1.75 1.75 0 0 1 15.25 17.25H4.75A1.75 1.75 0 0 1 3 15.5v-10A1.75 1.75 0 0 1 4.75 3.75Z",
  users: "M13.25 16.5v-1.25a3 3 0 0 0-3-3H5.75a3 3 0 0 0-3 3v1.25M10.75 6.25a2.75 2.75 0 1 1-5.5 0 2.75 2.75 0 0 1 5.5 0ZM17.25 16.5v-1.15a2.75 2.75 0 0 0-2.1-2.67M13.5 3.6a2.75 2.75 0 0 1 0 5.3",
  megaphone: "M3.5 11.25h2.25l5.75 3V4.75l-5.75 3H3.5a1 1 0 0 0-1 1v1.5a1 1 0 0 0 1 1Zm2.5 0 .75 4.25M14.75 7.25a3.75 3.75 0 0 1 0 4.5",
  shield: "M10 2.5 16 5v4.5c0 4-2.55 7-6 8.25-3.45-1.25-6-4.25-6-8.25V5l6-2.5Zm-2.25 7.5 1.65 1.65 3.1-3.4",
  chat: "M4 4.5h12A1.5 1.5 0 0 1 17.5 6v6.5A1.5 1.5 0 0 1 16 14H8.25L4.5 17v-3H4A1.5 1.5 0 0 1 2.5 12.5V6A1.5 1.5 0 0 1 4 4.5Z",
  plus: "M10 4.5v11M4.5 10h11",
  arrowRight: "M4.5 10h11M11 5.5 15.5 10 11 14.5",
  chevronRight: "M7.75 5.5 12.25 10l-4.5 4.5",
};

export function DashboardIcon({
  name,
  className = "w-[18px] h-[18px]",
}: {
  name: DashboardIconName;
  className?: string;
}) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      className={`${className} shrink-0`}
      aria-hidden="true"
    >
      <path
        d={ICON_PATHS[name]}
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface PageHeaderProps {
  icon: DashboardIconName;
  title: string;
  count?: number;
  actions?: ReactNode;
}

export function DashboardPageHeader({ icon, title, count, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 w-full">
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-10 h-10 rounded-[11px] bg-[#e5efe7] text-[#214a38] flex items-center justify-center shrink-0">
          <DashboardIcon name={icon} className="w-[20px] h-[20px]" />
        </span>
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-[22px] md:text-[26px] font-bold leading-[1.2] text-[#1e2c25] truncate">{title}</h1>
          {typeof count === "number" && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#f3efe2] border border-[#dfd9c7] font-bold text-[12px] text-[#56635b] shrink-0 tabular-nums">
              {count}
            </span>
          )}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

interface SectionHeaderProps {
  icon: DashboardIconName;
  title: string;
  count?: number;
  actionLabel?: string;
  onAction?: () => void;
}

export function DashboardSectionHeader({
  icon,
  title,
  count,
  actionLabel,
  onAction,
}: SectionHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2 w-full">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-8 h-8 rounded-[9px] bg-[#e5efe7] text-[#214a38] flex items-center justify-center shrink-0">
          <DashboardIcon name={icon} className="w-[17px] h-[17px]" />
        </span>
        <h2 className="text-[17px] md:text-[18px] font-bold text-[#1e2c25] truncate">{title}</h2>
        {typeof count === "number" && (
          <span className="px-2 py-0.5 rounded-full bg-[#f3efe2] border border-[#dfd9c7] font-bold text-[11px] text-[#56635b] shrink-0">
            {count}
          </span>
        )}
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex items-center gap-1 font-bold text-[12px] text-[#214a38] hover:underline shrink-0 cursor-pointer"
        >
          <span>{actionLabel}</span>
          <DashboardIcon name="arrowRight" className="w-[14px] h-[14px]" />
        </button>
      )}
    </div>
  );
}

interface StatCardProps {
  icon: DashboardIconName;
  iconBg: string;
  iconColor: string;
  value: number;
  label: string;
  onClick: () => void;
}

export function DashboardStatCard({
  icon,
  iconBg,
  iconColor,
  value,
  label,
  onClick,
}: StatCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="bg-[#fffdf8] border border-[#dfd9c7] hover:border-[#214a38]/50 rounded-[14px] px-3 py-3 md:px-4 md:py-3.5 flex items-center gap-2.5 md:gap-3.5 transition-colors text-left cursor-pointer group min-w-0"
    >
      <span
        className="w-9 h-9 md:w-10 md:h-10 rounded-[10px] flex items-center justify-center shrink-0"
        style={{ backgroundColor: iconBg, color: iconColor }}
      >
        <DashboardIcon name={icon} className="w-[18px] h-[18px]" />
      </span>
      <div className="flex-1 min-w-0 leading-[1.2]">
        <p className="font-bold text-[19px] md:text-[22px] text-[#1e2c25] tabular-nums">{value}</p>
        <p className="font-semibold text-[11px] md:text-[12px] text-[#56635b] truncate mt-0.5">{label}</p>
      </div>
      <span className="hidden sm:flex text-[#56635b]/60 group-hover:text-[#214a38] group-hover:translate-x-0.5 transition-all shrink-0">
        <DashboardIcon name="chevronRight" className="w-[16px] h-[16px]" />
      </span>
    </button>
  );
}
