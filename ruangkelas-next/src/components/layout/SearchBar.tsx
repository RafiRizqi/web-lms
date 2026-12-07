"use client";

import { useEffect, useRef } from "react";
import type { BootstrapPayload } from "@/types/lms";

export interface SearchHit {
  key: string;
  label: string;
  sub?: string;
  badge: string;
  badgeCls: string;
  onClick: () => void;
}

interface Props {
  data: BootstrapPayload;
  query: string;
  open: boolean;
  onChange: (val: string) => void;
  onOpenChange: (open: boolean) => void;
  onSelectAdminUser: (userId: number) => void;
  onSelectAdminCourse: (courseId: string) => void;
  onSelectGuruClass: (classId: string) => void;
  onSelectGuruTask: (taskId: string) => void;
  onSelectSiswaCourse: (courseId: string) => void;
  onSelectSiswaLesson: (courseId: string, lessonId: string, isLocked?: boolean) => void;
}

export function SearchBar({
  data,
  query,
  open,
  onChange,
  onOpenChange,
  onSelectAdminUser,
  onSelectAdminCourse,
  onSelectGuruClass,
  onSelectGuruTask,
  onSelectSiswaCourse,
  onSelectSiswaLesson,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        onOpenChange(false);
      }
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, [onOpenChange]);

  const placeholder =
    data.user.role === "admin"
      ? "Cari pengguna atau kelas"
      : data.user.role === "guru"
      ? "Cari kelas atau tugas"
      : "Cari kelas atau materi";

  const q = query.trim().toLowerCase();
  const hits: SearchHit[] = [];

  if (q) {
    if (data.user.role === "admin" && "users" in data) {
      data.users
        .filter((u) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.role.includes(q))
        .slice(0, 4)
        .forEach((u) =>
          hits.push({
            key: `u-${u.id}`,
            label: u.fullName,
            sub: u.email,
            badge: u.role.toUpperCase(),
            badgeCls: "text-[#214a38]",
            onClick: () => {
              onOpenChange(false);
              onSelectAdminUser(u.id);
            },
          })
        );
      data.courses
        .filter((c) => c.title.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((c) =>
          hits.push({
            key: `c-${c.id}`,
            label: c.title,
            badge: "Kelas",
            badgeCls: "text-[#214a38]",
            onClick: () => {
              onOpenChange(false);
              onSelectAdminCourse(c.id);
            },
          })
        );
    } else if (data.user.role === "guru" && "classes" in data) {
      data.classes
        .filter((c) => c.title.toLowerCase().includes(q))
        .forEach((c) =>
          hits.push({
            key: `gc-${c.id}`,
            label: c.title,
            badge: "Kelas",
            badgeCls: "text-[#214a38]",
            onClick: () => {
              onOpenChange(false);
              onSelectGuruClass(c.id);
            },
          })
        );
      data.gradingQueue
        .filter((t) => t.title.toLowerCase().includes(q))
        .forEach((t) =>
          hits.push({
            key: `gt-${t.id}`,
            label: t.title,
            badge: "Penilaian",
            badgeCls: "text-[#8a541e]",
            onClick: () => {
              onOpenChange(false);
              onSelectGuruTask(t.id);
            },
          })
        );
    } else if ("notes" in data) {
      data.courses
        .filter((c) => c.title.toLowerCase().includes(q))
        .forEach((c) =>
          hits.push({
            key: `sc-${c.id}`,
            label: c.title,
            badge: "Kelas",
            badgeCls: "text-[#214a38]",
            onClick: () => {
              onOpenChange(false);
              onSelectSiswaCourse(c.id);
            },
          })
        );
      data.courses.forEach((c) => {
        c.modules.forEach((m) => {
          m.lessons.forEach((l) => {
            if (l.title.toLowerCase().includes(q) || m.title.toLowerCase().includes(q)) {
              hits.push({
                key: `sl-${l.id}`,
                label: l.title,
                sub: `${c.title} · ${m.title}`,
                badge: l.isLocked ? "🔒 Pelajaran" : "Pelajaran",
                badgeCls: l.isLocked ? "text-[#8a541e]" : "text-[#56635b]",
                onClick: () => {
                  onOpenChange(false);
                  onSelectSiswaLesson(c.id, l.id, l.isLocked);
                },
              });
            }
          });
        });
      });
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <div className="bg-[#f3efe2] border border-[#dfd9c7] rounded-[10px] px-[13px] py-[9px] w-[232px] flex items-center gap-[8px] focus-within:border-[#214a38] transition-colors">
        <img src="/assets/ikon-search-sm.svg" width={17} height={17} className="svg-exact w-[17px] h-[17px] shrink-0" alt="" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            onChange(e.target.value);
            onOpenChange(Boolean(e.target.value.trim()));
          }}
          onFocus={() => {
            if (query.trim()) onOpenChange(true);
          }}
          placeholder={placeholder}
          className="bg-transparent w-full text-[13px] leading-[1.25] text-[#1e2c25] placeholder-[#56635b] focus:outline-none"
        />
      </div>

      {open && q && (
        <div className="absolute right-0 mt-2 w-[320px] bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] shadow-lg overflow-hidden z-40">
          {hits.length > 0 ? (
            <div className="max-h-[300px] overflow-y-auto divide-y divide-[#dfd9c7]">
              {hits.map((h) => (
                <button
                  key={h.key}
                  type="button"
                  onClick={h.onClick}
                  className="w-full text-left px-4 py-3 hover:bg-[#f3efe2] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-[#1e2c25] truncate">{h.label}</p>
                    {h.sub && <p className="text-[11px] text-[#56635b] truncate">{h.sub}</p>}
                  </div>
                  <span className={`text-[11px] font-semibold shrink-0 ${h.badgeCls}`}>{h.badge}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="p-4 text-[12px] text-[#56635b]">
              Tidak ditemukan hasil untuk &quot;<strong>{query}</strong>&quot;.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
