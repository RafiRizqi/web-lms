"use client";

import { getToneClasses } from "@/lib/format";
import type { ActiveView, GuruBootstrap } from "@/types/lms";

interface Props {
  data: GuruBootstrap;
  onNavigate: (view: ActiveView) => void;
  onOpenClass: (classId: string) => void;
  onOpenTask: (taskId: string) => void;
  onCreateTask: () => void;
}

export function GuruDasbor({ data, onNavigate, onOpenClass, onOpenTask, onCreateTask }: Props) {
  let totalPending = 0;
  let tasksWithPending = 0;
  for (const t of data.gradingQueue) {
    totalPending += t.pendingCount;
    if (t.pendingCount > 0) tasksWithPending += 1;
  }
  const totalStudents = data.classes.reduce((sum, c) => sum + c.studentCount, 0);
  const queueTasks = data.gradingQueue.slice(0, 3);
  const topAgenda = data.schedules.slice(0, 2);

  return (
    <div className="flex flex-col gap-[20px] md:gap-[24px] px-[16px] py-[20px] md:px-[28px] md:pt-[28px] md:pb-[32px] lg:px-[36px] w-full fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-[12px] w-full">
        <div className="flex flex-col gap-[5px] leading-[1.25] min-w-0">
          <p className="font-bold text-[11px] tracking-[1.1px] text-[#11614f] uppercase">{data.dateLabel}</p>
          <h1 className="font-bold text-[30px] md:text-[38px] leading-[1.25] text-[#142c2b]">
            Halo, {data.user.name}!
          </h1>
          <p className="font-normal text-[14px] md:text-[15px] leading-[1.25] text-[#526965]">
            Kelola kelas, nilai tugas, dan pantau jadwal mengajar.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateTask}
          className="bg-[#11614f] hover:bg-[#104339] text-white font-bold text-[13px] leading-[1.25] px-[14px] py-[12px] rounded-[10px] inline-flex items-center gap-[8px] shrink-0 self-start md:self-auto transition-colors cursor-pointer"
        >
          <img src="/assets/ikon-plus.svg" width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
          <span>Buat tugas</span>
        </button>
      </div>

      <section className="bg-[#104339] rounded-[20px] p-[20px] md:p-[26px] lg:px-[32px] lg:py-[26px] flex items-center gap-[18px] w-full overflow-hidden">
        <div className="flex-1 min-w-0 flex flex-col gap-[10px] items-start">
          <p className="font-bold text-[11px] tracking-[1.1px] leading-[1.25] text-[#e3f58e] uppercase">
            PRIORITAS PENILAIAN
          </p>
          <h2 className="font-bold text-[24px] md:text-[31px] leading-[1.25] text-white">
            {totalPending > 0 ? `${totalPending} pengumpulan perlu dinilai` : "Belum ada pengumpulan perlu dinilai"}
          </h2>
          <p className="font-normal text-[13px] md:text-[14px] leading-[1.25] text-[#d7e9e3]">
            {tasksWithPending > 0
              ? `Dari ${tasksWithPending} tugas di kelas yang Anda ajar.`
              : "Pengumpulan jawaban dari siswa aktif akan muncul otomatis di sini."}
          </p>
          <button
            type="button"
            onClick={() => onNavigate("tugas")}
            className="bg-[#e3f58e] hover:bg-[#d7eb76] text-[#104339] font-bold text-[13px] leading-[1.25] px-[14px] py-[11px] rounded-[10px] inline-flex items-center gap-[9px] transition-colors mt-0.5 cursor-pointer"
          >
            <span>Buka antrean penilaian</span>
            <img src="/assets/ikon-arrow-cta.svg" width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
          </button>
        </div>
        <img
          src="/assets/motif-lembar-penilaian-desktop.svg"
          width={276}
          height={162}
          className="svg-exact hidden lg:block shrink-0 w-[276px] h-[162px]"
          alt=""
        />
        <img
          src="/assets/motif-lembar-penilaian-tablet.svg"
          width={220}
          height={146}
          className="svg-exact hidden md:block lg:hidden shrink-0 w-[220px] h-[146px]"
          alt=""
        />
      </section>

      <section className="grid grid-cols-3 gap-[8px] md:gap-[14px] w-full">
        <button
          type="button"
          onClick={() => onNavigate("kelas")}
          className="bg-white border border-[#dde8e4] rounded-[14px] px-[10px] py-[11px] min-h-[96px] flex flex-col items-start gap-[6px] md:min-h-0 md:flex-row md:items-center md:gap-[13px] md:px-[15px] md:py-[14px] hover:border-[#11614f]/45 transition-colors text-left cursor-pointer"
        >
          <span className="bg-[#ddf1e9] rounded-[9px] p-[6px] md:p-[10px] flex items-center justify-center shrink-0">
            <img src="/assets/ikon-stat-book.svg" width={20} height={20} className="svg-exact hidden md:block w-[20px] h-[20px]" alt="" />
            <img src="/assets/ikon-stat-book-mobile.svg" width={16} height={16} className="svg-exact block md:hidden w-[16px] h-[16px]" alt="" />
          </span>
          <div className="flex flex-col gap-[2px] leading-[1.25] min-w-0">
            <span className="font-bold text-[21px] md:text-[23px] text-[#142c2b]">{data.classes.length}</span>
            <span className="font-medium text-[11px] md:text-[13px] text-[#526965]">Kelas aktif</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("kelas")}
          className="bg-white border border-[#dde8e4] rounded-[14px] px-[10px] py-[11px] min-h-[96px] flex flex-col items-start gap-[6px] md:min-h-0 md:flex-row md:items-center md:gap-[13px] md:px-[15px] md:py-[14px] hover:border-[#11614f]/45 transition-colors text-left cursor-pointer"
        >
          <span className="bg-[#e9eaf8] rounded-[9px] p-[6px] md:p-[10px] flex items-center justify-center shrink-0">
            <img src="/assets/ikon-people.svg" width={20} height={20} className="svg-exact hidden md:block w-[20px] h-[20px]" alt="" />
            <img src="/assets/ikon-people-mobile.svg" width={16} height={16} className="svg-exact block md:hidden w-[16px] h-[16px]" alt="" />
          </span>
          <div className="flex flex-col gap-[2px] leading-[1.25] min-w-0">
            <span className="font-bold text-[21px] md:text-[23px] text-[#142c2b]">{totalStudents}</span>
            <span className="font-medium text-[11px] md:text-[13px] text-[#526965]">Siswa aktif</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("tugas")}
          className="bg-white border border-[#dde8e4] rounded-[14px] px-[10px] py-[11px] min-h-[96px] flex flex-col items-start gap-[6px] md:min-h-0 md:flex-row md:items-center md:gap-[13px] md:px-[15px] md:py-[14px] hover:border-[#11614f]/45 transition-colors text-left cursor-pointer"
        >
          <span className="bg-[#fceddd] rounded-[9px] p-[6px] md:p-[10px] flex items-center justify-center shrink-0">
            <img src="/assets/ikon-stat-task.svg" width={20} height={20} className="svg-exact hidden md:block w-[20px] h-[20px]" alt="" />
            <img src="/assets/ikon-stat-task-mobile.svg" width={16} height={16} className="svg-exact block md:hidden w-[16px] h-[16px]" alt="" />
          </span>
          <div className="flex flex-col gap-[2px] leading-[1.25] min-w-0">
            <span className="font-bold text-[21px] md:text-[23px] text-[#142c2b]">{totalPending}</span>
            <span className="font-medium text-[11px] md:text-[13px] text-[#526965]">Belum dinilai</span>
          </div>
        </button>
      </section>

      <section className="flex flex-col xl:flex-row gap-[20px] xl:gap-[24px] items-start w-full">
        <div className="flex-1 min-w-0 w-full flex flex-col gap-[14px]">
          <div className="flex flex-col gap-[4px] leading-[1.25] w-full">
            <h2 className="font-bold text-[20px] md:text-[23px] text-[#142c2b]">Antrean penilaian</h2>
            <p className="font-normal text-[12px] md:text-[13px] text-[#526965]">Buka tugas untuk menilai jawaban siswa.</p>
          </div>
          <div className="bg-white border border-[#dde8e4] rounded-[14px] overflow-hidden w-full flex flex-col">
            <div className="hidden md:flex flex-col w-full">
              <div className="bg-[#f5faf8] flex items-center gap-[14px] px-[18px] py-[13px] w-full font-bold text-[11px] leading-[1.25] text-[#526965]">
                <div className="flex-1 min-w-0">Tugas</div>
                <div className="w-[108px] shrink-0">Pengumpulan</div>
                <div className="w-[112px] shrink-0">Belum dinilai</div>
                <div className="w-[58px] shrink-0">Aksi</div>
              </div>
              <div className="bg-[#dde8e4] h-px w-full" />
              {queueTasks.length > 0 ? (
                queueTasks.map((t, idx) => (
                  <div key={t.id}>
                    {idx > 0 && <div className="bg-[#dde8e4] h-px w-full" />}
                    <div className="flex items-center gap-[14px] px-[18px] py-[17px] w-full">
                      <div className="flex flex-1 min-w-0 items-center gap-[10px]">
                        <div className="p-[9px] rounded-[8px] shrink-0 flex items-center justify-center" style={{ backgroundColor: t.bg }}>
                          <img src={t.iconDesktop} width={19} height={19} className="svg-exact w-[19px] h-[19px]" alt="" />
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col gap-[4px] leading-[1.25]">
                          <p className="font-bold text-[14px] text-[#142c2b] truncate">{t.title}</p>
                          <p className="font-medium text-[11px] text-[#526965] truncate">{t.courseTitle}</p>
                        </div>
                      </div>
                      <div className="w-[108px] shrink-0">
                        <p className="font-semibold text-[13px] leading-[1.25] text-[#142c2b]">
                          {t.submitted} / {t.total}
                        </p>
                      </div>
                      <div className="w-[112px] shrink-0">
                        {t.pendingCount > 0 ? (
                          <span className="inline-flex items-center px-[8px] py-[5px] rounded-[7px] bg-[#fceddd] font-semibold text-[11px] leading-[1.25] text-[#805023]">
                            {t.pendingCount} belum dinilai
                          </span>
                        ) : t.submitted > 0 ? (
                          <span className="inline-flex items-center px-[8px] py-[5px] rounded-[7px] bg-[#ddf1e9] font-semibold text-[11px] leading-[1.25] text-[#11614f]">
                            Selesai dinilai
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-[8px] py-[5px] rounded-[7px] bg-[#f6f8f9] font-semibold text-[11px] leading-[1.25] text-[#526965]">
                            Belum ada
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenTask(t.id)}
                        className="bg-[#ddf1e9] hover:bg-[#cde9de] h-[44px] w-[58px] rounded-[9px] shrink-0 flex items-center justify-center font-bold text-[12px] leading-[1.25] text-[#11614f] transition-colors cursor-pointer"
                      >
                        Nilai
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-[13px] text-[#526965]">Belum ada tugas yang diterbitkan.</div>
              )}
            </div>

            <div className="flex md:hidden flex-col w-full">
              {queueTasks.length > 0 ? (
                queueTasks.map((t, idx) => (
                  <div key={t.id}>
                    {idx > 0 && <div className="bg-[#dde8e4] h-px w-full" />}
                    <div className="flex items-center gap-[10px] p-[12px] w-full">
                      <div className="p-[7px] rounded-[8px] shrink-0 flex items-center justify-center" style={{ backgroundColor: t.bg }}>
                        <img src={t.iconMobile} width={16} height={16} className="svg-exact w-[16px] h-[16px]" alt="" />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col gap-[4px] leading-[1.25]">
                        <p className="font-bold text-[13px] text-[#142c2b] truncate">{t.title}</p>
                        <p className="font-medium text-[11px] text-[#526965] truncate">{t.courseTitle}</p>
                        <p className="font-medium text-[11px] text-[#526965]">
                          {t.submitted}/{t.total} terkumpul
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenTask(t.id)}
                        className="bg-[#ddf1e9] hover:bg-[#cde9de] h-[44px] w-[55px] rounded-[9px] shrink-0 flex items-center justify-center font-bold text-[12px] text-[#11614f] cursor-pointer"
                      >
                        Nilai
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-5 text-center text-[12px] text-[#526965]">Belum ada tugas.</div>
              )}
            </div>

            <div className="bg-[#dde8e4] h-px w-full" />
            <div className="px-[14px] py-[14px] md:px-[18px] md:py-[15px] w-full">
              <button
                type="button"
                onClick={() => onNavigate("tugas")}
                className="inline-flex items-center gap-[5px] font-bold text-[12px] leading-[1.25] text-[#11614f] hover:underline cursor-pointer"
              >
                <span>Lihat semua tugas</span>
                <img src="/assets/ikon-arrow-link-guru.svg" width={15} height={15} className="svg-exact w-[15px] h-[15px]" alt="" />
              </button>
            </div>
          </div>
        </div>

        <div className="w-full xl:w-[366px] shrink-0 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-[20px] md:gap-[16px] xl:gap-[20px] items-start">
          <div className="flex flex-col gap-[14px] w-full">
            <div className="flex flex-col gap-[4px] leading-[1.25] w-full">
              <h2 className="font-bold text-[20px] md:text-[23px] text-[#142c2b]">Kelas yang diajar</h2>
              <p className="font-normal text-[12px] md:text-[13px] text-[#526965]">
                {data.classes.length} kelas aktif semester ini.
              </p>
            </div>
            <div className="bg-white border border-[#dde8e4] rounded-[14px] overflow-hidden flex flex-col w-full">
              {data.classes.map((cls, idx) => (
                <div key={cls.id}>
                  {idx > 0 && <div className="bg-[#dde8e4] h-px w-full" />}
                  <button
                    type="button"
                    onClick={() => onOpenClass(cls.id)}
                    className="flex items-center gap-[10px] px-[14px] py-[11px] w-full text-left hover:bg-[#f7faf9] transition-colors cursor-pointer"
                  >
                    <div className="p-[9px] rounded-[9px] shrink-0 flex items-center justify-center" style={{ backgroundColor: cls.coverBg }}>
                      <img src={cls.icon} width={17} height={17} className="svg-exact w-[17px] h-[17px]" alt="" />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col gap-[4px] leading-[1.25]">
                      <p className="font-bold text-[13px] text-[#142c2b] truncate">{cls.title}</p>
                      <p className="font-medium text-[11px] text-[#526965]">{cls.studentCount} siswa</p>
                    </div>
                    <img src="/assets/ikon-chevron-guru.svg" width={16} height={16} className="svg-exact w-[16px] h-[16px] shrink-0" alt="" />
                  </button>
                </div>
              ))}
              <div className="bg-[#dde8e4] h-px w-full" />
              <div className="px-[14px] py-[14px] md:px-[18px] md:py-[15px] w-full">
                <button
                  type="button"
                  onClick={() => onNavigate("kelas")}
                  className="inline-flex items-center gap-[5px] font-bold text-[12px] leading-[1.25] text-[#11614f] hover:underline cursor-pointer"
                >
                  <span>Kelola kelas</span>
                  <img src="/assets/ikon-arrow-link-guru.svg" width={15} height={15} className="svg-exact w-[15px] h-[15px]" alt="" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-[14px] w-full">
            <div className="flex flex-col gap-[4px] leading-[1.25] w-full">
              <h2 className="font-bold text-[20px] md:text-[23px] text-[#142c2b]">Agenda mengajar</h2>
              <p className="font-normal text-[12px] md:text-[13px] text-[#526965]">Jadwal terdekat Anda.</p>
            </div>
            <div className="bg-white border border-[#dde8e4] rounded-[14px] overflow-hidden flex flex-col w-full">
              {topAgenda.length > 0 ? (
                topAgenda.map((item, idx) => {
                  const toneCls = getToneClasses(item.tone);
                  return (
                    <div key={item.id}>
                      {idx > 0 && <div className="bg-[#dde8e4] h-px w-full" />}
                      <button
                        type="button"
                        onClick={() => onNavigate("jadwal")}
                        className="flex items-center gap-[10px] px-[14px] py-[10px] w-full text-left hover:bg-[#f7faf9] transition-colors cursor-pointer"
                      >
                        <div className={`${toneCls} w-[39px] shrink-0 rounded-[8px] py-[6px] flex flex-col items-center gap-px font-bold leading-[1.25]`}>
                          <span className="text-[14px]">{item.day}</span>
                          <span className="text-[8px]">{item.month}</span>
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col gap-[4px] leading-[1.25]">
                          <p className="font-bold text-[13px] text-[#142c2b] truncate">{item.title}</p>
                          <p className="font-medium text-[11px] text-[#526965] truncate">{item.timeLabel}</p>
                        </div>
                      </button>
                    </div>
                  );
                })
              ) : (
                <p className="p-4 text-[12px] text-[#526965]">Belum ada jadwal mengajar.</p>
              )}
              <div className="bg-[#dde8e4] h-px w-full" />
              <div className="px-[14px] py-[14px] md:px-[18px] md:py-[15px] w-full">
                <button
                  type="button"
                  onClick={() => onNavigate("jadwal")}
                  className="inline-flex items-center gap-[5px] font-bold text-[12px] leading-[1.25] text-[#11614f] hover:underline cursor-pointer"
                >
                  <span>Lihat jadwal lengkap</span>
                  <img src="/assets/ikon-arrow-link-guru.svg" width={15} height={15} className="svg-exact w-[15px] h-[15px]" alt="" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
