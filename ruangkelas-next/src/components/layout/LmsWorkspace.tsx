"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import { useNetworkQuality } from "@/lib/useNetworkQuality";
import { getNotifications, NotificationPopover, type NotifItem } from "@/components/layout/NotificationPopover";
import { SearchBar } from "@/components/layout/SearchBar";
import { ToastStack, type ToastItem } from "@/components/ui/Toast";
import type { ActiveView, AdminBootstrap, BootstrapPayload, GuruBootstrap, SiswaBootstrap } from "@/types/lms";

function WorkspaceViewSkeleton() {
  return (
    <div className="flex flex-col gap-5 px-[16px] py-[20px] md:px-[28px] md:py-[26px] lg:px-[36px] w-full animate-pulse">
      <div className="h-7 w-48 rounded-[8px] bg-[#dfd9c7]/70" />
      <div className="h-32 w-full rounded-[18px] bg-[#dfd9c7]/55" />
      <div className="grid grid-cols-3 gap-3">
        <div className="h-20 rounded-[14px] bg-[#dfd9c7]/55" />
        <div className="h-20 rounded-[14px] bg-[#dfd9c7]/55" />
        <div className="h-20 rounded-[14px] bg-[#dfd9c7]/55" />
      </div>
    </div>
  );
}

const AccountPopover = dynamic(
  () => import("@/components/layout/AccountPopover").then((m) => m.AccountPopover)
);
const HelpModal = dynamic(() => import("@/components/layout/HelpModal").then((m) => m.HelpModal));
const CategoryManagerModal = dynamic(
  () => import("@/components/shared/CategoryManagerModal").then((m) => m.CategoryManagerModal)
);

const SiswaDasbor = dynamic(
  () => import("@/components/siswa/SiswaDasbor").then((m) => m.SiswaDasbor),
  { loading: () => <WorkspaceViewSkeleton /> }
);
const SiswaKelas = dynamic(
  () => import("@/components/siswa/SiswaKelas").then((m) => m.SiswaKelas),
  { loading: () => <WorkspaceViewSkeleton /> }
);
const SiswaMateri = dynamic(
  () => import("@/components/siswa/SiswaMateri").then((m) => m.SiswaMateri),
  { loading: () => <WorkspaceViewSkeleton /> }
);
const SiswaTugas = dynamic(
  () => import("@/components/siswa/SiswaTugas").then((m) => m.SiswaTugas),
  { loading: () => <WorkspaceViewSkeleton /> }
);
const SiswaJadwal = dynamic(
  () => import("@/components/siswa/SiswaJadwal").then((m) => m.SiswaJadwal),
  { loading: () => <WorkspaceViewSkeleton /> }
);

const GuruDasbor = dynamic(
  () => import("@/components/guru/GuruDasbor").then((m) => m.GuruDasbor),
  { loading: () => <WorkspaceViewSkeleton /> }
);
const GuruKelas = dynamic(
  () => import("@/components/guru/GuruKelas").then((m) => m.GuruKelas),
  { loading: () => <WorkspaceViewSkeleton /> }
);
const GuruPenilaian = dynamic(
  () => import("@/components/guru/GuruPenilaian").then((m) => m.GuruPenilaian),
  { loading: () => <WorkspaceViewSkeleton /> }
);
const GuruJadwal = dynamic(
  () => import("@/components/guru/GuruJadwal").then((m) => m.GuruJadwal),
  { loading: () => <WorkspaceViewSkeleton /> }
);
const GuruCourseModal = dynamic(() => import("@/components/guru/GuruModals").then((m) => m.GuruCourseModal));
const GuruLessonModal = dynamic(() => import("@/components/guru/GuruModals").then((m) => m.GuruLessonModal));
const GuruModuleModal = dynamic(() => import("@/components/guru/GuruModals").then((m) => m.GuruModuleModal));
const GuruScheduleModal = dynamic(() => import("@/components/guru/GuruModals").then((m) => m.GuruScheduleModal));
const GuruTaskModal = dynamic(() => import("@/components/guru/GuruModals").then((m) => m.GuruTaskModal));

