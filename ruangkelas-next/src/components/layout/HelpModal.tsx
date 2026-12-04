"use client";

import { Modal } from "@/components/ui/Modal";

const HELP_TOPICS = [
  {
    q: "Bagaimana data akun, tugas, dan nilai disimpan?",
    a: "Seluruh data tersimpan nyata di database SQLite melalui Prisma ORM dan Next.js API Routes sehingga perubahan Admin, Guru, dan Siswa langsung tersinkron.",
  },
  {
    q: "Bagaimana alur tugas antara Guru dan Siswa?",
    a: "Guru membuat tugas atau menilai pengumpulan saat login sebagai Guru, sedangkan Siswa membaca modul dan mengumpulkan jawaban saat login sebagai Siswa.",
  },
  {
    q: "Bagaimana cara mengganti kata sandi atau berpindah akun?",
    a: "Klik ikon Akun di pojok kanan atas untuk mengganti kata sandi, mengubah nama panggilan, atau keluar dari akun saat ini.",
  },
];

export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} eyebrow="DUKUNGAN PENGGUNA" title="Pusat bantuan" onClose={onClose}>
      <div className="flex flex-col gap-3">
        {HELP_TOPICS.map((item, idx) => (
          <div key={idx} className="p-4 rounded-[12px] border border-[#dde8e4] bg-[#f7faf9]">
            <p className="font-bold text-[14px] text-[#142c2b]">{item.q}</p>
            <p className="text-[13px] leading-[1.55] text-[#526965] mt-1">{item.a}</p>
          </div>
        ))}
      </div>
    </Modal>
  );
}
