import type { Role } from "@/types/lms";

export const VALID_ROLES = ["admin", "guru", "siswa"] as const satisfies readonly Role[];

export type Permission =
  // Admin permissions
  | "users:manage"
  | "web:manage"
  | "courses:moderate_all"
  | "categories:manage_all"
  // Guru permissions (strictly scoped to own courses & own categories)
  | "courses:manage_own"
  | "categories:manage_own"
  | "curriculum:manage_own"
  | "assignments:manage_own"
  | "submissions:grade_own"
  | "progress:monitor_own"
  | "discussions:moderate_own"
  | "schedules:manage_own"
  | "announcements:manage_own"
  // Siswa permissions (strictly scoped to enrolled courses & own submissions)
  | "courses:access_enrolled"
  | "progress:track_own"
  | "assignments:submit_own"
  | "discussions:participate_enrolled";

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  admin: ["users:manage", "web:manage", "courses:moderate_all", "categories:manage_all"],
  guru: [
    "courses:manage_own",
    "categories:manage_own",
    "curriculum:manage_own",
    "assignments:manage_own",
    "submissions:grade_own",
    "progress:monitor_own",
    "discussions:moderate_own",
    "schedules:manage_own",
    "announcements:manage_own",
  ],
  siswa: [
    "courses:access_enrolled",
    "progress:track_own",
    "assignments:submit_own",
    "discussions:participate_enrolled",
  ],
};

export interface RoleMeta {
  role: Role;
  label: string;
  portalPath: "/admin" | "/guru" | "/siswa";
  scope: string;
  summary: string;
  capabilities: string[];
  restrictions: string[];
}

export const ROLE_METADATA: Record<Role, RoleMeta> = {
  admin: {
    role: "admin",
    label: "Admin",
    portalPath: "/admin",
    scope: "Kendali Penuh Sistem & Moderasi Global",
    summary: "Mengelola seluruh akun pengguna, konfigurasi web, dan moderasi seluruh kelas beserta isinya.",
    capabilities: [
      "CRUD seluruh akun pengguna (Admin, Guru, Siswa) & reset kata sandi",
      "Kelola keseluruhan web, matriks RBAC, dan pemeliharaan/reset sistem",
      "Buat, ubah, hapus, dan moderasi seluruh kelas, kategori kelas, peserta, kurikulum, diskusi, tugas, jadwal & pengumuman",
    ],
    restrictions: [
      "Tidak mengisi pengerjaan kuis/tugas sebagai siswa",
      "Aksi pembelajaran pribadi (tracking progres materi siswa) tidak aktif pada peran Admin",
    ],
  },
  guru: {
    role: "guru",
    label: "Guru",
    portalPath: "/guru",
    scope: "Kelas, Modul & Asesmen Milik Sendiri",
    summary: "Mengelola kelas, modul/pelajaran, dan asesmen milik sendiri, memantau progres siswa, serta mengoreksi tugas.",
    capabilities: [
      "CRUD kelas, kategori kelas milik sendiri, modul, pelajaran (markdown/video/PDF/embed + drip), serta kuis & tugas milik sendiri",
      "Pantau progres materi, nilai rata-rata, dan kelulusan KKM siswa di kelas sendiri",
      "Koreksi & beri umpan balik pengumpulan esai/upload file serta moderasi diskusi/jadwal kelas sendiri",
    ],
    restrictions: [
      "Tidak dapat mengakses atau mengubah kelas, modul, tugas, maupun nilai milik guru lain (403 Forbidden)",
      "Tidak dapat mengelola akun user, pendaftaran peserta lintas kelas, atau reset sistem",
    ],
  },
  siswa: {
    role: "siswa",
    label: "Siswa",
    portalPath: "/siswa",
    scope: "Materi & Tugas pada Kelas Terdaftar",
    summary: "Mengakses materi sesuai drip content dan mengerjakan kuis/tugas khusus pada kelas yang diikuti.",
    capabilities: [
      "Akses materi pembelajaran & auto-resume progres video pada kelas yang terdaftar",
      "Mengerjakan kuis pilihan ganda, esai, dan upload file serta melihat nilai & status KKM pribadi",
      "Berpartisipasi dalam forum diskusi kelas yang diikuti serta mengelola catatan pelajaran pribadi",
    ],
    restrictions: [
      "Tidak dapat mengakses materi, forum diskusi, atau mengirim tugas kelas yang tidak diikuti (403 Forbidden)",
      "Tidak dapat membuat/mengubah kurikulum, menilai tugas, atau mengakses portal Guru/Admin",
    ],
  },
};

export function isValidRole(val: unknown): val is Role {
  return val === "admin" || val === "guru" || val === "siswa";
}

export function getRoleHomePath(role: Role): "/admin" | "/guru" | "/siswa" {
  return ROLE_METADATA[role].portalPath;
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function hasAnyPermission(role: Role, permissions: readonly Permission[]): boolean {
  return permissions.some((p) => ROLE_PERMISSIONS[role].includes(p));
}
