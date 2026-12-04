export function formatNowId(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()} · ${hh}.${mm} WIB`;
}

export function formatDateLabelId(): string {
  const now = new Date();
  const days = ["MINGGU", "SENIN", "SELASA", "RABU", "KAMIS", "JUMAT", "SABTU"];
  const months = [
    "JANUARI",
    "FEBRUARI",
    "MARET",
    "APRIL",
    "MEI",
    "JUNI",
    "JULI",
    "AGUSTUS",
    "SEPTEMBER",
    "OKTOBER",
    "NOVEMBER",
    "DESEMBER",
  ];
  return `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
}

export function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

export function getCategoryVisuals(category: string) {
  const cat = String(category || "DESAIN").toUpperCase();
  if (cat === "DATA") {
    return {
      category: "DATA",
      coverBg: "#e9eaf8",
      catColor: "#493e91",
      motifDesktop: "/assets/motif-data.svg",
      motifMobile: "/assets/motif-data-mobile.svg",
      icon: "/assets/ikon-class-data.svg",
    };
  }
  if (cat === "SOFT SKILL") {
    return {
      category: "SOFT SKILL",
      coverBg: "#f9edd8",
      catColor: "#805023",
      motifDesktop: "/assets/motif-softskill.svg",
      motifMobile: "/assets/motif-softskill-mobile.svg",
      icon: "/assets/ikon-class-chat.svg",
    };
  }
  return {
    category: "DESAIN",
    coverBg: "#ddf1e9",
    catColor: "#11614f",
    motifDesktop: "/assets/motif-desain.svg",
    motifMobile: "/assets/motif-desain-mobile.svg",
    icon: "/assets/ikon-class-design.svg",
  };
}

export function getTaskVisuals(category: string) {
  const cat = String(category || "DESAIN").toUpperCase();
  if (cat === "DATA") {
    return { iconDesktop: "/assets/ikon-class-data.svg", iconMobile: "/assets/ikon-class-data.svg" };
  }
  if (cat === "SOFT SKILL") {
    return { iconDesktop: "/assets/ikon-class-chat.svg", iconMobile: "/assets/ikon-class-chat.svg" };
  }
  return { iconDesktop: "/assets/ikon-task-teal.svg", iconMobile: "/assets/ikon-task-teal-mobile.svg" };
}

export function getToneClasses(tone: string): string {
  if (tone === "amber") return "bg-[#fceddd] text-[#805023]";
  if (tone === "indigo") return "bg-[#e9eaf8] text-[#493e91]";
  return "bg-[#ddf1e9] text-[#11614f]";
}
