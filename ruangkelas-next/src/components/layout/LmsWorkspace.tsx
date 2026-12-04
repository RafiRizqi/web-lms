"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import { AccountPopover } from "@/components/layout/AccountPopover";
import { HelpModal } from "@/components/layout/HelpModal";
import { getNotifications, NotificationPopover, type NotifItem } from "@/components/layout/NotificationPopover";
import { SearchBar } from "@/components/layout/SearchBar";
import { ToastStack, type ToastItem } from "@/components/ui/Toast";
import { SiswaDasbor } from "@/components/siswa/SiswaDasbor";
import { SiswaKelas } from "@/components/siswa/SiswaKelas";
import { SiswaMateri } from "@/components/siswa/SiswaMateri";
import { SiswaTugas } from "@/components/siswa/SiswaTugas";
import { SiswaJadwal } from "@/components/siswa/SiswaJadwal";
import { GuruDasbor } from "@/components/guru/GuruDasbor";
import { GuruKelas } from "@/components/guru/GuruKelas";
import { GuruPenilaian } from "@/components/guru/GuruPenilaian";
import { GuruJadwal } from "@/components/guru/GuruJadwal";
import { GuruModuleModal, GuruScheduleModal, GuruTaskModal } from "@/components/guru/GuruModals";
import { AdminDasbor } from "@/components/admin/AdminDasbor";
import { AdminUsers } from "@/components/admin/AdminUsers";
import { AdminCourses } from "@/components/admin/AdminCourses";
import { AdminAktivitas } from "@/components/admin/AdminAktivitas";
import { AdminCourseModal, AdminModuleModal, AdminUserModal } from "@/components/admin/AdminModals";
import type { ActiveView, AdminBootstrap, BootstrapPayload, GuruBootstrap, SiswaBootstrap } from "@/types/lms";

const NAV_ITEMS: { key: Exclude<ActiveView, "materi">; icon: string }[] = [
  { key: "dasbor", icon: "/assets/ikon-home.svg" },
  { key: "kelas", icon: "/assets/ikon-book-nav.svg" },
  { key: "tugas", icon: "/assets/ikon-clipboard.svg" },
  { key: "jadwal", icon: "/assets/ikon-calendar.svg" },
];

