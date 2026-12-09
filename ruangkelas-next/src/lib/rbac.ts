import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession, type SessionContext } from "@/lib/auth";
import { verifyStudentLessonAccess } from "@/lib/student-lesson";
import {
  getRoleHomePath,
  hasAnyPermission,
  hasPermission,
  isValidRole,
  ROLE_METADATA,
  ROLE_PERMISSIONS,
  VALID_ROLES,
  type Permission,
  type RoleMeta,
} from "@/lib/rbac-policy";
import type { AuthUser } from "@/types/lms";

export {
  getRoleHomePath,
  hasAnyPermission,
  hasPermission,
  isValidRole,
  ROLE_METADATA,
  ROLE_PERMISSIONS,
  VALID_ROLES,
  type Permission,
  type RoleMeta,
};

type AuthResult = { ok: true; session: SessionContext } | { ok: false; response: NextResponse };

export async function requireAuth(): Promise<AuthResult> {
  const session = await getCurrentSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Silakan login terlebih dahulu." }, { status: 401 }),
    };
  }
  return { ok: true, session };
}

export async function requirePermission(permission: Permission): Promise<AuthResult> {
  const auth = await requireAuth();
  if (!auth.ok) return auth;

  if (!hasPermission(auth.session.user.role, permission)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Akses ditolak (RBAC): Peran Anda tidak memiliki izin untuk aksi ini." },
        { status: 403 }
      ),
    };
  }

  return auth;
}

export async function requireAnyPermission(permissions: readonly Permission[]): Promise<AuthResult> {
  const auth = await requireAuth();
  if (!auth.ok) return auth;

  if (!hasAnyPermission(auth.session.user.role, permissions)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Akses ditolak (RBAC): Peran Anda tidak memiliki izin untuk aksi ini." },
        { status: 403 }
      ),
    };
  }

  return auth;
}

export async function assertTeacherOwnsCourse(userId: number, courseId: string) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 }),
    };
  }
  if (course.teacherId !== userId) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Akses ditolak: Anda hanya dapat mengelola kelas milik sendiri." },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, course };
}

export async function assertTeacherOwnsModule(userId: number, moduleId: string) {
  const mod = await prisma.module.findUnique({
    where: { id: moduleId },
    include: { course: { select: { id: true, teacherId: true } } },
  });
  if (!mod) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Modul tidak ditemukan." }, { status: 404 }),
    };
  }
  if (mod.course.teacherId !== userId) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Akses ditolak: Anda hanya dapat mengelola modul pada kelas milik sendiri." },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, module: mod };
}

export async function assertTeacherOwnsLesson(userId: number, lessonId: string) {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: { course: { select: { teacherId: true } } },
  });
  if (!lesson) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Pelajaran tidak ditemukan." }, { status: 404 }),
    };
  }
  if (lesson.course.teacherId !== userId) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Akses ditolak: Anda hanya dapat mengelola pelajaran pada kelas milik sendiri." },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, lesson };
}

export async function assertTeacherOwnsAssignment(userId: number, assignmentId: string) {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: { course: { select: { teacherId: true } } },
  });
  if (!assignment) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Asesmen tidak ditemukan." }, { status: 404 }),
    };
  }
  if (assignment.course.teacherId !== userId) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Akses ditolak: Anda hanya dapat mengelola asesmen pada kelas milik sendiri." },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, assignment };
}

export async function assertTeacherOwnsSubmission(userId: number, submissionId: string) {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: {
      assignment: {
        include: {
          course: { select: { teacherId: true } },
        },
      },
    },
  });
  if (!submission) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Pengumpulan tidak ditemukan." }, { status: 404 }),
    };
  }
  if (submission.assignment.course.teacherId !== userId) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Akses ditolak: Anda hanya dapat mengoreksi tugas pada kelas milik sendiri." },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, submission };
}

