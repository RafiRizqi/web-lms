import { prisma } from "@/lib/prisma";
import { evaluateCourseDrip, normalizeContentType, normalizeDripMode } from "@/lib/drip";
import { formatDateLabelId, getTaskVisuals, safeJsonParse } from "@/lib/format";
import type {
  AdminBootstrap,
  AdminModuleItem,
  AuthUser,
  BootstrapPayload,
  GuruBootstrap,
  LessonItem,
  LessonProgressStatus,
  Role,
  SiswaBootstrap,
} from "@/types/lms";

function mapAdminLesson(l: {
  id: string;
  moduleId: string;
  sortOrder: number;
  title: string;
  duration: string;
  summary: string;
  contentType: string;
  contentBody: string;
  mediaUrl: string | null;
  pointsJson: string;
  tip: string | null;
  dripMode: string;
  unlockAt: Date | null;
  requirePrevious: boolean;
}): LessonItem {
  return {
    id: l.id,
    moduleId: l.moduleId,
    sortOrder: l.sortOrder,
    title: l.title,
    duration: l.duration,
    summary: l.summary,
    contentType: normalizeContentType(l.contentType),
    contentBody: l.contentBody,
    mediaUrl: l.mediaUrl ?? "",
    points: safeJsonParse<string[]>(l.pointsJson, []),
    tip: l.tip ?? "",
    dripMode: normalizeDripMode(l.dripMode),
    unlockAt: l.unlockAt ? l.unlockAt.toISOString() : null,
    requirePrevious: l.requirePrevious,
  };
}