export function LmsWorkspace({ initialData }: { initialData: BootstrapPayload }) {
  const router = useRouter();
  const [data, setData] = useState<BootstrapPayload>(initialData);
  const [activeView, setActiveView] = useState<ActiveView>("dasbor");

  // Siswa state
  const [activeCourseId, setActiveCourseId] = useState<string | null>(
    "notes" in initialData ? initialData.courses[0]?.id ?? null : null
  );
  const [activeModuleId, setActiveModuleId] = useState<string | null>(
    "notes" in initialData
      ? initialData.courses[0]?.lastModuleId ?? initialData.courses[0]?.modules[0]?.id ?? null
      : null
  );
  const [kelasTab, setKelasTab] = useState<"aktif" | "selesai">("aktif");
  const [activeAssignmentId, setActiveAssignmentId] = useState<string | null>(null);

  // Guru state
  const [guruClassId, setGuruClassId] = useState<string | null>(
    "classes" in initialData ? initialData.classes[0]?.id ?? null : null
  );
  const [guruTaskId, setGuruTaskId] = useState<string | null>(
    "gradingQueue" in initialData ? initialData.gradingQueue[0]?.id ?? null : null
  );
  const [guruTaskModal, setGuruTaskModal] = useState<{ open: boolean; editId: string | null }>({ open: false, editId: null });
  const [guruScheduleModalOpen, setGuruScheduleModalOpen] = useState(false);
  const [guruModuleModal, setGuruModuleModal] = useState<{ open: boolean; courseId: string; moduleId: string | null }>({
    open: false,
    courseId: "",
    moduleId: null,
  });

  // Admin state
  const [adminCourseId, setAdminCourseId] = useState<string | null>(
    "stats" in initialData ? initialData.courses[0]?.id ?? null : null
  );
  const [adminUserModal, setAdminUserModal] = useState<{ open: boolean; userId: number | null }>({ open: false, userId: null });
  const [adminCourseModal, setAdminCourseModal] = useState<{ open: boolean; courseId: string | null }>({ open: false, courseId: null });
  const [adminModuleModal, setAdminModuleModal] = useState<{ open: boolean; courseId: string; moduleId: string | null }>({
    open: false,
    courseId: "",
    moduleId: null,
  });

  // Chrome UI state
  const [popover, setPopover] = useState<"notifications" | "account" | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [realtimeLive, setRealtimeLive] = useState(false);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const next = await apiFetch<BootstrapPayload>("/api/bootstrap");
      setData(next);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/login");
        router.refresh();
      }
    }
  }, [router]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPopover(null);
        setSearchOpen(false);
        setMobileSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const es = new EventSource("/api/events");

    const scheduleRefresh = () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        refreshBootstrap();
      }, 150);
    };

    es.addEventListener("connected", () => {
      setRealtimeLive(true);
    });

    es.addEventListener("update", () => {
      scheduleRefresh();
    });

    es.onopen = () => {
      setRealtimeLive(true);
    };

    es.onerror = () => {
      setRealtimeLive(false);
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshBootstrap();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      document.removeEventListener("visibilitychange", onVisibility);
      es.close();
    };
  }, [refreshBootstrap]);

  async function handleLogout() {
    setPopover(null);
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors on logout
    }
    router.push("/login");
    router.refresh();
  }

  function navigateTo(view: ActiveView) {
    setActiveView(view);
    setPopover(null);
    setSearchOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSiswaOpenCourse(courseId: string) {
    if (!("notes" in data)) return;
    const course = data.courses.find((c) => c.id === courseId);
    if (!course) return;
    setActiveCourseId(courseId);
    setActiveModuleId(course.lastModuleId ?? course.modules[0]?.id ?? null);
    navigateTo("materi");
  }

  function handleSiswaSelectModule(courseId: string, moduleId: string) {
    setActiveCourseId(courseId);
    setActiveModuleId(moduleId);
    setActiveView("materi");
    setMobileSearchOpen(false);
    apiFetch(`/api/student/modules/${encodeURIComponent(moduleId)}/active`, { method: "POST" }).catch(() => {});
  }

  function handleNotifSelect(item: NotifItem) {
    setPopover(null);
    if (data.user.role === "guru" && item.view === "tugas" && item.targetId) {
      setGuruTaskId(item.targetId);
    } else if (data.user.role === "siswa" && item.view === "tugas" && item.targetId) {
      setActiveAssignmentId(item.targetId);
    }
    navigateTo(item.view);
  }

  const isAdmin = data.user.role === "admin";
  const isGuru = data.user.role === "guru";
  const effectiveTab = !isAdmin && !isGuru && activeView === "materi" ? "kelas" : activeView;

  const navLabels: Record<Exclude<ActiveView, "materi">, string> = isAdmin
    ? { dasbor: "Dasbor", kelas: "Pengguna", tugas: "Kelas", jadwal: "Aktivitas" }
    : isGuru
    ? { dasbor: "Dasbor", kelas: "Kelas", tugas: "Penilaian", jadwal: "Jadwal" }
    : { dasbor: "Dasbor", kelas: "Kelas saya", tugas: "Tugas", jadwal: "Jadwal" };

  const roleBadgeLabel = isAdmin ? "Admin" : isGuru ? "Guru" : "Siswa";
  const roleBadgeCls = isAdmin
    ? "bg-[#104339] text-[#e3f58e]"
    : isGuru
    ? "bg-[#ddf1e9] text-[#11614f]"
    : "bg-[#e9eaf8] text-[#493e91]";

  const notifications = getNotifications(data);
  const activeSiswaCourse = "notes" in data ? data.courses.find((c) => c.id === activeCourseId) ?? data.courses[0] : null;

  return (
    <div className="min-h-screen flex items-start w-full bg-[#f6f8f9] overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:justify-between w-[224px] shrink-0 bg-white border-r border-[#dde8e4] px-[16px] py-[24px] sticky top-0 h-screen custom-scrollbar overflow-y-auto">
        <div className="flex flex-col gap-[30px] w-full">
          <div className="px-[6px]">
            <button type="button" onClick={() => navigateTo("dasbor")} className="flex items-center gap-[10px] w-full text-left cursor-pointer">
              <span className="bg-[#11614f] rounded-[10px] p-[7px] flex items-center justify-center shrink-0">
                <img src="/assets/ikon-book-brand.svg" width={19} height={19} className="svg-exact w-[19px] h-[19px]" alt="" />
              </span>
              <span className="font-bold text-[19px] leading-[1.25] text-[#142c2b] whitespace-nowrap">Ruangkelas</span>
            </button>
          </div>

          <nav className="flex flex-col gap-[8px] w-full" aria-label="Menu utama">
            <p className="font-semibold text-[10px] tracking-[1px] leading-[1.25] text-[#526965] uppercase px-[6px] mb-[2px]">
              {isAdmin ? "PANEL ADMIN" : isGuru ? "RUANG MENGAJAR" : "RUANG BELAJAR"}
            </p>
            {NAV_ITEMS.map((item) => {
              const active = effectiveTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigateTo(item.key)}
                  className={`w-full flex items-center gap-[12px] p-[12px] rounded-[10px] text-[14px] leading-[1.25] transition-colors text-left cursor-pointer ${
                    active ? "bg-[#ddf1e9] text-[#11614f] font-semibold" : "text-[#526965] font-medium hover:bg-[#f6f8f9]"
                  }`}
                >
                  <img src={item.icon} width={20} height={20} className="svg-exact w-[20px] h-[20px] shrink-0" alt="" />
                  <span>{navLabels[item.key]}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-2 w-full">
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="w-full flex items-center gap-[10px] p-[12px] rounded-[10px] border border-[#dde8e4] bg-white hover:bg-[#f7faf9] transition-colors text-left cursor-pointer"
          >
            <img src="/assets/ikon-help.svg" width={20} height={20} className="svg-exact w-[20px] h-[20px] shrink-0" alt="" />
            <span className="font-medium text-[13px] leading-[1.25] text-[#142c2b]">Pusat bantuan</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-[10px] p-[12px] rounded-[10px] border border-[#dde8e4] bg-white hover:bg-rose-50 hover:border-rose-200 transition-colors text-left text-rose-700 cursor-pointer"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="w-[20px] h-[20px] shrink-0" aria-hidden="true">
              <path
                d="M7.5 17.5H4.167A1.667 1.667 0 0 1 2.5 15.833V4.167A1.667 1.667 0 0 1 4.167 2.5H7.5M13.333 14.167L17.5 10l-4.167-4.167M17.5 10H7.5"
                stroke="currentColor"
                strokeWidth="1.65"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="font-semibold text-[13px] leading-[1.25]">Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col pb-[88px] md:pb-0">
        <header className="bg-white border-b border-[#dde8e4] sticky top-0 z-20 w-full">
          {/* Desktop Topbar */}
          <div className="hidden lg:flex items-center justify-between gap-[12px] px-[36px] py-[16px]">
            <div className="min-w-0 flex items-center gap-[18px]">
              <p className="font-medium text-[14px] leading-[1.25] text-[#526965] truncate">
                {isAdmin ? (
                  <>Ruang admin &nbsp;/&nbsp; {navLabels[effectiveTab as Exclude<ActiveView, "materi">]}</>
                ) : isGuru ? (
                  <>Ruang mengajar &nbsp;/&nbsp; {navLabels[effectiveTab as Exclude<ActiveView, "materi">]}</>
                ) : activeView === "materi" ? (
                  <>
                    Ruang belajar &nbsp;/&nbsp;{" "}
                    <button type="button" onClick={() => navigateTo("kelas")} className="hover:text-[#11614f] cursor-pointer">
                      Kelas saya
                    </button>{" "}
                    &nbsp;/&nbsp; <span className="text-[#142c2b]">{activeSiswaCourse?.title ?? "Materi"}</span>
                  </>
                ) : (
                  <>Ruang belajar &nbsp;/&nbsp; {navLabels[effectiveTab as Exclude<ActiveView, "materi">]}</>
                )}
              </p>
              <span className={`px-[8px] py-[5px] rounded-[6px] font-bold text-[11px] leading-[1.25] shrink-0 ${roleBadgeCls}`}>
                {roleBadgeLabel}
              </span>
              <span
                title={realtimeLive ? "Sinkronisasi realtime aktif" : "Menghubungkan ulang..."}
                className="inline-flex items-center gap-[5px] px-[8px] py-[4px] rounded-full border border-[#dde8e4] bg-[#f7faf9] text-[10px] font-semibold text-[#526965] shrink-0"
              >
                <span
                  className={`w-[6px] h-[6px] rounded-full ${
                    realtimeLive ? "bg-emerald-500 animate-pulse" : "bg-amber-400"
                  }`}
                />
                <span>{realtimeLive ? "Live" : "Sync..."}</span>
              </span>
            </div>

            <div className="flex items-center gap-[10px] shrink-0">
              <SearchBar
                data={data}
                query={searchQuery}
                open={searchOpen}
                onChange={setSearchQuery}
                onOpenChange={setSearchOpen}
                onSelectAdminUser={(id) => setAdminUserModal({ open: true, userId: id })}
                onSelectAdminCourse={(id) => {
                  setAdminCourseId(id);
                  navigateTo("tugas");
                }}
                onSelectGuruClass={(id) => {
                  setGuruClassId(id);
                  navigateTo("kelas");
                }}
                onSelectGuruTask={(id) => {
                  setGuruTaskId(id);
                  navigateTo("tugas");
                }}
                onSelectSiswaCourse={handleSiswaOpenCourse}
                onSelectSiswaModule={handleSiswaSelectModule}
              />

              <button
                type="button"
                aria-label="Notifikasi"
                onClick={() => setPopover((p) => (p === "notifications" ? null : "notifications"))}
                className="relative bg-white border border-[#dde8e4] rounded-[12px] p-[10px] hover:bg-[#f7faf9] transition-colors cursor-pointer"
              >
                <img src="/assets/ikon-bell.svg" width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
                {notifications.length > 0 && (
                  <span className="absolute top-[8px] right-[8px] w-[7px] h-[7px] rounded-full bg-[#11614f]" />
                )}
              </button>

              <button
                type="button"
                aria-label="Akun"
                onClick={() => setPopover((p) => (p === "account" ? null : "account"))}
                className="bg-white border border-[#dde8e4] rounded-[12px] p-[10px] hover:bg-[#f7faf9] transition-colors cursor-pointer"
              >
                <img src="/assets/ikon-user.svg" width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="bg-white border border-[#dde8e4] rounded-[12px] px-[12px] py-[9px] hover:bg-rose-50 hover:border-rose-200 text-rose-700 font-bold text-[12px] flex items-center gap-[6px] transition-colors cursor-pointer"
              >
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" className="w-[16px] h-[16px] shrink-0" aria-hidden="true">
                  <path
                    d="M7.5 17.5H4.167A1.667 1.667 0 0 1 2.5 15.833V4.167A1.667 1.667 0 0 1 4.167 2.5H7.5M13.333 14.167L17.5 10l-4.167-4.167M17.5 10H7.5"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Keluar</span>
              </button>
            </div>
          </div>

          {/* Mobile & Tablet Topbar */}
          <div className="flex lg:hidden items-center justify-between gap-[8px] px-[14px] py-[12px] md:px-[28px] md:py-[16px]">
            <div className="flex items-center gap-[14px] min-w-0">
              <div className="flex items-center gap-[6px] md:gap-[9px] min-w-0">
                <button type="button" onClick={() => navigateTo("dasbor")} className="flex items-center gap-[7px] md:gap-[9px] shrink-0 text-left cursor-pointer">
                  <span className="bg-[#11614f] rounded-[9px] p-[6px] md:p-[7px] flex items-center justify-center shrink-0">
                    <img src="/assets/ikon-book-brand.svg" width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
                  </span>
                  <span className="font-bold text-[17px] md:text-[19px] leading-[1.25] text-[#142c2b] whitespace-nowrap">Ruangkelas</span>
                </button>
                <span className={`inline-flex items-center gap-[5px] px-[7px] py-[4px] rounded-[6px] font-bold text-[10px] md:text-[11px] leading-[1.25] shrink-0 ${roleBadgeCls}`}>
                  <span
                    className={`w-[5px] h-[5px] rounded-full shrink-0 ${
                      realtimeLive ? "bg-emerald-500 animate-pulse" : "bg-amber-400"
                    }`}
                  />
                  <span>{roleBadgeLabel}</span>
                </span>
              </div>

              <nav className="hidden md:flex items-center gap-[5px]" aria-label="Menu tablet">
                {NAV_ITEMS.map((item) => {
                  const active = effectiveTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => navigateTo(item.key)}
                      className={`px-[10px] py-[8px] rounded-[8px] text-[13px] leading-[1.25] whitespace-nowrap cursor-pointer ${
                        active ? "bg-[#ddf1e9] text-[#11614f] font-semibold" : "text-[#526965] font-medium hover:bg-[#f6f8f9]"
                      }`}
                    >
                      {navLabels[item.key]}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="flex items-center gap-[6px] sm:gap-[8px] md:gap-[10px] shrink-0">
              <button
                type="button"
                aria-label="Cari"
                onClick={() => setMobileSearchOpen((v) => !v)}
                className="bg-white border border-[#dde8e4] rounded-[10px] sm:rounded-[12px] p-[8px] sm:p-[10px] hover:bg-[#f7faf9] transition-colors cursor-pointer"
              >
                <img src="/assets/ikon-search-btn.svg" width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
              </button>
              <button
                type="button"
                aria-label="Notifikasi"
                onClick={() => setPopover((p) => (p === "notifications" ? null : "notifications"))}
                className="relative bg-white border border-[#dde8e4] rounded-[10px] sm:rounded-[12px] p-[8px] sm:p-[10px] hover:bg-[#f7faf9] transition-colors cursor-pointer"
              >
                <img src="/assets/ikon-bell.svg" width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
                {notifications.length > 0 && (
                  <span className="absolute top-[7px] right-[7px] w-[7px] h-[7px] rounded-full bg-[#11614f]" />
                )}
              </button>
              <button
                type="button"
                aria-label="Akun"
                onClick={() => setPopover((p) => (p === "account" ? null : "account"))}
                className="bg-white border border-[#dde8e4] rounded-[10px] sm:rounded-[12px] p-[8px] sm:p-[10px] hover:bg-[#f7faf9] transition-colors cursor-pointer"
              >
                <img src="/assets/ikon-user.svg" width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
              </button>
              <button
                type="button"
                aria-label="Keluar"
                onClick={handleLogout}
                className="hidden sm:flex bg-white border border-[#dde8e4] rounded-[12px] p-[10px] hover:bg-rose-50 hover:border-rose-200 text-rose-700 transition-colors cursor-pointer"
              >
                <svg width="18" height="18" viewBox="0 0 20 20" fill="none" className="w-[18px] h-[18px]" aria-hidden="true">
                  <path
                    d="M7.5 17.5H4.167A1.667 1.667 0 0 1 2.5 15.833V4.167A1.667 1.667 0 0 1 4.167 2.5H7.5M13.333 14.167L17.5 10l-4.167-4.167M17.5 10H7.5"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>

          {mobileSearchOpen && (
            <div className="lg:hidden px-[16px] md:px-[28px] pb-[14px]">
              <SearchBar
                data={data}
                query={searchQuery}
                open={searchOpen}
                onChange={setSearchQuery}
                onOpenChange={setSearchOpen}
                onSelectAdminUser={(id) => {
                  setMobileSearchOpen(false);
                  setAdminUserModal({ open: true, userId: id });
                }}
                onSelectAdminCourse={(id) => {
                  setMobileSearchOpen(false);
                  setAdminCourseId(id);
                  navigateTo("tugas");
                }}
                onSelectGuruClass={(id) => {
                  setMobileSearchOpen(false);
                  setGuruClassId(id);
                  navigateTo("kelas");
                }}
                onSelectGuruTask={(id) => {
                  setMobileSearchOpen(false);
                  setGuruTaskId(id);
                  navigateTo("tugas");
                }}
                onSelectSiswaCourse={(id) => {
                  setMobileSearchOpen(false);
                  handleSiswaOpenCourse(id);
                }}
                onSelectSiswaModule={handleSiswaSelectModule}
              />
            </div>
          )}
        </header>

        {/* Role Views */}
        <main className="w-full">
          {isAdmin && (
            <>
              {activeView === "dasbor" && (
                <AdminDasbor
                  data={data as AdminBootstrap}
                  onNavigate={navigateTo}
                  onOpenUserModal={(id) => setAdminUserModal({ open: true, userId: id })}
                  onOpenCourseModal={(id) => {
                    const teachers = (data as AdminBootstrap).users.filter((u) => u.role === "guru");
                    if (teachers.length === 0) {
                      showToast("Buat minimal 1 akun Guru terlebih dahulu sebelum membuat kelas.");
                      return;
                    }
                    setAdminCourseModal({ open: true, courseId: id });
                  }}
                  onSelectCourse={(id) => {
                    setAdminCourseId(id);
                    navigateTo("tugas");
                  }}
                />
              )}
              {activeView === "kelas" && (
                <AdminUsers
                  data={data as AdminBootstrap}
                  onOpenUserModal={(id) => setAdminUserModal({ open: true, userId: id })}
                  onRefresh={refreshBootstrap}
                  onToast={showToast}
                />
              )}
              {activeView === "tugas" && (
                <AdminCourses
                  data={data as AdminBootstrap}
                  selectedCourseId={adminCourseId}
                  onSelectCourse={setAdminCourseId}
                  onOpenCourseModal={(id) => {
                    const teachers = (data as AdminBootstrap).users.filter((u) => u.role === "guru");
                    if (teachers.length === 0) {
                      showToast("Buat minimal 1 akun Guru terlebih dahulu sebelum membuat kelas.");
                      return;
                    }
                    setAdminCourseModal({ open: true, courseId: id });
                  }}
                  onOpenModuleModal={(cId, mId) => setAdminModuleModal({ open: true, courseId: cId, moduleId: mId })}
                  onRefresh={refreshBootstrap}
                  onToast={showToast}
                />
              )}
              {activeView === "jadwal" && (
                <AdminAktivitas
                  data={data as AdminBootstrap}
                  onRefresh={refreshBootstrap}
                  onResetComplete={() => {
                    router.push("/login");
                    router.refresh();
                  }}
                  onToast={showToast}
                />
              )}
            </>
          )}

          {isGuru && (
            <>
              {activeView === "dasbor" && (
                <GuruDasbor
                  data={data as GuruBootstrap}
                  onNavigate={navigateTo}
                  onOpenClass={(id) => {
                    setGuruClassId(id);
                    navigateTo("kelas");
                  }}
                  onOpenTask={(id) => {
                    setGuruTaskId(id);
                    navigateTo("tugas");
                  }}
                  onCreateTask={() => {
                    if ((data as GuruBootstrap).classes.length === 0) {
                      showToast("Anda belum ditugaskan ke kelas mana pun. Hubungi Admin.");
                      return;
                    }
                    setGuruTaskModal({ open: true, editId: null });
                  }}
                />
              )}
              {activeView === "kelas" && (
                <GuruKelas
                  data={data as GuruBootstrap}
                  selectedClassId={guruClassId}
                  onSelectClass={setGuruClassId}
                  onCreateTask={() => setGuruTaskModal({ open: true, editId: null })}
                  onEditTask={(id) => setGuruTaskModal({ open: true, editId: id })}
                  onOpenTaskGrading={(id) => {
                    setGuruTaskId(id);
                    navigateTo("tugas");
                  }}
                  onOpenModuleModal={(cId, mId) => setGuruModuleModal({ open: true, courseId: cId, moduleId: mId })}
                  onRefresh={refreshBootstrap}
                  onToast={showToast}
                />
              )}
              {activeView === "tugas" && (
                <GuruPenilaian
                  data={data as GuruBootstrap}
                  selectedTaskId={guruTaskId}
                  onSelectTask={setGuruTaskId}
                  onCreateTask={() => {
                    if ((data as GuruBootstrap).classes.length === 0) {
                      showToast("Anda belum ditugaskan ke kelas mana pun. Hubungi Admin.");
                      return;
                    }
                    setGuruTaskModal({ open: true, editId: null });
                  }}
                  onEditTask={(id) => setGuruTaskModal({ open: true, editId: id })}
                  onRefresh={refreshBootstrap}
                  onToast={showToast}
                />
              )}
              {activeView === "jadwal" && (
                <GuruJadwal
                  data={data as GuruBootstrap}
                  onOpenClass={(id) => {
                    setGuruClassId(id);
                    navigateTo("kelas");
                  }}
                  onCreateSchedule={() => {
                    if ((data as GuruBootstrap).classes.length === 0) {
                      showToast("Anda belum ditugaskan ke kelas mana pun. Hubungi Admin.");
                      return;
                    }
                    setGuruScheduleModalOpen(true);
                  }}
                  onRefresh={refreshBootstrap}
                  onToast={showToast}
                />
              )}
            </>
          )}

          {!isAdmin && !isGuru && (
            <>
              {activeView === "dasbor" && (
                <SiswaDasbor
                  data={data as SiswaBootstrap}
                  activeCourseId={activeCourseId}
                  onOpenCourse={handleSiswaOpenCourse}
                  onOpenKelasTab={(tab) => {
                    setKelasTab(tab);
                    navigateTo("kelas");
                  }}
                  onNavigate={navigateTo}
                />
              )}
              {activeView === "kelas" && (
                <SiswaKelas
                  data={data as SiswaBootstrap}
                  tab={kelasTab}
                  onChangeTab={setKelasTab}
                  onOpenCourse={handleSiswaOpenCourse}
                />
              )}
              {activeView === "materi" && (
                <SiswaMateri
                  data={data as SiswaBootstrap}
                  activeCourseId={activeCourseId}
                  activeModuleId={activeModuleId}
                  onSelectModule={handleSiswaSelectModule}
                  onBack={() => navigateTo("kelas")}
                  onRefresh={refreshBootstrap}
                  onToast={showToast}
                />
              )}
              {activeView === "tugas" && (
                <SiswaTugas
                  data={data as SiswaBootstrap}
                  activeAssignmentId={activeAssignmentId}
                  onSelectAssignment={setActiveAssignmentId}
                  onRefresh={refreshBootstrap}
                  onToast={showToast}
                />
              )}
              {activeView === "jadwal" && (
                <SiswaJadwal data={data as SiswaBootstrap} onOpenCourse={handleSiswaOpenCourse} />
              )}
            </>
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#dde8e4] px-[12px] pt-[8px] pb-[max(10px,env(safe-area-inset-bottom))] flex gap-[4px]" aria-label="Navigasi bawah">
        {NAV_ITEMS.map((item) => {
          const active = effectiveTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => navigateTo(item.key)}
              className={`flex-1 min-w-0 flex flex-col items-center gap-[4px] px-[2px] py-[7px] rounded-[12px] text-[10px] leading-[1.25] cursor-pointer ${
                active ? "bg-[#ddf1e9] text-[#11614f] font-bold" : "text-[#526965] font-medium"
              }`}
            >
              <img src={item.icon} width={20} height={20} className="svg-exact w-[20px] h-[20px]" alt="" />
              <span>{navLabels[item.key]}</span>
            </button>
          );
        })}
      </nav>

      {/* Popover Backdrop + Panel */}
      {popover && (
        <div className="fixed inset-0 z-50" onClick={() => setPopover(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-[16px] md:right-[28px] lg:right-[36px] top-[68px] w-[calc(100vw-32px)] max-w-[340px] bg-white border border-[#dde8e4] rounded-[14px] shadow-xl overflow-hidden fade-in"
          >
            {popover === "notifications" ? (
              <NotificationPopover items={notifications} onSelect={handleNotifSelect} />
            ) : (
              <AccountPopover
                user={data.user}
                onRefresh={refreshBootstrap}
                onOpenHelp={() => setHelpOpen(true)}
                onLogout={handleLogout}
                onClose={() => setPopover(null)}
                onToast={showToast}
              />
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />

      {isGuru && (
        <>
          <GuruTaskModal
            open={guruTaskModal.open}
            classes={(data as GuruBootstrap).classes}
            existing={
              guruTaskModal.editId
                ? (data as GuruBootstrap).gradingQueue.find((t) => t.id === guruTaskModal.editId) ?? null
                : null
            }
            onClose={() => setGuruTaskModal({ open: false, editId: null })}
            onSaved={async (newId) => {
              if (newId) setGuruTaskId(newId);
              await refreshBootstrap();
            }}
            onToast={showToast}
          />
          <GuruScheduleModal
            open={guruScheduleModalOpen}
            classes={(data as GuruBootstrap).classes}
            onClose={() => setGuruScheduleModalOpen(false)}
            onSaved={refreshBootstrap}
            onToast={showToast}
          />
          <GuruModuleModal
            open={guruModuleModal.open}
            courseId={guruModuleModal.courseId}
            existing={
              guruModuleModal.moduleId
                ? (data as GuruBootstrap).classes
                    .find((c) => c.id === guruModuleModal.courseId)
                    ?.modules.find((m) => m.id === guruModuleModal.moduleId) ?? null
                : null
            }
            onClose={() => setGuruModuleModal({ open: false, courseId: "", moduleId: null })}
            onSaved={refreshBootstrap}
            onToast={showToast}
          />
        </>
      )}

      {isAdmin && (
        <>
          <AdminUserModal
            open={adminUserModal.open}
            existing={
              adminUserModal.userId
                ? (data as AdminBootstrap).users.find((u) => u.id === adminUserModal.userId) ?? null
                : null
            }
            onClose={() => setAdminUserModal({ open: false, userId: null })}
            onSaved={refreshBootstrap}
            onToast={showToast}
          />
          <AdminCourseModal
            open={adminCourseModal.open}
            teachers={(data as AdminBootstrap).users.filter((u) => u.role === "guru")}
            existing={
              adminCourseModal.courseId
                ? (data as AdminBootstrap).courses.find((c) => c.id === adminCourseModal.courseId) ?? null
                : null
            }
            onClose={() => setAdminCourseModal({ open: false, courseId: null })}
            onSaved={async (newId) => {
              if (newId) {
                setAdminCourseId(newId);
                setActiveView("tugas");
              }
              await refreshBootstrap();
            }}
            onToast={showToast}
          />
          <AdminModuleModal
            open={adminModuleModal.open}
            courseId={adminModuleModal.courseId}
            existing={
              adminModuleModal.moduleId
                ? (data as AdminBootstrap).courses
                    .find((c) => c.id === adminModuleModal.courseId)
                    ?.modules.find((m) => m.id === adminModuleModal.moduleId) ?? null
                : null
            }
            onClose={() => setAdminModuleModal({ open: false, courseId: "", moduleId: null })}
            onSaved={refreshBootstrap}
            onToast={showToast}
          />
        </>
      )}

      <ToastStack items={toasts} />
    </div>
  );
}