const AdminDasbor = dynamic(
  () => import("@/components/admin/AdminDasbor").then((m) => m.AdminDasbor),
  { loading: () => <WorkspaceViewSkeleton /> }
);
const AdminUsers = dynamic(
  () => import("@/components/admin/AdminUsers").then((m) => m.AdminUsers),
  { loading: () => <WorkspaceViewSkeleton /> }
);
const AdminCourses = dynamic(
  () => import("@/components/admin/AdminCourses").then((m) => m.AdminCourses),
  { loading: () => <WorkspaceViewSkeleton /> }
);
const AdminAktivitas = dynamic(
  () => import("@/components/admin/AdminAktivitas").then((m) => m.AdminAktivitas),
  { loading: () => <WorkspaceViewSkeleton /> }
);
const AdminCourseModal = dynamic(() => import("@/components/admin/AdminModals").then((m) => m.AdminCourseModal));
const AdminLessonModal = dynamic(() => import("@/components/admin/AdminModals").then((m) => m.AdminLessonModal));
const AdminModuleModal = dynamic(() => import("@/components/admin/AdminModals").then((m) => m.AdminModuleModal));
const AdminUserModal = dynamic(() => import("@/components/admin/AdminModals").then((m) => m.AdminUserModal));

const NAV_ITEMS: { key: Exclude<ActiveView, "materi"> }[] = [
  { key: "dasbor" },
  { key: "kelas" },
  { key: "tugas" },
  { key: "jadwal" },
];

