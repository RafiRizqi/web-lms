"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import type { AdminBootstrap } from "@/types/lms";

interface Props {
  data: AdminBootstrap;
  selectedCourseId: string | null;
  onSelectCourse: (id: string) => void;
  onOpenCourseModal: (courseId: string | null) => void;
  onOpenModuleModal: (courseId: string, moduleId: string | null) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function AdminCourses({
  data,
  selectedCourseId,
  onSelectCourse,
  onOpenCourseModal,
  onOpenModuleModal,
  onRefresh,
  onToast,
}: Props) {
  const selected = data.courses.find((c) => c.id === selectedCourseId) ?? data.courses[0] ?? null;
  const allStudents = data.users.filter((u) => u.role === "siswa");
  const enrolledStudents = selected
    ? allStudents.filter((st) => selected.enrolledStudentIds.includes(st.id))
    : [];
  const availableStudents = selected
    ? allStudents.filter((st) => !selected.enrolledStudentIds.includes(st.id))
    : [];

  const [studentToAdd, setStudentToAdd] = useState<string>("");
  const chosenStudentId =
    availableStudents.find((s) => String(s.id) === studentToAdd)?.id ?? availableStudents[0]?.id ?? 0;

  async function handleDeleteCourse(courseId: string) {
    if (!confirm("Hapus kelas ini beserta seluruh modul, tugas, dan jadwal di dalamnya?")) return;
    try {
      await apiFetch(`/api/admin/courses/${encodeURIComponent(courseId)}`, { method: "DELETE" });
      await onRefresh();
      onToast("Kelas berhasil dihapus.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus kelas.");
    }
  }

  async function handleEnroll() {
    if (!selected || !chosenStudentId) return;
    try {
      await apiFetch(`/api/admin/courses/${encodeURIComponent(selected.id)}/enroll`, {
        method: "POST",
        body: JSON.stringify({ studentId: chosenStudentId }),
      });
      setStudentToAdd("");
      await onRefresh();
      onToast("Siswa didaftarkan ke kelas!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal mendaftarkan siswa.");
    }
  }

  async function handleUnenroll(studentId: number) {
    if (!selected) return;
    try {
      await apiFetch(`/api/admin/courses/${encodeURIComponent(selected.id)}/enroll/${studentId}`, {
        method: "DELETE",
      });
      await onRefresh();
      onToast("Siswa dikeluarkan dari kelas.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal mengeluarkan siswa.");
    }
  }

  async function handleDeleteModule(modId: string) {
    if (!confirm("Hapus modul ini?")) return;
    try {
      await apiFetch(`/api/admin/modules/${encodeURIComponent(modId)}`, { method: "DELETE" });
      await onRefresh();
      onToast("Modul berhasil dihapus.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Gagal menghapus modul.");
    }
  }

  return (
    <div className="flex flex-col gap-[20px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-bold text-[11px] tracking-[1.1px] text-[#214a38] uppercase">MANAJEMEN KELAS</p>
          <h1 className="font-bold text-[26px] md:text-[32px] leading-[1.25] text-[#1e2c25] mt-1">Kelola Kelas &amp; Modul</h1>
          <p className="text-[14px] text-[#56635b] mt-1">
            Buat atau ubah kelas, tugaskan pengajar, daftarkan siswa, dan kelola modul materi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenCourseModal(null)}
          className="bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[13px] px-[14px] py-[11px] rounded-[10px] inline-flex items-center gap-[8px] self-start transition-colors cursor-pointer"
        >
          <img src="/assets/ikon-plus.svg" width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
          <span>Buat kelas</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[14px]">
        {data.courses.length > 0 ? (
          data.courses.map((c) => {
            const active = selected?.id === c.id;
            return (
              <div
                key={c.id}
                className={`bg-[#fffdf8] border rounded-[14px] p-[16px] flex flex-col gap-3 transition-colors ${
                  active ? "border-[#214a38] ring-1 ring-[#214a38]/20" : "border-[#dfd9c7]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="p-[9px] rounded-[9px]" style={{ backgroundColor: c.coverBg }}>
                    <img src={c.icon} width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
                  </div>
                  <span className="font-bold text-[10px] tracking-[0.8px] uppercase" style={{ color: c.catColor }}>
                    {c.category}
                  </span>
                </div>
                <button type="button" onClick={() => onSelectCourse(c.id)} className="text-left cursor-pointer">
                  <h3 className="font-bold text-[15px] text-[#1e2c25] hover:text-[#214a38]">{c.title}</h3>
                  <p className="text-[12px] text-[#56635b] mt-1">Pengajar: {c.teacherName}</p>
                  <p className="text-[11px] text-[#56635b] mt-0.5">
                    {c.studentCount} siswa · {c.moduleCount} modul · {c.duration}
                  </p>
                </button>
                <div className="flex items-center gap-2 pt-2 border-t border-[#dfd9c7] mt-auto">
                  <button
                    type="button"
                    onClick={() => onSelectCourse(c.id)}
                    className="flex-1 py-1.5 rounded-[8px] bg-[#e5efe7] hover:bg-[#d5e5d8] text-[#214a38] font-bold text-[11px] cursor-pointer"
                  >
                    Kelola
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCourseModal(c.id)}
                    className="px-3 py-1.5 rounded-[8px] border border-[#dfd9c7] hover:bg-[#f3efe2] text-[#1e2c25] font-bold text-[11px] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCourse(c.id)}
                    className="px-3 py-1.5 rounded-[8px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[11px] cursor-pointer"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-span-full bg-[#fffdf8] border border-[#dfd9c7] rounded-[14px] p-8 text-center text-[13px] text-[#56635b]">
            Belum ada kelas. Klik &quot;Buat kelas&quot; untuk membuat kelas pertama.
          </div>
        )}
      </div>

      {selected && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[18px] items-start">
          <section className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-[18px] md:p-[22px] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#dfd9c7]">
              <div>
                <h2 className="font-bold text-[16px] text-[#1e2c25]">Peserta — {selected.title}</h2>
                <p className="text-[12px] text-[#56635b]">Atur siswa yang dapat mengakses kelas ini.</p>
              </div>
              <span className="px-2.5 py-1 rounded-[7px] bg-[#e5efe7] text-[#214a38] font-bold text-[11px]">
                {enrolledStudents.length} siswa
              </span>
            </div>
            <div>
              {enrolledStudents.length > 0 ? (
                enrolledStudents.map((st) => (
                  <div key={st.id} className="flex items-center justify-between gap-2 py-2.5 border-b border-[#dfd9c7] last:border-b-0">
                    <div className="min-w-0">
                      <p className="font-semibold text-[13px] text-[#1e2c25] truncate">{st.fullName}</p>
                      <p className="text-[11px] text-[#56635b] truncate">{st.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUnenroll(st.id)}
                      className="px-2.5 py-1 rounded-[7px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[11px] shrink-0 cursor-pointer"
                    >
                      Keluarkan
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-[12px] text-[#56635b] py-2">Belum ada siswa terdaftar di kelas ini.</p>
              )}
            </div>
            {availableStudents.length > 0 ? (
              <div className="flex gap-2 pt-2">
                <select
                  value={String(chosenStudentId)}
                  onChange={(e) => setStudentToAdd(e.target.value)}
                  className="flex-1 min-w-0 rounded-[9px] border border-[#dfd9c7] bg-[#f3efe2] px-3 py-2 text-[12px] text-[#1e2c25]"
                >
                  {availableStudents.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.fullName} ({st.email})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleEnroll}
                  className="px-3.5 py-2 rounded-[9px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[12px] shrink-0 cursor-pointer"
                >
                  Daftarkan
                </button>
              </div>
            ) : (
              <p className="text-[11px] text-[#56635b] pt-2">
                Seluruh akun siswa sudah terdaftar di kelas ini (tambah akun siswa baru di menu Pengguna jika perlu).
              </p>
            )}
          </section>

          <section className="bg-[#fffdf8] border border-[#dfd9c7] rounded-[16px] p-[18px] md:p-[22px] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#dfd9c7]">
              <div>
                <h2 className="font-bold text-[16px] text-[#1e2c25]">Modul — {selected.title}</h2>
                <p className="text-[12px] text-[#56635b]">Tambah, ubah, atau hapus modul materi kelas.</p>
              </div>
              <button
                type="button"
                onClick={() => onOpenModuleModal(selected.id, null)}
                className="px-3 py-1.5 rounded-[8px] bg-[#214a38] hover:bg-[#1c3529] text-white font-bold text-[11px] shrink-0 cursor-pointer"
              >
                + Modul
              </button>
            </div>
            <div>
              {selected.modules.length > 0 ? (
                selected.modules.map((m, idx) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 py-2.5 border-b border-[#dfd9c7] last:border-b-0">
                    <div className="min-w-0">
                      <p className="font-semibold text-[13px] text-[#1e2c25] truncate">
                        {idx + 1}. {m.title}
                      </p>
                      <p className="text-[11px] text-[#56635b] truncate">
                        {m.duration} · {m.summary}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenModuleModal(selected.id, m.id)}
                        className="px-2.5 py-1 rounded-[7px] border border-[#dfd9c7] hover:bg-[#f3efe2] text-[#1e2c25] font-bold text-[11px] cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteModule(m.id)}
                        className="px-2.5 py-1 rounded-[7px] border border-rose-200 hover:bg-rose-50 text-rose-700 font-bold text-[11px] cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-[12px] text-[#56635b] py-2">Belum ada modul di kelas ini.</p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