export async function assertTeacherOwnsAnnouncement(userId: number, annId: number) {
  const announcement = await prisma.announcement.findUnique({
    where: { id: annId },
    include: { course: { select: { teacherId: true } } },
  });
  if (!announcement) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Pengumuman tidak ditemukan." }, { status: 404 }),
    };
  }
  if (announcement.course.teacherId !== userId) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Akses ditolak: Anda hanya dapat mengelola pengumuman pada kelas milik sendiri." },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, announcement };
}

export async function assertTeacherOwnsSchedule(userId: number, scheduleId: string) {
  const schedule = await prisma.schedule.findUnique({
    where: { id: scheduleId },
    include: { course: { select: { teacherId: true } } },
  });
  if (!schedule) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Jadwal tidak ditemukan." }, { status: 404 }),
    };
  }
  if (schedule.course.teacherId !== userId) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Akses ditolak: Anda hanya dapat mengelola jadwal pada kelas milik sendiri." },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, schedule };
}

export async function assertStudentEnrolled(userId: number, courseId: string) {
  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { id: true } });
  if (!course) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 }),
    };
  }
  const enrollment = await prisma.enrollment.findUnique({
    where: { courseId_studentId: { courseId, studentId: userId } },
  });
  if (!enrollment) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Akses ditolak: Anda tidak terdaftar pada kelas ini." },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, enrollment };
}

export async function assertStudentOwnsSubmission(studentId: number, submissionId: string) {
  const submission = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: {
      assignment: {
        select: { id: true, courseId: true, title: true, passingGrade: true, assessmentKind: true },
      },
    },
  });
  if (!submission) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Pengumpulan tidak ditemukan." }, { status: 404 }),
    };
  }
  if (submission.studentId !== studentId) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Akses ditolak: Anda hanya dapat melihat pengumpulan milik sendiri." },
        { status: 403 }
      ),
    };
  }
  const enrollment = await prisma.enrollment.findUnique({
    where: { courseId_studentId: { courseId: submission.assignment.courseId, studentId } },
    select: { courseId: true },
  });
  if (!enrollment) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Akses ditolak: Anda tidak terdaftar pada kelas ini." },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, submission };
}

export async function verifyRoleLessonMediaAccess(user: AuthUser, lessonId: string) {
  if (user.role === "siswa") {
    return verifyStudentLessonAccess(user.id, lessonId);
  }
  if (user.role === "guru") {
    const owned = await assertTeacherOwnsLesson(user.id, lessonId);
    if (!owned.ok) return owned;
    return { ok: true as const, lesson: { id: owned.lesson.id, courseId: owned.lesson.courseId } };
  }
  if (hasPermission(user.role, "courses:moderate_all")) {
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { id: true, courseId: true },
    });
    if (!lesson) {
      return {
        ok: false as const,
        response: NextResponse.json({ error: "Pelajaran tidak ditemukan." }, { status: 404 }),
      };
    }
    return { ok: true as const, lesson };
  }
  return {
    ok: false as const,
    response: NextResponse.json({ error: "Akses ditolak." }, { status: 403 }),
  };
}

export async function assertCanAccessCourse(user: AuthUser, courseId: string) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 }),
    };
  }
  if (hasPermission(user.role, "courses:moderate_all")) {
    return { ok: true as const, course };
  }
  if (user.role === "guru") {
    if (course.teacherId !== user.id) {
      return {
        ok: false as const,
        response: NextResponse.json(
          { error: "Akses ditolak: Kelas ini diajar oleh guru lain." },
          { status: 403 }
        ),
      };
    }
    return { ok: true as const, course };
  }
  if (user.role === "siswa") {
    const enrollment = await prisma.enrollment.findUnique({
      where: { courseId_studentId: { courseId, studentId: user.id } },
    });
    if (!enrollment) {
      return {
        ok: false as const,
        response: NextResponse.json(
          { error: "Akses ditolak: Anda tidak terdaftar pada kelas ini." },
          { status: 403 }
        ),
      };
    }
    return { ok: true as const, course };
  }
  return {
    ok: false as const,
    response: NextResponse.json({ error: "Akses ditolak." }, { status: 403 }),
  };
}