function NavIcon({ name }: { name: Exclude<ActiveView, "materi"> }) {
  if (name === "dasbor") {
    return (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="w-[20px] h-[20px] shrink-0" aria-hidden="true">
        <path
          d="M2.5 8.75L10 2.5L17.5 8.75V17.5H12.5V12.5H7.5V17.5H2.5V8.75Z"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (name === "kelas") {
    return (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="w-[20px] h-[20px] shrink-0" aria-hidden="true">
        <path
          d="M10 16.25C12.5 14.667 15 14.667 17.5 15.5V4.167C15.833 3.333 12.5 3.333 10 5.833C7.5 3.333 4.167 3.333 2.5 4.167V15.5C5 14.667 7.5 14.667 10 16.25ZM10 5.833V16.25"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (name === "tugas") {
    return (
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="w-[20px] h-[20px] shrink-0" aria-hidden="true">
        <path
          d="M7.5 3.333H5.833A1.667 1.667 0 0 0 4.167 5v11.667A1.667 1.667 0 0 0 5.833 18.333h8.334a1.667 1.667 0 0 0 1.666-1.666V5a1.667 1.667 0 0 0-1.666-1.667H12.5M7.5 3.333A1.667 1.667 0 0 1 9.167 1.667h1.666A1.667 1.667 0 0 1 12.5 3.333M7.5 3.333a1.667 1.667 0 0 0 1.667 1.667h1.666A1.667 1.667 0 0 0 12.5 3.333M7.5 10h5M7.5 13.333h3.333"
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="w-[20px] h-[20px] shrink-0" aria-hidden="true">
      <path
        d="M6.667 1.667V4.167M13.333 1.667V4.167M2.5 7.5H17.5M4.167 3.333H15.833A1.667 1.667 0 0 1 17.5 5v10.833A1.667 1.667 0 0 1 15.833 17.5H4.167A1.667 1.667 0 0 1 2.5 15.833V5A1.667 1.667 0 0 1 4.167 3.333Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function HelpIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="w-[20px] h-[20px] shrink-0" aria-hidden="true">
      <path
        d="M7.917 7.083A2.084 2.084 0 0 1 12.083 7.917c0 1.583-2.083 1.75-2.083 3.083m0 2.75h.008M18.333 10a8.333 8.333 0 1 1-16.666 0 8.333 8.333 0 0 1 16.666 0Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LmsWorkspace({ initialData }: { initialData: BootstrapPayload }) {
  const router = useRouter();
  const network = useNetworkQuality();
  const [data, setData] = useState<BootstrapPayload>(initialData);
  const [activeView, setActiveView] = useState<ActiveView>("dasbor");

  // Siswa state
  const [activeCourseId, setActiveCourseId] = useState<string | null>(
    "notes" in initialData ? initialData.courses[0]?.id ?? null : null
  );
  const [activeLessonId, setActiveLessonId] = useState<string | null>(
    "notes" in initialData
      ? initialData.courses[0]?.lastLessonId ?? initialData.courses[0]?.modules[0]?.lessons[0]?.id ?? null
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
  const [guruCourseModal, setGuruCourseModal] = useState<{ open: boolean; courseId: string | null }>({
    open: false,
    courseId: null,
  });
  const [guruScheduleModalOpen, setGuruScheduleModalOpen] = useState(false);
  const [guruModuleModal, setGuruModuleModal] = useState<{ open: boolean; courseId: string; moduleId: string | null }>({
    open: false,
    courseId: "",
    moduleId: null,
  });
  const [guruLessonModal, setGuruLessonModal] = useState<{ open: boolean; moduleId: string; lessonId: string | null }>({
    open: false,
    moduleId: "",
    lessonId: null,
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
  const [adminLessonModal, setAdminLessonModal] = useState<{ open: boolean; moduleId: string; lessonId: string | null }>({
    open: false,
    moduleId: "",
    lessonId: null,
  });

  // Chrome UI state
  const [focusMode, setFocusMode] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [popover, setPopover] = useState<"notifications" | "account" | null>(null);
  const [notifBusy, setNotifBusy] = useState(false);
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
    if (view !== "materi") {
      setFocusMode(false);
    }
    setActiveView(view);
    setPopover(null);
    setSearchOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSiswaOpenCourse(courseId: string) {
    if (!("notes" in data)) return;
    const course = data.courses.find((c) => c.id === courseId);
    if (!course) return;
    const targetLessonId = course.lastLessonId ?? course.modules[0]?.lessons[0]?.id ?? null;
    setActiveCourseId(courseId);
    setActiveLessonId(targetLessonId);
    navigateTo("materi");
  }

  function handleSiswaSelectLesson(courseId: string, lessonId: string) {
    setActiveCourseId(courseId);
    setActiveLessonId(lessonId);
    setActiveView("materi");
    setMobileSearchOpen(false);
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

  async function persistDismissKeys(keys: string[], successToast?: string) {
    const keySet = new Set(keys.filter(Boolean));
    if (keySet.size === 0 || notifBusy) return;
    setData((curr) => ({
      ...curr,
      dismissedNotificationIds: Array.from(new Set([...(curr.dismissedNotificationIds ?? []), ...keySet])),
    }));
    setNotifBusy(true);
    try {
      await apiFetch("/api/notifications/dismiss", {
        method: "POST",
        body: JSON.stringify({ keys: Array.from(keySet) }),
      });
      if (successToast) showToast(successToast);
    } catch (err) {
      setData((curr) => ({
        ...curr,
        dismissedNotificationIds: (curr.dismissedNotificationIds ?? []).filter((k) => !keySet.has(k)),
      }));
      showToast(err instanceof Error ? err.message : "Gagal menghapus notifikasi.");
    } finally {
      setNotifBusy(false);
    }
  }

  function handleDismissNotif(id: string) {
    return persistDismissKeys([id]);
  }

  function handleClearAllNotifs() {
    return persistDismissKeys(
      notifications.map((n) => n.id),
      "Semua notifikasi dibersihkan."
    );
  }

  async function handleRestoreNotifs() {
    if (notifBusy) return;
    const prevIds = data.dismissedNotificationIds ?? [];
    setData((curr) => ({ ...curr, dismissedNotificationIds: [] }));
    setNotifBusy(true);
    try {
      await apiFetch("/api/notifications/dismiss", { method: "DELETE" });
      showToast("Notifikasi ditampilkan kembali.");
    } catch (err) {
      setData((curr) => ({ ...curr, dismissedNotificationIds: prevIds }));
      showToast(err instanceof Error ? err.message : "Gagal memulihkan notifikasi.");
    } finally {
      setNotifBusy(false);
    }
  }

  const isAdmin = data.user.role === "admin";
  const isGuru = data.user.role === "guru";
  const isFocusActive = !isAdmin && !isGuru && activeView === "materi" && focusMode;
  const effectiveTab = !isAdmin && !isGuru && activeView === "materi" ? "kelas" : activeView;

  const navLabels: Record<Exclude<ActiveView, "materi">, string> = isAdmin
    ? { dasbor: "Dasbor", kelas: "Pengguna", tugas: "Kelas", jadwal: "Aktivitas" }
    : isGuru
    ? { dasbor: "Dasbor", kelas: "Kelas", tugas: "Penilaian", jadwal: "Jadwal" }
    : { dasbor: "Dasbor", kelas: "Kelas saya", tugas: "Tugas", jadwal: "Jadwal" };

  const roleBadgeLabel = isAdmin ? "Admin" : isGuru ? "Guru" : "Siswa";
  const roleBadgeCls = isAdmin
    ? "bg-[#1c3529] text-[#f7e49c]"
    : isGuru
    ? "bg-[#e5efe7] text-[#214a38]"
    : "bg-[#eaecf5] text-[#3f467a]";

  const allNotifications = getNotifications(data);
  const dismissedNotifSet = new Set(data.dismissedNotificationIds ?? []);
  const notifications = allNotifications.filter((n) => !dismissedNotifSet.has(n.id));
  const dismissedNotifCount = allNotifications.length - notifications.length;
  const activeSiswaCourse = "notes" in data ? data.courses.find((c) => c.id === activeCourseId) ?? data.courses[0] : null;

  return (
    <div className="min-h-screen flex items-start w-full bg-[#f5f2e8] overflow-x-clip">
      {/* Desktop Sidebar */}
      {!isFocusActive && (
        <aside className="hidden lg:flex lg:flex-col lg:justify-between w-[224px] shrink-0 chalk-sidebar text-[#f4f2e8] px-[16px] py-[24px] sticky top-0 h-screen custom-scrollbar overflow-y-auto">
        <div className="flex flex-col gap-[30px] w-full">
          <div className="px-[6px]">
            <button type="button" onClick={() => navigateTo("dasbor")} className="flex items-center gap-[10px] w-full text-left cursor-pointer">
              <span className="border border-[#f7e49c]/60 bg-[#f7e49c]/12 rounded-[10px] p-[7px] flex items-center justify-center shrink-0">
                <img src="/assets/ikon-book-brand.svg" width={19} height={19} className="svg-exact w-[19px] h-[19px]" alt="" />
              </span>
              <span className="font-chalk-brand text-[21px] leading-[1.2] text-[#f4f2e8] tracking-wide whitespace-nowrap">Ruangkelas</span>
            </button>
          </div>

          <nav className="flex flex-col gap-[8px] w-full" aria-label="Menu utama">
            <p className="font-semibold text-[10px] tracking-[1px] leading-[1.25] text-[#f7e49c]/85 uppercase px-[6px] mb-[2px]">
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
                    active
                      ? "bg-[#f7e49c]/16 text-[#f7e49c] border border-dashed border-[#f7e49c]/50 font-semibold"
                      : "text-[#dde5dc]/85 border border-transparent font-medium hover:bg-white/8 hover:text-[#f4f2e8]"
                  }`}
                >
                  <NavIcon name={item.key} />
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
            className="w-full flex items-center gap-[10px] p-[12px] rounded-[10px] border border-[#f4f2e8]/18 bg-white/5 hover:bg-white/10 text-[#ecebe2] transition-colors text-left cursor-pointer"
          >
            <HelpIcon />
            <span className="font-medium text-[13px] leading-[1.25]">Pusat bantuan</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-[10px] p-[12px] rounded-[10px] border border-[#f7b8b8]/25 bg-[#4a1c1c]/25 hover:bg-[#5e2323]/45 hover:border-[#f7b8b8]/45 transition-colors text-left text-[#ffd2d2] cursor-pointer"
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
      )}

      {/* Main Column */}
      <div className={`flex-1 min-w-0 flex flex-col ${isFocusActive ? "pb-0" : "pb-[88px] md:pb-0"}`}>
        {!isFocusActive && (
          <header className="bg-[#fffdf8]/95 backdrop-blur-sm border-b border-[#dfd9c7] sticky top-0 z-20 w-full">
          {/* Desktop Topbar */}
          <div className="hidden lg:flex items-center justify-between gap-[12px] px-[36px] py-[16px]">
            <div className="min-w-0 flex items-center gap-[18px]">
              <p className="font-medium text-[14px] leading-[1.25] text-[#56635b] truncate">
                {isAdmin ? (
                  <>Ruang admin &nbsp;/&nbsp; {navLabels[effectiveTab as Exclude<ActiveView, "materi">]}</>
                ) : isGuru ? (
                  <>Ruang mengajar &nbsp;/&nbsp; {navLabels[effectiveTab as Exclude<ActiveView, "materi">]}</>
                ) : activeView === "materi" ? (
                  <>
                    Ruang belajar &nbsp;/&nbsp;{" "}
                    <button type="button" onClick={() => navigateTo("kelas")} className="hover:text-[#214a38] cursor-pointer">
                      Kelas saya
                    </button>{" "}
                    &nbsp;/&nbsp; <span className="text-[#1e2c25]">{activeSiswaCourse?.title ?? "Materi"}</span>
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
                className="inline-flex items-center gap-[5px] px-[8px] py-[4px] rounded-full border border-[#dfd9c7] bg-[#f3efe2] text-[10px] font-semibold text-[#56635b] shrink-0"
              >
                <span
                  className={`w-[6px] h-[6px] rounded-full ${
                    realtimeLive ? "bg-emerald-500 animate-pulse" : "bg-amber-400"
                  }`}
                />
                <span>{realtimeLive ? "Live" : "Sync..."}</span>
              </span>
              {(!network.online || network.isConstrained) && (
                <span
                  title={
                    !network.online
                      ? "Tidak ada koneksi internet"
                      : `Koneksi terbatas${network.effectiveType ? ` (${network.effectiveType})` : ""}`
                  }
                  className={`inline-flex items-center px-[8px] py-[4px] rounded-full border text-[10px] font-bold shrink-0 ${
                    !network.online
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-amber-200 bg-[#faecd6] text-[#8a541e]"
                  }`}
                >
                  {!network.online ? "Offline" : "Hemat Data"}
                </span>
              )}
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
                onSelectSiswaLesson={handleSiswaSelectLesson}
              />

              <button
                type="button"
                aria-label="Notifikasi"
                onClick={() => setPopover((p) => (p === "notifications" ? null : "notifications"))}
                className="relative bg-[#fffdf8] border border-[#dfd9c7] rounded-[12px] p-[10px] hover:bg-[#f3efe2] transition-colors cursor-pointer"
              >
                <img src="/assets/ikon-bell.svg" width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
                {notifications.length > 0 && (
                  <span className="absolute top-[8px] right-[8px] w-[7px] h-[7px] rounded-full bg-[#214a38]" />
                )}
              </button>

              <button
                type="button"
                aria-label="Akun"
                onClick={() => setPopover((p) => (p === "account" ? null : "account"))}
                className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[12px] p-[10px] hover:bg-[#f3efe2] transition-colors cursor-pointer"
              >
                <img src="/assets/ikon-user.svg" width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[12px] px-[12px] py-[9px] hover:bg-rose-50 hover:border-rose-200 text-rose-700 font-bold text-[12px] flex items-center gap-[6px] transition-colors cursor-pointer"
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
                  <span className="bg-[#1c3529] border border-[#a37e50]/40 rounded-[9px] p-[6px] md:p-[7px] flex items-center justify-center shrink-0">
                    <img src="/assets/ikon-book-brand.svg" width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
                  </span>
                  <span className="font-chalk-brand text-[19px] md:text-[21px] leading-[1.2] text-[#1e2c25] whitespace-nowrap">Ruangkelas</span>
                </button>
                <span className={`inline-flex items-center gap-[5px] px-[7px] py-[4px] rounded-[6px] font-bold text-[10px] md:text-[11px] leading-[1.25] shrink-0 ${roleBadgeCls}`}>
                  <span
                    className={`w-[5px] h-[5px] rounded-full shrink-0 ${
                      realtimeLive ? "bg-emerald-500 animate-pulse" : "bg-amber-400"
                    }`}
                  />
                  <span>{roleBadgeLabel}</span>
                </span>
                {(!network.online || network.isConstrained) && (
                  <span
                    className={`inline-flex items-center px-[6px] py-[3px] rounded-full border text-[9px] font-bold shrink-0 ${
                      !network.online
                        ? "border-rose-200 bg-rose-50 text-rose-700"
                        : "border-amber-200 bg-[#faecd6] text-[#8a541e]"
                    }`}
                  >
                    {!network.online ? "Offline" : "Hemat Data"}
                  </span>
                )}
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
                        active ? "bg-[#e5efe7] text-[#214a38] font-semibold" : "text-[#56635b] font-medium hover:bg-[#f3efe2]"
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
                className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[10px] sm:rounded-[12px] p-[8px] sm:p-[10px] hover:bg-[#f3efe2] transition-colors cursor-pointer"
              >
                <img src="/assets/ikon-search-btn.svg" width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
              </button>
              <button
                type="button"
                aria-label="Notifikasi"
                onClick={() => setPopover((p) => (p === "notifications" ? null : "notifications"))}
                className="relative bg-[#fffdf8] border border-[#dfd9c7] rounded-[10px] sm:rounded-[12px] p-[8px] sm:p-[10px] hover:bg-[#f3efe2] transition-colors cursor-pointer"
              >
                <img src="/assets/ikon-bell.svg" width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
                {notifications.length > 0 && (
                  <span className="absolute top-[7px] right-[7px] w-[7px] h-[7px] rounded-full bg-[#214a38]" />
                )}
              </button>
              <button
                type="button"
                aria-label="Akun"
                onClick={() => setPopover((p) => (p === "account" ? null : "account"))}
                className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[10px] sm:rounded-[12px] p-[8px] sm:p-[10px] hover:bg-[#f3efe2] transition-colors cursor-pointer"
              >
                <img src="/assets/ikon-user.svg" width={18} height={18} className="svg-exact w-[18px] h-[18px]" alt="" />
              </button>
              <button
                type="button"
                aria-label="Keluar"
                onClick={handleLogout}
                className="hidden sm:flex bg-[#fffdf8] border border-[#dfd9c7] rounded-[12px] p-[10px] hover:bg-rose-50 hover:border-rose-200 text-rose-700 transition-colors cursor-pointer"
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
                onSelectSiswaLesson={handleSiswaSelectLesson}
              />
            </div>
          )}
          </header>
        )}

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
                  onOpenCategoryModal={() => setCategoryModalOpen(true)}
                  onOpenModuleModal={(cId, mId) => setAdminModuleModal({ open: true, courseId: cId, moduleId: mId })}
                  onOpenLessonModal={(mId, lId) => setAdminLessonModal({ open: true, moduleId: mId, lessonId: lId })}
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
                  onCreateClass={() => setGuruCourseModal({ open: true, courseId: null })}
                  onCreateTask={() => {
                    if ((data as GuruBootstrap).classes.length === 0) {
                      showToast("Buat kelas terlebih dahulu di menu Kelas sebelum membuat tugas.");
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
                  onCreateClass={() => setGuruCourseModal({ open: true, courseId: null })}
                  onEditClass={(cId) => setGuruCourseModal({ open: true, courseId: cId })}
                  onOpenCategoryModal={() => setCategoryModalOpen(true)}
                  onCreateTask={() => setGuruTaskModal({ open: true, editId: null })}
                  onEditTask={(id) => setGuruTaskModal({ open: true, editId: id })}
                  onOpenTaskGrading={(id) => {
                    setGuruTaskId(id);
                    navigateTo("tugas");
                  }}
                  onOpenModuleModal={(cId, mId) => setGuruModuleModal({ open: true, courseId: cId, moduleId: mId })}
                  onOpenLessonModal={(mId, lId) => setGuruLessonModal({ open: true, moduleId: mId, lessonId: lId })}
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
                      showToast("Buat kelas terlebih dahulu di menu Kelas sebelum membuat tugas.");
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
                      showToast("Buat kelas terlebih dahulu di menu Kelas sebelum menambah jadwal.");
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
                  activeLessonId={activeLessonId}
                  focusMode={focusMode}
                  onToggleFocusMode={(next) =>
                    setFocusMode((prev) => (typeof next === "boolean" ? next : !prev))
                  }
                  onSelectLesson={handleSiswaSelectLesson}
                  onBack={() => {
                    setFocusMode(false);
                    navigateTo("kelas");
                  }}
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
      {!isFocusActive && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#fffdf8] border-t border-[#dfd9c7] px-[12px] pt-[8px] pb-[max(10px,env(safe-area-inset-bottom))] flex gap-[4px]" aria-label="Navigasi bawah">
          {NAV_ITEMS.map((item) => {
            const active = effectiveTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigateTo(item.key)}
                className={`flex-1 min-w-0 flex flex-col items-center gap-[4px] px-[2px] py-[7px] rounded-[12px] text-[10px] leading-[1.25] cursor-pointer ${
                  active ? "bg-[#e5efe7] text-[#214a38] font-bold" : "text-[#56635b] font-medium"
                }`}
              >
                <NavIcon name={item.key} />
                <span>{navLabels[item.key]}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Popover Backdrop + Panel */}
      {popover && (
        <div className="fixed inset-0 z-50" onClick={() => setPopover(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-[16px] md:right-[28px] lg:right-[36px] top-[68px] w-[calc(100vw-32px)] max-w-[340px] bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] shadow-xl overflow-hidden fade-in"
          >
            {popover === "notifications" ? (
              <NotificationPopover
                items={notifications}
                dismissedCount={dismissedNotifCount}
                busy={notifBusy}
                onSelect={handleNotifSelect}
                onDismiss={handleDismissNotif}
                onClearAll={handleClearAllNotifs}
                onRestoreAll={handleRestoreNotifs}
              />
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
          <GuruCourseModal
            open={guruCourseModal.open}
            categories={(data as GuruBootstrap).categories}
            existing={
              guruCourseModal.courseId
                ? (data as GuruBootstrap).classes.find((c) => c.id === guruCourseModal.courseId) ?? null
                : null
            }
            onClose={() => setGuruCourseModal({ open: false, courseId: null })}
            onSaved={async (newId) => {
              if (newId) {
                setGuruClassId(newId);
                setActiveView("kelas");
              }
              await refreshBootstrap();
            }}
            onToast={showToast}
          />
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
          <GuruLessonModal
            open={guruLessonModal.open}
            moduleId={guruLessonModal.moduleId}
            existing={
              guruLessonModal.lessonId
                ? (data as GuruBootstrap).classes
                    .flatMap((c) => c.modules)
                    .find((m) => m.id === guruLessonModal.moduleId)
                    ?.lessons.find((l) => l.id === guruLessonModal.lessonId) ?? null
                : null
            }
            onClose={() => setGuruLessonModal({ open: false, moduleId: "", lessonId: null })}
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
            categories={(data as AdminBootstrap).categories}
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
          <AdminLessonModal
            open={adminLessonModal.open}
            moduleId={adminLessonModal.moduleId}
            existing={
              adminLessonModal.lessonId
                ? (data as AdminBootstrap).courses
                    .flatMap((c) => c.modules)
                    .find((m) => m.id === adminLessonModal.moduleId)
                    ?.lessons.find((l) => l.id === adminLessonModal.lessonId) ?? null
                : null
            }
            onClose={() => setAdminLessonModal({ open: false, moduleId: "", lessonId: null })}
            onSaved={refreshBootstrap}
            onToast={showToast}
          />
        </>
      )}

      {(isAdmin || isGuru) && (
        <CategoryManagerModal
          open={categoryModalOpen}
          categories={(data as AdminBootstrap | GuruBootstrap).categories}
          currentUser={data.user}
          onClose={() => setCategoryModalOpen(false)}
          onSaved={refreshBootstrap}
          onToast={showToast}
        />
      )}

      <ToastStack items={toasts} />
    </div>
  );
}