export async function buildBootstrapPayload(user: AuthUser): Promise<BootstrapPayload> {
  const dateLabel = formatDateLabelId();

  if (user.role === "admin") {
    const [users, courses, modules, lessons, enrollments, assignments, schedules, announcements, totalSubmissions] =
      await Promise.all([
        prisma.user.findMany({ orderBy: [{ role: "asc" }, { fullName: "asc" }] }),
        prisma.course.findMany({
          include: { teacher: { select: { name: true, fullName: true } } },
          orderBy: { title: "asc" },
        }),
        prisma.module.findMany({ orderBy: { sortOrder: "asc" } }),
        prisma.lesson.findMany({ orderBy: { sortOrder: "asc" } }),
        prisma.enrollment.findMany(),
        prisma.assignment.findMany({
          include: {
            course: { select: { title: true } },
            creator: { select: { name: true } },
            submissions: { select: { score: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.schedule.findMany({
          include: { course: { select: { title: true } } },
          orderBy: { day: "asc" },
        }),
        prisma.announcement.findMany({
          include: {
            course: { select: { title: true } },
            author: { select: { name: true } },
          },
          orderBy: { id: "desc" },
        }),
        prisma.submission.count(),
      ]);

    const roleOrder: Record<string, number> = { admin: 1, guru: 2, siswa: 3 };
    const sortedUsers = [...users].sort((a, b) => {
      const diff = (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9);
      return diff !== 0 ? diff : a.fullName.localeCompare(b.fullName);
    });

    const lessonsByModule = new Map<string, LessonItem[]>();
    for (const l of lessons) {
      const list = lessonsByModule.get(l.moduleId) ?? [];
      list.push(mapAdminLesson(l));
      lessonsByModule.set(l.moduleId, list);
    }

    const modulesByCourse = new Map<string, AdminModuleItem[]>();
    for (const m of modules) {
      const list = modulesByCourse.get(m.courseId) ?? [];
      list.push({
        id: m.id,
        sortOrder: m.sortOrder,
        title: m.title,
        description: m.description,
        dripMode: normalizeDripMode(m.dripMode),
        unlockAt: m.unlockAt ? m.unlockAt.toISOString() : null,
        requirePrevious: m.requirePrevious,
        lessons: lessonsByModule.get(m.id) ?? [],
      });
      modulesByCourse.set(m.courseId, list);
    }

    const enrolledByCourse = new Map<string, number[]>();
    for (const e of enrollments) {
      const list = enrolledByCourse.get(e.courseId) ?? [];
      list.push(e.studentId);
      enrolledByCourse.set(e.courseId, list);
    }

    const payload: AdminBootstrap = {
      user,
      dateLabel,
      stats: {
        totalUsers: sortedUsers.length,
        adminCount: sortedUsers.filter((u) => u.role === "admin").length,
        guruCount: sortedUsers.filter((u) => u.role === "guru").length,
        siswaCount: sortedUsers.filter((u) => u.role === "siswa").length,
        totalCourses: courses.length,
        totalModules: modules.length,
        totalLessons: lessons.length,
        totalAssignments: assignments.length,
        totalSubmissions,
        totalSchedules: schedules.length,
      },
      users: sortedUsers.map((u) => ({
        id: u.id,
        email: u.email,
        role: u.role as Role,
        name: u.name,
        fullName: u.fullName,
        title: u.title,
      })),
      courses: courses.map((c) => {
        const cMods = modulesByCourse.get(c.id) ?? [];
        const enrolledIds = enrolledByCourse.get(c.id) ?? [];
        const lessonCount = cMods.reduce((sum, m) => sum + m.lessons.length, 0);
        return {
          id: c.id,
          title: c.title,
          category: c.category,
          coverBg: c.coverBg,
          catColor: c.catColor,
          icon: c.icon,
          duration: c.duration,
          description: c.description,
          teacherId: c.teacherId,
          teacherName: c.teacher.fullName,
          teacherShortName: c.teacher.name,
          enrolledStudentIds: enrolledIds,
          studentCount: enrolledIds.length,
          moduleCount: cMods.length,
          lessonCount,
          modules: cMods,
        };
      }),
      assignments: assignments.map((a) => ({
        id: a.id,
        courseId: a.courseId,
        courseTitle: a.course.title,
        title: a.title,
        type: a.type,
        description: a.description,
        dueLabel: a.dueLabel,
        creatorName: a.creator?.name ?? "Guru (Nonaktif)",
        createdAt: a.createdAt,
        submissionCount: a.submissions.length,
        pendingCount: a.submissions.filter((s) => s.score === null).length,
      })),
      schedules: schedules.map((s) => ({
        id: s.id,
        courseId: s.courseId,
        courseTitle: s.course.title,
        day: s.day,
        month: s.month,
        title: s.title,
        timeLabel: s.timeLabel,
        type: s.type,
        tone: s.tone,
      })),
      announcements: announcements.map((a) => ({
        id: a.id,
        courseId: a.courseId,
        courseTitle: a.course.title,
        authorName: a.author?.name ?? "Guru (Nonaktif)",
        message: a.message,
        createdAt: a.createdAt,
      })),
    };

    return payload;
  }

  if (user.role === "siswa") {
    const enrollments = await prisma.enrollment.findMany({
      where: { studentId: user.id },
      include: {
        course: {
          include: {
            teacher: { select: { name: true } },
            modules: {
              orderBy: { sortOrder: "asc" },
              include: {
                lessons: { orderBy: { sortOrder: "asc" } },
              },
            },
          },
        },
      },
      orderBy: { course: { title: "asc" } },
    });

    const enrolledCourseIds = enrollments.map((e) => e.courseId);

    const [progressRows, notesRows, assignments, submissions, schedules, announcements, discussions] = await Promise.all([
      prisma.lessonProgress.findMany({ where: { userId: user.id } }),
      prisma.lessonNote.findMany({ where: { userId: user.id } }),
      enrolledCourseIds.length > 0
        ? prisma.assignment.findMany({
            where: { courseId: { in: enrolledCourseIds } },
            include: { course: { select: { title: true } } },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      prisma.submission.findMany({ where: { studentId: user.id } }),
      enrolledCourseIds.length > 0
        ? prisma.schedule.findMany({
            where: { courseId: { in: enrolledCourseIds } },
            include: { course: { select: { title: true } } },
            orderBy: { day: "asc" },
          })
        : Promise.resolve([]),
      enrolledCourseIds.length > 0
        ? prisma.announcement.findMany({
            where: { courseId: { in: enrolledCourseIds } },
            include: {
              course: { select: { title: true } },
              author: { select: { name: true } },
            },
            orderBy: { id: "desc" },
          })
        : Promise.resolve([]),
      enrolledCourseIds.length > 0
        ? prisma.discussionPost.findMany({
            where: { courseId: { in: enrolledCourseIds } },
            include: {
              author: { select: { id: true, name: true, role: true } },
              replies: {
                include: { author: { select: { id: true, name: true, role: true } } },
                orderBy: { createdAt: "asc" },
              },
            },
            orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
          })
        : Promise.resolve([]),
    ]);

    const notesMap: Record<string, string> = {};
    for (const n of notesRows) {
      notesMap[n.lessonId] = n.note;
    }

    const subsByAssign = new Map(submissions.map((s) => [s.assignmentId, s]));
    const progressByLesson = new Map(progressRows.map((p) => [p.lessonId, p]));
    const now = new Date();

    const payload: SiswaBootstrap = {
      user,
      dateLabel,
      courses: enrollments.map((e) => {
        const c = e.course;
        const completedIds = progressRows
          .filter((p) => p.courseId === c.id && p.status === "completed")
          .map((p) => p.lessonId);
        const inProgressIds = progressRows
          .filter((p) => p.courseId === c.id && p.status === "in_progress")
          .map((p) => p.lessonId);
        const drip = evaluateCourseDrip(c.modules, completedIds, now);

        const mappedModules = c.modules.map((m) => {
          const mStatus = drip.moduleStatus.get(m.id);
          return {
            id: m.id,
            sortOrder: m.sortOrder,
            title: m.title,
            description: m.description,
            dripMode: normalizeDripMode(m.dripMode),
            unlockAt: m.unlockAt ? m.unlockAt.toISOString() : null,
            requirePrevious: m.requirePrevious,
            isLocked: mStatus?.isLocked ?? false,
            lockReasons: mStatus?.lockReasons ?? [],
            lessons: m.lessons.map((l) => {
              const lStatus = drip.lessonStatus.get(l.id);
              const isLocked = lStatus?.isLocked ?? false;
              const progRow = progressByLesson.get(l.id);
              const progressStatus: LessonProgressStatus =
                progRow?.status === "completed"
                  ? "completed"
                  : progRow?.status === "in_progress"
                  ? "in_progress"
                  : "not_started";
              return {
                id: l.id,
                moduleId: l.moduleId,
                sortOrder: l.sortOrder,
                title: l.title,
                duration: l.duration,
                summary: l.summary,
                contentType: normalizeContentType(l.contentType),
                contentBody: isLocked ? "" : l.contentBody,
                mediaUrl: isLocked ? null : l.mediaUrl,
                points: isLocked ? [] : safeJsonParse<string[]>(l.pointsJson, []),
                tip: isLocked ? null : l.tip,
                dripMode: normalizeDripMode(l.dripMode),
                unlockAt: l.unlockAt ? l.unlockAt.toISOString() : null,
                requirePrevious: l.requirePrevious,
                isLocked,
                lockedBySchedule: lStatus?.lockedBySchedule ?? false,
                lockedByPrerequisite: lStatus?.lockedByPrerequisite ?? false,
                lockReasons: lStatus?.lockReasons ?? [],
                prerequisiteLessonId: lStatus?.prerequisiteLessonId ?? null,
                prerequisiteLessonTitle: lStatus?.prerequisiteLessonTitle ?? null,
                progressStatus,
                lastVideoSeconds: isLocked ? 0 : progRow?.lastVideoSeconds ?? 0,
                videoDurationSecs: isLocked ? null : progRow?.videoDurationSecs ?? null,
                completedAt: isLocked ? null : progRow?.completedAt ?? null,
              };
            }),
          };
        });

        const flatLessons = mappedModules.flatMap((m) => m.lessons);
        const existingLast = flatLessons.find((l) => l.id === e.lastLessonId && !l.isLocked);
        const firstUnlocked = flatLessons.find((l) => !l.isLocked);
        const defaultLessonId = existingLast?.id ?? firstUnlocked?.id ?? flatLessons[0]?.id ?? null;

        return {
          id: c.id,
          title: c.title,
          category: c.category,
          coverBg: c.coverBg,
          catColor: c.catColor,
          motifDesktop: c.motifDesktop,
          motifMobile: c.motifMobile,
          icon: c.icon,
          duration: c.duration,
          description: c.description,
          instructor: c.teacher.name,
          lastLessonId: defaultLessonId,
          completedLessonIds: completedIds,
          inProgressLessonIds: inProgressIds,
          totalLessons: flatLessons.length,
          modules: mappedModules,
        };
      }),
      notes: notesMap,
      assignments: assignments.map((a) => {
        const sub = subsByAssign.get(a.id);
        return {
          id: a.id,
          courseId: a.courseId,
          courseTitle: a.course.title,
          title: a.title,
          type: a.type,
          description: a.description,
          dueLabel: a.dueLabel,
          createdAt: a.createdAt,
          submission: sub
            ? {
                id: sub.id,
                answer: sub.answer,
                submittedAt: sub.submittedAt,
                score: sub.score,
                feedback: sub.feedback,
                gradedAt: sub.gradedAt,
              }
            : null,
        };
      }),
      schedules: schedules.map((s) => ({
        id: s.id,
        courseId: s.courseId,
        courseTitle: s.course.title,
        day: s.day,
        month: s.month,
        title: s.title,
        timeLabel: s.timeLabel,
        type: s.type,
        tone: s.tone,
      })),
      announcements: announcements.map((a) => ({
        id: a.id,
        courseId: a.courseId,
        courseTitle: a.course.title,
        authorName: a.author?.name ?? "Guru (Nonaktif)",
        message: a.message,
        createdAt: a.createdAt,
      })),
      discussions: discussions.map((d) => ({
        id: d.id,
        courseId: d.courseId,
        authorId: d.authorId,
        authorName: d.author?.name ?? "Pengguna",
        authorRole: (d.author?.role as Role) ?? "siswa",
        title: d.title,
        content: d.content,
        isPinned: d.isPinned,
        isResolved: d.isResolved,
        createdAt: d.createdAt,
        replies: d.replies.map((r) => ({
          id: r.id,
          postId: r.postId,
          authorId: r.authorId,
          authorName: r.author?.name ?? "Pengguna",
          authorRole: (r.author?.role as Role) ?? "siswa",
          content: r.content,
          createdAt: r.createdAt,
        })),
      })),
    };

    return payload;
  }

  // Role: Guru
  const teacherCourses = await prisma.course.findMany({
    where: { teacherId: user.id },
    include: {
      modules: {
        orderBy: { sortOrder: "asc" },
        include: { lessons: { orderBy: { sortOrder: "asc" } } },
      },
      enrollments: {
        include: { student: { select: { id: true, fullName: true, email: true } } },
        orderBy: { student: { fullName: "asc" } },
      },
    },
    orderBy: { title: "asc" },
  });

  const teacherCourseIds = teacherCourses.map((c) => c.id);

  const [progressGroups, assignments, schedules, announcements, discussions] = await Promise.all([
    teacherCourseIds.length > 0
      ? prisma.lessonProgress.groupBy({
          by: ["courseId", "userId"],
          where: { courseId: { in: teacherCourseIds }, status: "completed" },
          _count: { lessonId: true },
        })
      : Promise.resolve([]),
    teacherCourseIds.length > 0
      ? prisma.assignment.findMany({
          where: { courseId: { in: teacherCourseIds } },
          include: {
            course: { select: { title: true, category: true, coverBg: true } },
            submissions: {
              include: { student: { select: { fullName: true } } },
              orderBy: { submittedAt: "desc" },
            },
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    teacherCourseIds.length > 0
      ? prisma.schedule.findMany({
          where: { courseId: { in: teacherCourseIds } },
          include: { course: { select: { title: true } } },
          orderBy: { day: "asc" },
        })
      : Promise.resolve([]),
    teacherCourseIds.length > 0
      ? prisma.announcement.findMany({
          where: { courseId: { in: teacherCourseIds } },
          include: {
            course: { select: { title: true } },
            author: { select: { name: true } },
          },
          orderBy: { id: "desc" },
        })
      : Promise.resolve([]),
    teacherCourseIds.length > 0
      ? prisma.discussionPost.findMany({
          where: { courseId: { in: teacherCourseIds } },
          include: {
            author: { select: { id: true, name: true, role: true } },
            replies: {
              include: { author: { select: { id: true, name: true, role: true } } },
              orderBy: { createdAt: "asc" },
            },
          },
          orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        })
      : Promise.resolve([]),
  ]);

  const progressMap = new Map<string, number>();
  for (const g of progressGroups) {
    progressMap.set(`${g.courseId}::${g.userId}`, g._count.lessonId);
  }

  const enrolledSetByCourse = new Map<string, Set<number>>();
  const classes = teacherCourses.map((c) => {
    const enrolledSet = new Set(c.enrollments.map((e) => e.studentId));
    enrolledSetByCourse.set(c.id, enrolledSet);
    const totalLessons = c.modules.reduce((sum, m) => sum + m.lessons.length, 0);

    const roster = c.enrollments.map((e) => {
      const doneLessons = progressMap.get(`${c.id}::${e.studentId}`) ?? 0;
      const progress = totalLessons > 0 ? Math.round((doneLessons / totalLessons) * 100) : 0;
      return {
        id: e.student.id,
        name: e.student.fullName,
        email: e.student.email,
        doneLessons,
        totalLessons,
        progress,
        status: (progress === 100 && totalLessons > 0 ? "Selesai" : "Aktif") as "Selesai" | "Aktif",
      };
    });

    const avgProgress =
      roster.length > 0 ? Math.round(roster.reduce((sum, r) => sum + r.progress, 0) / roster.length) : 0;

    return {
      id: c.id,
      title: c.title,
      category: c.category,
      coverBg: c.coverBg,
      catColor: c.catColor,
      icon: c.icon,
      duration: c.duration,
      description: c.description,
      studentCount: roster.length,
      avgProgress,
      moduleCount: c.modules.length,
      lessonCount: totalLessons,
      modules: c.modules.map((m) => ({
        id: m.id,
        sortOrder: m.sortOrder,
        title: m.title,
        description: m.description,
        dripMode: normalizeDripMode(m.dripMode),
        unlockAt: m.unlockAt ? m.unlockAt.toISOString() : null,
        requirePrevious: m.requirePrevious,
        lessons: m.lessons.map(mapAdminLesson),
      })),
      roster,
    };
  });

  const gradingQueue = assignments.map((a) => {
    const enrolledSet = enrolledSetByCourse.get(a.courseId) ?? new Set<number>();
    const activeSubs = a.submissions.filter((s) => enrolledSet.has(s.studentId));
    const visuals = getTaskVisuals(a.course.category);

    return {
      id: a.id,
      title: a.title,
      type: a.type,
      description: a.description,
      courseId: a.courseId,
      courseTitle: a.course.title,
      dueLabel: a.dueLabel,
      bg: a.course.coverBg,
      iconDesktop: visuals.iconDesktop,
      iconMobile: visuals.iconMobile,
      submitted: activeSubs.length,
      total: enrolledSet.size,
      pendingCount: activeSubs.filter((s) => s.score === null).length,
      submissions: activeSubs.map((s) => ({
        id: s.id,
        studentId: s.studentId,
        studentName: s.student.fullName,
        submittedAt: s.submittedAt,
        answer: s.answer,
        score: s.score,
        feedback: s.feedback ?? "",
        gradedAt: s.gradedAt,
      })),
    };
  });

  const payload: GuruBootstrap = {
    user,
    dateLabel,
    classes,
    gradingQueue,
    schedules: schedules.map((s) => ({
      id: s.id,
      courseId: s.courseId,
      courseTitle: s.course.title,
      day: s.day,
      month: s.month,
      title: s.title,
      timeLabel: s.timeLabel,
      type: s.type,
      tone: s.tone,
    })),
    announcements: announcements.map((a) => ({
      id: a.id,
      courseId: a.courseId,
      courseTitle: a.course.title,
      authorName: a.author?.name ?? "Guru (Nonaktif)",
      message: a.message,
      createdAt: a.createdAt,
    })),
    discussions: discussions.map((d) => ({
      id: d.id,
      courseId: d.courseId,
      authorId: d.authorId,
      authorName: d.author?.name ?? "Pengguna",
      authorRole: (d.author?.role as Role) ?? "siswa",
      title: d.title,
      content: d.content,
      isPinned: d.isPinned,
      isResolved: d.isResolved,
      createdAt: d.createdAt,
      replies: d.replies.map((r) => ({
        id: r.id,
        postId: r.postId,
        authorId: r.authorId,
        authorName: r.author?.name ?? "Pengguna",
        authorRole: (r.author?.role as Role) ?? "siswa",
        content: r.content,
        createdAt: r.createdAt,
      })),
    })),
  };

  return payload;
}
