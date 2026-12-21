import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CardCornerMotif } from '../components/CalmOrnaments';
import { ClassQuizzesTab } from '../components/ClassQuizzesTab';
import { ConfirmModal } from '../components/ConfirmModal';
import { CopyToClassModal } from '../components/CopyToClassModal';
import { DiscussionBox } from '../components/DiscussionBox';
import {
  IconCheck,
  IconDownload,
  IconExternalLink,
  IconPaperclip,
  IconPlus,
  IconTrash,
} from '../components/Icons';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import {
  apiRequest,
  getAuthenticatedDownloadUrl,
  getAuthenticatedFileUrl,
} from '../lib/api';
import { subscribeRealtime } from '../lib/realtime';
import {
  DAY_NAMES,
  extractYouTubeEmbedUrl,
  formatDateId,
  formatDateTimeId,
  getAttendanceBadgeClass,
  getAttendanceLabel,
  toLocalDateInputValue,
  toLocalDateTimeInputValue,
} from '../lib/format';

interface MaterialItem {
  id: number;
  session_id: number;
  title: string;
  content: string;
  file_path: string | null;
  file_name: string | null;
  external_url: string | null;
  author_name: string;
  comment_count: number;
  completed_count?: number;
  my_completed?: boolean;
  my_completed_at?: string | null;
  created_at: string;
}

interface AttendanceRecord {
  id?: number;
  record_id?: number | null;
  student_id: number;
  identifier?: string;
  full_name?: string;
  status: 'hadir' | 'izin' | 'sakit' | 'alpha' | null;
  note: string | null;
  attachment_path: string | null;
  attachment_name: string | null;
  marked_via: string | null;
  updated_at?: string | null;
}

interface SessionItem {
  id: number;
  class_id: number;
  meeting_number: number;
  title: string;
  session_date: string;
  summary: string;
  attendance_open: number;
  attendance_closes_at: string | null;
  materials: MaterialItem[];
  myAttendance: AttendanceRecord | null;
  attendanceSummary: {
    hadir: number | null;
    izin: number | null;
    sakit: number | null;
    alpha: number | null;
    marked: number;
  } | null;
}

interface SubmissionItem {
  id?: number;
  submission_id?: number | null;
  student_id: number;
  identifier?: string;
  full_name?: string;
  text_answer: string | null;
  link_url: string | null;
  file_path: string | null;
  file_name: string | null;
  submitted_at: string | null;
  is_late: number | null;
  score: number | null;
  feedback: string | null;
  revision_requested?: number;
  revision_note?: string;
  revision_count?: number;
  graded_at?: string | null;
}

interface AssignmentItem {
  id: number;
  class_id: number;
  session_id: number | null;
  meeting_number: number | null;
  session_title: string | null;
  title: string;
  instructions: string;
  attachment_path: string | null;
  attachment_name: string | null;
  due_at: string;
  max_score: number;
  submission_count: number;
  graded_count: number;
  comment_count: number;
  mySubmission?: SubmissionItem | null;
}

interface ClassDetailPayload {
  class: {
    id: number;
    name: string;
    subject: string;
    description: string;
    term_name: string;
    teacher_name: string;
    teacher_identifier: string;
    join_code: string | null;
    join_code_enabled: number;
    canManage: boolean;
    schedules: Array<{
      id: number;
      day_of_week: number;
      start_time: string;
      end_time: string;
      room: string;
    }>;
  };
  students: Array<{
    id: number;
    identifier: string;
    full_name: string;
    email: string | null;
    enrolled_at: string;
  }>;
  sessions: SessionItem[];
  assignments: AssignmentItem[];
  announcements: Array<{
    id: number;
    title: string;
    body: string;
    author_name: string;
    created_at: string;
  }>;
}

interface AttendanceRecapRow {
  studentId: number;
  identifier: string;
  fullName: string;
  hadir: number;
  izin: number;
  sakit: number;
  alpha: number;
  belum: number;
  percentage: number;
}

type TabKey = 'pertemuan' | 'absensi' | 'tugas' | 'kuis' | 'pengumuman' | 'anggota';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'pertemuan', label: 'Materi' },
  { key: 'absensi', label: 'Absensi' },
  { key: 'tugas', label: 'Tugas' },
  { key: 'kuis', label: 'Kuis' },
  { key: 'pengumuman', label: 'Pengumuman' },
  { key: 'anggota', label: 'Anggota' },
];

export function ClassDetailPage() {
  const { id } = useParams();
  const classId = Number(id);
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (searchParams.get('tab') as TabKey) || 'pertemuan';
  const [activeTab, setActiveTab] = useState<TabKey>(
    TABS.some((t) => t.key === initialTab) ? initialTab : 'pertemuan',
  );

  const [data, setData] = useState<ClassDetailPayload | null>(null);
  const [recap, setRecap] = useState<AttendanceRecapRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState('');

  // Modal states: Session
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [sessTitle, setSessTitle] = useState('');
  const [sessDate, setSessDate] = useState(() => toLocalDateInputValue());
  const [sessSummary, setSessSummary] = useState('');
  const [sessSubmitting, setSessSubmitting] = useState(false);
  const [sessErr, setSessErr] = useState('');

  // Modal states: Material
  const [matSessionId, setMatSessionId] = useState<number | null>(null);
  const [matTitle, setMatTitle] = useState('');
  const [matContent, setMatContent] = useState('');
  const [matUrl, setMatUrl] = useState('');
  const [matFile, setMatFile] = useState<File | null>(null);
  const [matSubmitting, setMatSubmitting] = useState(false);
  const [matErr, setMatErr] = useState('');

  // Modal states: Student Self Attendance
  const [selfAttSession, setSelfAttSession] = useState<SessionItem | null>(null);
  const [selfStatus, setSelfStatus] = useState<'hadir' | 'izin' | 'sakit'>('hadir');
  const [selfNote, setSelfNote] = useState('');
  const [selfFile, setSelfFile] = useState<File | null>(null);
  const [selfSubmitting, setSelfSubmitting] = useState(false);
  const [selfErr, setSelfErr] = useState('');

  // Modal states: Teacher Manual Attendance
  const [manageAttSession, setManageAttSession] = useState<SessionItem | null>(null);
  const [attRecords, setAttRecords] = useState<AttendanceRecord[]>([]);
  const [attDraft, setAttDraft] = useState<Record<number, { status: string; note: string }>>({});
  const [attLoading, setAttLoading] = useState(false);
  const [attSaving, setAttSaving] = useState(false);
  const [attErr, setAttErr] = useState('');
  const [attStaleNotice, setAttStaleNotice] = useState(false);

  // Modal states: Create Assignment
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignTitle, setAssignTitle] = useState('');
  const [assignInstructions, setAssignInstructions] = useState('');
  const [assignSessionId, setAssignSessionId] = useState('');
  const [assignDueAt, setAssignDueAt] = useState(() =>
    toLocalDateTimeInputValue(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)),
  );
  const [assignMaxScore, setAssignMaxScore] = useState('100');
  const [assignFile, setAssignFile] = useState<File | null>(null);
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [assignErr, setAssignErr] = useState('');

  // Modal states: Student Submission
  const [submitTarget, setSubmitTarget] = useState<AssignmentItem | null>(null);
  const [subText, setSubText] = useState('');
  const [subLink, setSubLink] = useState('');
  const [subFile, setSubFile] = useState<File | null>(null);
  const [subSubmitting, setSubSubmitting] = useState(false);
  const [subErr, setSubErr] = useState('');

  // Modal states: Teacher Grading
  const [gradeTarget, setGradeTarget] = useState<AssignmentItem | null>(null);
  const [gradeSubmissions, setGradeSubmissions] = useState<SubmissionItem[]>([]);
  const [gradeLoading, setGradeLoading] = useState(false);
  const [gradeDrafts, setGradeDrafts] = useState<Record<number, { score: string; feedback: string }>>({});
  const [gradeSavingId, setGradeSavingId] = useState<number | null>(null);
  const [gradeErr, setGradeErr] = useState('');
  const [gradeStaleNotice, setGradeStaleNotice] = useState(false);

  // Confirm destructive delete modal
  const [deleteConfirm, setDeleteConfirm] = useState<{
    kind: 'session' | 'material' | 'assignment';
    id: number;
    label: string;
  } | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);

  // Modal states: Class Announcement
  const [annModalOpen, setAnnModalOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annSubmitting, setAnnSubmitting] = useState(false);
  const [annErr, setAnnErr] = useState('');

  // Material completion tracker & multi-class copy
  const [togglingMatId, setTogglingMatId] = useState<number | null>(null);
  const [completionModal, setCompletionModal] = useState<{
    title: string;
    totalStudents: number;
    completedCount: number;
    students: Array<{
      student_id: number;
      identifier: string;
      full_name: string;
      completed_at: string | null;
    }>;
  } | null>(null);
  const [completionLoading, setCompletionLoading] = useState(false);
  const [copyItem, setCopyItem] = useState<{
    kind: 'material' | 'assignment';
    id: number;
    title: string;
    defaultDueAt?: string;
  } | null>(null);
  const [revisionSavingId, setRevisionSavingId] = useState<number | null>(null);

  const loadClass = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const [detailRes, recapRes] = await Promise.all([
        apiRequest<ClassDetailPayload>(`/classes/${classId}`),
        apiRequest<{ recap: AttendanceRecapRow[] }>(`/classes/${classId}/attendance-recap`),
      ]);
      setData(detailRes);
      setRecap(recapRes.recap);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Gagal memuat detail kelas.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [classId]);

  useEffect(() => {
    if (Number.isInteger(classId)) {
      void loadClass();
    }
  }, [classId, loadClass]);

  useEffect(() => {
    const param = searchParams.get('tab') as TabKey | null;
    if (param && TABS.some((t) => t.key === param) && param !== activeTab) {
      setActiveTab(param);
    }
  }, [searchParams, activeTab]);

  useEffect(() => {
    if (!Number.isInteger(classId)) return;
    const onClassEvent = (payload: Record<string, unknown>) => {
      if (payload.classId === undefined || Number(payload.classId) === classId) {
        void loadClass(true);
      }
    };
    const onAttendanceEvent = (payload: Record<string, unknown>) => {
      onClassEvent(payload);
      if (manageAttSession && Number(payload.sessionId) === manageAttSession.id) {
        setAttStaleNotice(true);
      }
    };
    const onAssignmentEvent = (payload: Record<string, unknown>) => {
      onClassEvent(payload);
      if (gradeTarget && Number(payload.assignmentId) === gradeTarget.id) {
        setGradeStaleNotice(true);
      }
    };
    const unsubs = [
      subscribeRealtime('attendance:updated', onAttendanceEvent),
      subscribeRealtime('assignment:updated', onAssignmentEvent),
      subscribeRealtime('material:updated', onClassEvent),
      subscribeRealtime('session:updated', onClassEvent),
      subscribeRealtime('announcement:updated', onClassEvent),
    ];
    return () => {
      for (const fn of unsubs) fn();
    };
  }, [classId, loadClass, manageAttSession, gradeTarget]);

  function selectTab(tab: TabKey) {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  }

  function showNotice(msg: string) {
    setFeedbackBanner(msg);
    setTimeout(() => setFeedbackBanner(''), 5000);
  }

  async function handleToggleJoinCode(regenerate = false) {
    if (!data) return;
    try {
      await apiRequest(`/classes/${classId}/join-code`, {
        method: 'PATCH',
        body: regenerate
          ? { regenerate: true }
          : { enabled: data.class.join_code_enabled !== 1 },
      });
      await loadClass();
      showNotice(regenerate ? 'Kode Kelas baru berhasil dibuat.' : 'Status Kode Kelas diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah Kode Kelas.');
    }
  }

  async function handleCreateSession(e: FormEvent) {
    e.preventDefault();
    setSessErr('');
    setSessSubmitting(true);
    try {
      await apiRequest(`/classes/${classId}/sessions`, {
        method: 'POST',
        body: { title: sessTitle.trim(), sessionDate: sessDate, summary: sessSummary.trim() },
      });
      setSessTitle('');
      setSessSummary('');
      setSessionModalOpen(false);
      await loadClass();
      showNotice('Pertemuan baru berhasil ditambahkan.');
    } catch (err) {
      setSessErr(err instanceof Error ? err.message : 'Gagal menambah pertemuan.');
    } finally {
      setSessSubmitting(false);
    }
  }

  async function executeDeleteConfirm() {
    if (!deleteConfirm) return;
    setDeletingItem(true);
    try {
      if (deleteConfirm.kind === 'session') {
        await apiRequest(`/sessions/${deleteConfirm.id}`, { method: 'DELETE' });
        showNotice('Pertemuan berhasil dihapus.');
      } else if (deleteConfirm.kind === 'material') {
        await apiRequest(`/materials/${deleteConfirm.id}`, { method: 'DELETE' });
        showNotice('Materi berhasil dihapus.');
      } else {
        await apiRequest(`/assignments/${deleteConfirm.id}`, { method: 'DELETE' });
        showNotice('Tugas berhasil dihapus.');
      }
      setDeleteConfirm(null);
      await loadClass();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus data.');
    } finally {
      setDeletingItem(false);
    }
  }

  async function handleCreateMaterial(e: FormEvent) {
    e.preventDefault();
    if (!matSessionId) return;
    setMatErr('');
    setMatSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', matTitle.trim());
      fd.append('content', matContent.trim());
      if (matUrl.trim()) fd.append('externalUrl', matUrl.trim());
      if (matFile) fd.append('file', matFile);

      await apiRequest(`/sessions/${matSessionId}/materials`, {
        method: 'POST',
        formData: fd,
      });
      setMatSessionId(null);
      setMatTitle('');
      setMatContent('');
      setMatUrl('');
      setMatFile(null);
      await loadClass();
      showNotice('Materi pembelajaran berhasil ditambahkan.');
    } catch (err) {
      setMatErr(err instanceof Error ? err.message : 'Gagal menambahkan materi.');
    } finally {
      setMatSubmitting(false);
    }
  }

  // Material delete handled via executeDeleteConfirm

  async function handleToggleAttendanceWindow(session: SessionItem, open: boolean, durationMinutes = 90) {
    try {
      await apiRequest(`/sessions/${session.id}/attendance-window`, {
        method: 'PATCH',
        body: { open, durationMinutes },
      });
      await loadClass();
      showNotice(
        open
          ? `Absensi mandiri Pertemuan ${session.meeting_number} dibuka selama ${durationMinutes} menit.`
          : `Absensi mandiri Pertemuan ${session.meeting_number} ditutup.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui status absensi.');
    }
  }

  function openSelfAttendance(session: SessionItem) {
    setSelfAttSession(session);
    const prevStatus = session.myAttendance?.status;
    setSelfStatus(
      prevStatus === 'izin' || prevStatus === 'sakit' ? prevStatus : 'hadir',
    );
    setSelfNote(session.myAttendance?.note || '');
    setSelfFile(null);
    setSelfErr('');
  }

  async function handleSubmitSelfAttendance(e: FormEvent) {
    e.preventDefault();
    if (!selfAttSession) return;
    setSelfErr('');
    setSelfSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('status', selfStatus);
      fd.append('note', selfNote.trim());
      if (selfFile) fd.append('attachment', selfFile);

      await apiRequest(`/sessions/${selfAttSession.id}/attendance/self`, {
        method: 'POST',
        formData: fd,
      });
      setSelfAttSession(null);
      await loadClass();
      showNotice('Absensi Anda berhasil dicatat.');
    } catch (err) {
      setSelfErr(err instanceof Error ? err.message : 'Gagal mengirim absensi.');
    } finally {
      setSelfSubmitting(false);
    }
  }

  async function openManageAttendance(session: SessionItem) {
    setManageAttSession(session);
    setAttLoading(true);
    setAttErr('');
    setAttStaleNotice(false);
    try {
      const res = await apiRequest<{ records: AttendanceRecord[] }>(
        `/sessions/${session.id}/attendance`,
      );
      setAttRecords(res.records);
      const draft: Record<number, { status: string; note: string }> = {};
      for (const r of res.records) {
        draft[r.student_id] = {
          status: r.status || 'hadir',
          note: r.note || '',
        };
      }
      setAttDraft(draft);
    } catch (err) {
      setAttErr(err instanceof Error ? err.message : 'Gagal memuat daftar absensi siswa.');
    } finally {
      setAttLoading(false);
    }
  }

  async function handleSaveManualAttendance(e: FormEvent) {
    e.preventDefault();
    if (!manageAttSession) return;
    setAttSaving(true);
    setAttErr('');
    try {
      const records = attRecords.map((r) => ({
        studentId: r.student_id,
        status: attDraft[r.student_id]?.status || 'alpha',
        note: attDraft[r.student_id]?.note || '',
      }));
      const res = await apiRequest<{ message: string }>(
        `/sessions/${manageAttSession.id}/attendance/manual`,
        { method: 'PUT', body: { records } },
      );
      setManageAttSession(null);
      await loadClass();
      showNotice(res.message);
    } catch (err) {
      setAttErr(err instanceof Error ? err.message : 'Gagal menyimpan absensi manual.');
    } finally {
      setAttSaving(false);
    }
  }

  async function handleCreateAssignment(e: FormEvent) {
    e.preventDefault();
    setAssignErr('');
    setAssignSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title', assignTitle.trim());
      fd.append('instructions', assignInstructions.trim());
      fd.append('dueAt', new Date(assignDueAt).toISOString());
      fd.append('maxScore', assignMaxScore);
      if (assignSessionId) fd.append('sessionId', assignSessionId);
      if (assignFile) fd.append('attachment', assignFile);

      await apiRequest(`/classes/${classId}/assignments`, {
        method: 'POST',
        formData: fd,
      });
      setAssignModalOpen(false);
      setAssignTitle('');
      setAssignInstructions('');
      setAssignSessionId('');
      setAssignFile(null);
      await loadClass();
      showNotice('Tugas baru berhasil diterbitkan dan notifikasi dikirim ke siswa.');
    } catch (err) {
      setAssignErr(err instanceof Error ? err.message : 'Gagal membuat tugas.');
    } finally {
      setAssignSubmitting(false);
    }
  }

  // Assignment delete handled via executeDeleteConfirm

  function openStudentSubmitModal(assignment: AssignmentItem) {
    setSubmitTarget(assignment);
    setSubText(assignment.mySubmission?.text_answer || '');
    setSubLink(assignment.mySubmission?.link_url || '');
    setSubFile(null);
    setSubErr('');
  }

  async function handleStudentSubmit(e: FormEvent) {
    e.preventDefault();
    if (!submitTarget) return;
    setSubErr('');
    setSubSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('textAnswer', subText.trim());
      fd.append('linkUrl', subLink.trim());
      if (subFile) fd.append('file', subFile);

      const res = await apiRequest<{ message: string }>(
        `/assignments/${submitTarget.id}/submit`,
        { method: 'POST', formData: fd },
      );
      setSubmitTarget(null);
      await loadClass();
      showNotice(res.message);
    } catch (err) {
      setSubErr(err instanceof Error ? err.message : 'Gagal mengumpulkan tugas.');
    } finally {
      setSubSubmitting(false);
    }
  }

  async function openGradeModal(assignment: AssignmentItem) {
    setGradeTarget(assignment);
    setGradeLoading(true);
    setGradeErr('');
    setGradeStaleNotice(false);
    try {
      const res = await apiRequest<{ submissions: SubmissionItem[] }>(
        `/assignments/${assignment.id}`,
      );
      setGradeSubmissions(res.submissions);
      const drafts: Record<number, { score: string; feedback: string }> = {};
      for (const s of res.submissions) {
        if (s.submission_id) {
          drafts[s.submission_id] = {
            score: s.score !== null && s.score !== undefined ? String(s.score) : '',
            feedback: s.feedback || '',
          };
        }
      }
      setGradeDrafts(drafts);
    } catch (err) {
      setGradeErr(err instanceof Error ? err.message : 'Gagal memuat daftar pengumpulan.');
    } finally {
      setGradeLoading(false);
    }
  }

  async function handleSaveGrade(submissionId: number) {
    const draft = gradeDrafts[submissionId];
    if (!draft || draft.score.trim() === '') {
      setGradeErr('Masukkan angka nilai terlebih dahulu.');
      return;
    }
    setGradeSavingId(submissionId);
    setGradeErr('');
    try {
      await apiRequest(`/submissions/${submissionId}/grade`, {
        method: 'PATCH',
        body: { score: Number(draft.score), feedback: draft.feedback },
      });
      if (gradeTarget) {
        await openGradeModal(gradeTarget);
      }
      await loadClass();
      showNotice('Nilai dan umpan balik siswa berhasil disimpan.');
    } catch (err) {
      setGradeErr(err instanceof Error ? err.message : 'Gagal menyimpan nilai.');
    } finally {
      setGradeSavingId(null);
    }
  }

  async function handleRequestRevision(submissionId: number) {
    const draft = gradeDrafts[submissionId];
    const revisionNote = draft?.feedback?.trim() || '';
    if (!revisionNote) {
      setGradeErr('Tuliskan catatan revisi di kolom Umpan Balik Guru terlebih dahulu.');
      return;
    }
    setRevisionSavingId(submissionId);
    setGradeErr('');
    try {
      const res = await apiRequest<{ message: string }>(
        `/submissions/${submissionId}/request-revision`,
        {
          method: 'PATCH',
          body: { revisionNote },
        },
      );
      if (gradeTarget) {
        await openGradeModal(gradeTarget);
      }
      await loadClass(true);
      showNotice(res.message);
    } catch (err) {
      setGradeErr(err instanceof Error ? err.message : 'Gagal mengirim permintaan revisi.');
    } finally {
      setRevisionSavingId(null);
    }
  }

  async function handleToggleMaterialCompletion(mat: MaterialItem) {
    setTogglingMatId(mat.id);
    try {
      const next = !mat.my_completed;
      await apiRequest(`/materials/${mat.id}/completion`, {
        method: 'POST',
        body: { completed: next },
      });
      await loadClass(true);
      showNotice(next ? 'Materi ditandai selesai dipelajari.' : 'Tanda selesai dibatalkan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui progres materi.');
    } finally {
      setTogglingMatId(null);
    }
  }

  async function openMaterialCompletions(mat: MaterialItem) {
    setCompletionLoading(true);
    setCompletionModal({
      title: mat.title,
      totalStudents: 0,
      completedCount: 0,
      students: [],
    });
    try {
      const res = await apiRequest<{
        title: string;
        totalStudents: number;
        completedCount: number;
        students: Array<{
          student_id: number;
          identifier: string;
          full_name: string;
          completed_at: string | null;
        }>;
      }>(`/materials/${mat.id}/completions`);
      setCompletionModal(res);
    } catch (err) {
      setCompletionModal(null);
      setError(err instanceof Error ? err.message : 'Gagal memuat status pembaca materi.');
    } finally {
      setCompletionLoading(false);
    }
  }

  async function handleCreateClassAnnouncement(e: FormEvent) {
    e.preventDefault();
    setAnnErr('');
    setAnnSubmitting(true);
    try {
      await apiRequest('/announcements', {
        method: 'POST',
        body: { scope: 'class', classId, title: annTitle.trim(), body: annBody.trim() },
      });
      setAnnTitle('');
      setAnnBody('');
      setAnnModalOpen(false);
      await loadClass();
      showNotice('Pengumuman kelas berhasil diterbitkan.');
    } catch (err) {
      setAnnErr(err instanceof Error ? err.message : 'Gagal membuat pengumuman.');
    } finally {
      setAnnSubmitting(false);
    }
  }

  if (loading) return <LoadingState label="Memuat ruang kelas..." />;
  if (error || !data) return <ErrorState message={error || 'Kelas tidak ditemukan.'} onRetry={loadClass} />;

  const cls = data.class;
  const canManage = cls.canManage;

  return (
    <div className="rf-enter space-y-6">
      {/* Breadcrumb & Header */}
      <div className="space-y-3">
        <nav aria-label="Breadcrumb" className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          <Link to="/kelas" className="hover:underline">
            Kelas
          </Link>
          <span className="mx-1.5">/</span>
          <span className="text-slate-900">{cls.name}</span>
        </nav>

        <div className="rf-editorial-header group relative overflow-hidden p-5 sm:p-6">
          <CardCornerMotif tone="teal" size="lg" />
          <div className="relative flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold" style={{ color: 'var(--teal)' }}>
                  {cls.subject}
                </span>
                <span className="rf-badge rf-badge-neutral">{cls.term_name}</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl" style={{ color: 'var(--navy)' }}>
                {cls.name}
              </h1>
              <p className="text-sm font-medium text-slate-700">{cls.teacher_name}</p>
              {cls.description && (
                <p className="max-w-2xl text-sm text-slate-600">{cls.description}</p>
              )}

              {cls.schedules.length > 0 && (
                <ul className="flex flex-wrap gap-2 pt-1">
                  {cls.schedules.map((s) => (
                    <li
                      key={s.id}
                      className="font-mono-data rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800"
                    >
                      {DAY_NAMES[s.day_of_week]} {s.start_time}-{s.end_time}
                      {s.room ? ` (${s.room})` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-col gap-2.5 sm:items-end">
              <Link to={`/kelas/${cls.id}/nilai`} className="rf-btn rf-btn-navy rf-btn-sm">
                Rekap Nilai
              </Link>

              {canManage && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-600">Kode Kelas:</span>
                    <span className="font-mono-data text-sm font-bold tracking-wider" style={{ color: 'var(--navy)' }}>
                      {cls.join_code || '-'}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleJoinCode(false)}
                      className="text-xs font-semibold underline"
                      style={{ color: cls.join_code_enabled === 1 ? 'var(--teal)' : 'var(--text-secondary)' }}
                    >
                      {cls.join_code_enabled === 1 ? 'Aktif (Nonaktifkan)' : 'Nonaktif (Aktifkan)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleJoinCode(true)}
                      className="text-xs font-semibold text-slate-700 underline"
                    >
                      Acak Kode
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {feedbackBanner && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: 'var(--teal-tint)',
            borderColor: 'var(--teal-border)',
            color: 'var(--teal)',
          }}
        >
          <IconCheck size={16} />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* Accessible Tablist */}
      <div className="rf-tablist" role="tablist" aria-label="Bagian kelas">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            id={`tab-${tab.key}`}
            aria-selected={activeTab === tab.key}
            onClick={() => selectTab(tab.key)}
            className="rf-tab"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: PERTEMUAN & MATERI */}
      <div
        role="tabpanel"
        aria-labelledby="tab-pertemuan"
        hidden={activeTab !== 'pertemuan'}
        className="rf-enter"
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
              Pertemuan ({data.sessions.length})
            </h2>
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setSessErr('');
                  setSessionModalOpen(true);
                }}
                className="rf-btn rf-btn-primary rf-btn-sm"
              >
                <IconPlus size={16} />
                <span>Tambah Pertemuan</span>
              </button>
            )}
          </div>

          {user?.role === 'student' && (() => {
            const totalMats = data.sessions.reduce((sum, s) => sum + s.materials.length, 0);
            const doneMats = data.sessions.reduce(
              (sum, s) => sum + s.materials.filter((m) => m.my_completed).length,
              0,
            );
            if (totalMats === 0) return null;
            const pct = Math.round((doneMats / totalMats) * 100);
            return (
              <div
                className="rf-surface space-y-2 p-4"
                style={{ borderColor: 'var(--teal-border)' }}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold" style={{ color: 'var(--navy)' }}>
                    Progres Materi Anda
                  </span>
                  <span className="font-mono-data font-semibold" style={{ color: 'var(--teal)' }}>
                    {doneMats}/{totalMats} selesai ({pct}%)
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: 'var(--teal)' }}
                  />
                </div>
              </div>
            );
          })()}

          {data.sessions.length === 0 ? (
            <EmptyState title="Belum ada pertemuan" />
          ) : (
            <div className="rf-stagger space-y-4">
              {data.sessions.map((sess) => (
                <section key={sess.id} className="rf-surface p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-data rounded bg-[#eef3f9] px-2 py-0.5 text-xs font-bold text-[#1b365d]">
                          Pertemuan {sess.meeting_number}
                        </span>
                        <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                          {formatDateId(sess.session_date)}
                        </span>
                        {sess.attendance_open === 1 && (
                          <span className="rf-badge rf-badge-hadir">Absensi Dibuka</span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-lg font-bold text-slate-900">{sess.title}</h3>
                      {sess.summary && (
                        <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                          {sess.summary}
                        </p>
                      )}
                    </div>

                    {canManage && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMatSessionId(sess.id);
                            setMatErr('');
                          }}
                          className="rf-btn rf-btn-secondary rf-btn-sm"
                        >
                          <IconPlus size={15} />
                          <span>Tambah Materi</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirm({
                              kind: 'session',
                              id: sess.id,
                              label: `Pertemuan ${sess.meeting_number}: ${sess.title}`,
                            })
                          }
                          aria-label={`Hapus Pertemuan ${sess.meeting_number}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                        >
                          <IconTrash size={16} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Materials inside session */}
                  <div className="mt-4 space-y-3">
                    {sess.materials.length === 0 ? (
                      <p className="rounded-lg bg-slate-50 px-4 py-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
                        Belum ada materi.
                      </p>
                    ) : (
                      sess.materials.map((mat) => {
                        const ytEmbed = extractYouTubeEmbedUrl(mat.external_url);
                        return (
                          <article
                            key={mat.id}
                            className="rounded-lg border border-slate-200 bg-white p-4"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <h4 className="text-base font-bold text-slate-900">{mat.title}</h4>
                                <p className="text-xs text-slate-500">
                                  {formatDateId(mat.created_at)} · {mat.author_name}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                                {canManage ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void openMaterialCompletions(mat)}
                                      className="rf-badge rf-badge-hadir font-mono-data cursor-pointer hover:opacity-85"
                                      title="Lihat daftar siswa yang sudah menyelesaikan materi"
                                    >
                                      {mat.completed_count ?? 0}/{data.students.length} selesai
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setCopyItem({
                                          kind: 'material',
                                          id: mat.id,
                                          title: mat.title,
                                        })
                                      }
                                      className="rf-btn rf-btn-secondary rf-btn-sm"
                                    >
                                      Salin
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDeleteConfirm({
                                          kind: 'material',
                                          id: mat.id,
                                          label: mat.title,
                                        })
                                      }
                                      aria-label={`Hapus materi ${mat.title}`}
                                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-red-50 hover:text-red-700"
                                    >
                                      <IconTrash size={15} />
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={togglingMatId === mat.id}
                                    onClick={() => void handleToggleMaterialCompletion(mat)}
                                    className={
                                      mat.my_completed
                                        ? 'rf-btn rf-btn-primary rf-btn-sm'
                                        : 'rf-btn rf-btn-secondary rf-btn-sm'
                                    }
                                  >
                                    {mat.my_completed && <IconCheck size={14} />}
                                    <span>
                                      {mat.my_completed ? 'Selesai Dipelajari' : 'Tandai Selesai'}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {mat.content && (
                              <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                                {mat.content}
                              </p>
                            )}

                            {ytEmbed && (
                              <div className="mt-3 max-w-xl overflow-hidden rounded-lg border border-slate-200 aspect-video">
                                <iframe
                                  src={ytEmbed}
                                  title={`Video materi: ${mat.title}`}
                                  width="560"
                                  height="315"
                                  className="h-full w-full"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowFullScreen
                                />
                              </div>
                            )}

                            <div className="mt-3 flex flex-wrap gap-2">
                              {mat.file_path && (
                                <a
                                  href={getAuthenticatedFileUrl(mat.file_path)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="rf-btn rf-btn-secondary rf-btn-sm"
                                >
                                  <IconPaperclip size={15} />
                                  <span>{mat.file_name || 'Lampiran'}</span>
                                </a>
                              )}
                              {mat.external_url && (
                                <a
                                  href={mat.external_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="rf-btn rf-btn-secondary rf-btn-sm"
                                >
                                  <IconExternalLink size={15} />
                                  <span>Buka Tautan</span>
                                </a>
                              )}
                            </div>

                            <DiscussionBox
                              targetType="material"
                              targetId={mat.id}
                              canModerate={canManage}
                              initialCount={mat.comment_count}
                            />
                          </article>
                        );
                      })
                    )}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* TAB 2: ABSENSI (HYBRID) */}
      <div
        role="tabpanel"
        aria-labelledby="tab-absensi"
        hidden={activeTab !== 'absensi'}
        className="rf-enter"
      >
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
              Absensi
            </h2>
            {canManage && (
              <a
                href={getAuthenticatedDownloadUrl(`/classes/${cls.id}/attendance-recap?format=csv`)}
                className="rf-btn rf-btn-secondary rf-btn-sm"
              >
                <IconDownload size={15} />
                <span>Ekspor CSV</span>
              </a>
            )}
          </div>

          {user?.role === 'student' && (() => {
            const totalMats = data.sessions.reduce((sum, s) => sum + s.materials.length, 0);
            const doneMats = data.sessions.reduce(
              (sum, s) => sum + s.materials.filter((m) => m.my_completed).length,
              0,
            );
            if (totalMats === 0) return null;
            const pct = Math.round((doneMats / totalMats) * 100);
            return (
              <div
                className="rf-surface space-y-2 p-4"
                style={{ borderColor: 'var(--teal-border)' }}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold" style={{ color: 'var(--navy)' }}>
                    Progres Materi Anda
                  </span>
                  <span className="font-mono-data font-semibold" style={{ color: 'var(--teal)' }}>
                    {doneMats}/{totalMats} selesai ({pct}%)
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: 'var(--teal)' }}
                  />
                </div>
              </div>
            );
          })()}

          {data.sessions.length === 0 ? (
            <EmptyState title="Belum ada sesi absensi" />
          ) : (
            <div className="rf-surface divide-y divide-slate-200">
              {data.sessions.map((sess) => {
                const isOpen = sess.attendance_open === 1;
                return (
                  <div
                    key={sess.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-data text-xs font-bold text-[#1b365d]">
                          Pertemuan {sess.meeting_number}
                        </span>
                        <span className="text-xs text-slate-500">{formatDateId(sess.session_date)}</span>
                        {isOpen ? (
                          <span className="rf-badge rf-badge-hadir">Dibuka</span>
                        ) : (
                          <span className="rf-badge rf-badge-neutral">Ditutup</span>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-900">{sess.title}</p>
                      {isOpen && sess.attendance_closes_at && (
                        <p className="text-xs text-slate-600">
                          Batas: {formatDateTimeId(sess.attendance_closes_at)}
                        </p>
                      )}
                      {!canManage && sess.myAttendance?.note && (
                        <p className="mt-1 text-xs text-slate-600">
                          Catatan: {sess.myAttendance.note}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {user?.role === 'student' ? (
                        <>
                          <span className={getAttendanceBadgeClass(sess.myAttendance?.status)}>
                            {getAttendanceLabel(sess.myAttendance?.status)}
                          </span>
                          {isOpen && (
                            <button
                              type="button"
                              onClick={() => openSelfAttendance(sess)}
                              className="rf-btn rf-btn-primary rf-btn-sm"
                            >
                              {sess.myAttendance ? 'Ubah Absensi' : 'Isi Absensi'}
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                          <span className="font-mono-data text-xs text-slate-600">
                            H:{sess.attendanceSummary?.hadir ?? 0} I:{sess.attendanceSummary?.izin ?? 0} S:
                            {sess.attendanceSummary?.sakit ?? 0} A:{sess.attendanceSummary?.alpha ?? 0}
                          </span>
                          {isOpen ? (
                            <button
                              type="button"
                              onClick={() => void handleToggleAttendanceWindow(sess, false)}
                              className="rf-btn rf-btn-danger rf-btn-sm"
                            >
                              Tutup
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleToggleAttendanceWindow(sess, true, 90)}
                              className="rf-btn rf-btn-primary rf-btn-sm"
                            >
                              Buka (90 mnt)
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void openManageAttendance(sess)}
                            className="rf-btn rf-btn-secondary rf-btn-sm"
                          >
                            Manual
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Attendance Recap Table */}
          {recap.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-base font-bold" style={{ color: 'var(--navy)' }}>
                Rekap Kehadiran
              </h3>
              <div
                tabIndex={0}
                role="region"
                aria-label="Tabel rekap kehadiran kelas"
                className="rf-table-wrapper"
              >
                <table className="rf-table rf-table-stack">
                  <caption>Rekap kehadiran siswa pada kelas {cls.name}</caption>
                  <thead>
                    <tr>
                      <th>Siswa</th>
                      <th>NIS</th>
                      <th>Hadir</th>
                      <th>Izin</th>
                      <th>Sakit</th>
                      <th>Alpha</th>
                      <th>Kehadiran</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recap.map((row) => (
                      <tr key={row.studentId}>
                        <th>{row.fullName}</th>
                        <td data-label="NIS" className="font-mono-data">
                          {row.identifier}
                        </td>
                        <td data-label="Hadir" className="font-mono-data">
                          {row.hadir}
                        </td>
                        <td data-label="Izin" className="font-mono-data">
                          {row.izin}
                        </td>
                        <td data-label="Sakit" className="font-mono-data">
                          {row.sakit}
                        </td>
                        <td data-label="Alpha" className="font-mono-data">
                          {row.alpha}
                        </td>
                        <td data-label="Kehadiran">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`font-mono-data rf-badge ${
                                row.percentage >= 75 ? 'rf-badge-hadir' : 'rf-badge-izin'
                              }`}
                            >
                              {row.percentage}%
                            </span>
                            <div
                              aria-hidden="true"
                              className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-slate-200 sm:block"
                            >
                              <div
                                className="rf-bar-fill h-full rounded-full"
                                style={{
                                  width: `${Math.max(0, Math.min(100, row.percentage))}%`,
                                  backgroundColor:
                                    row.percentage >= 75 ? 'var(--teal)' : '#d97706',
                                }}
                              />
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* TAB 3: TUGAS */}
      <div
        role="tabpanel"
        aria-labelledby="tab-tugas"
        hidden={activeTab !== 'tugas'}
        className="rf-enter"
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
              Tugas ({data.assignments.length})
            </h2>
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setAssignErr('');
                  setAssignModalOpen(true);
                }}
                className="rf-btn rf-btn-primary rf-btn-sm"
              >
                <IconPlus size={16} />
                <span>Buat Tugas</span>
              </button>
            )}
          </div>

          {data.assignments.length === 0 ? (
            <EmptyState title="Belum ada tugas" />
          ) : (
            <div className="rf-stagger space-y-4">
              {data.assignments.map((assign) => {
                const isPastDue = new Date(assign.due_at).getTime() < Date.now();
                const mySub = assign.mySubmission;
                return (
                  <article key={assign.id} className="rf-surface p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {assign.meeting_number && (
                            <span className="font-mono-data rounded bg-[#eef3f9] px-2 py-0.5 text-xs font-semibold text-[#1b365d]">
                              Pertemuan {assign.meeting_number}
                            </span>
                          )}
                          <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                            Batas: {formatDateTimeId(assign.due_at)}
                          </span>
                          <span className="font-mono-data text-xs text-slate-600">
                            Maks {assign.max_score}
                          </span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900">{assign.title}</h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {canManage ? (
                          <>
                            <span className="font-mono-data text-xs font-semibold text-slate-700">
                              {assign.submission_count} kumpul / {assign.graded_count} dinilai
                            </span>
                            <button
                              type="button"
                              onClick={() => void openGradeModal(assign)}
                              className="rf-btn rf-btn-primary rf-btn-sm"
                            >
                              Nilai
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setCopyItem({
                                  kind: 'assignment',
                                  id: assign.id,
                                  title: assign.title,
                                  defaultDueAt: assign.due_at,
                                })
                              }
                              className="rf-btn rf-btn-secondary rf-btn-sm"
                            >
                              Salin
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteConfirm({
                                  kind: 'assignment',
                                  id: assign.id,
                                  label: assign.title,
                                })
                              }
                              aria-label={`Hapus tugas ${assign.title}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                            >
                              <IconTrash size={16} />
                            </button>
                          </>
                        ) : (
                          <>
                            {mySub?.revision_requested === 1 ? (
                              <span className="rf-badge rf-badge-izin">Perlu Revisi</span>
                            ) : mySub?.score !== null && mySub?.score !== undefined ? (
                              <span className="rf-badge rf-badge-hadir font-mono-data">
                                Nilai {mySub.score}/{assign.max_score}
                              </span>
                            ) : mySub ? (
                              <span
                                className={
                                  mySub.is_late === 1
                                    ? 'rf-badge rf-badge-izin'
                                    : 'rf-badge rf-badge-sakit'
                                }
                              >
                                {mySub.is_late === 1 ? 'Terlambat' : 'Dikumpulkan'}
                                {(mySub.revision_count ?? 0) > 0
                                  ? ` · Revisi #${mySub.revision_count}`
                                  : ''}
                              </span>
                            ) : isPastDue ? (
                              <span className="rf-badge rf-badge-alpha">Lewat Batas</span>
                            ) : (
                              <span className="rf-badge rf-badge-neutral">Belum Kumpul</span>
                            )}

                            {(!mySub || mySub.score === null || mySub.revision_requested === 1) && (
                              <button
                                type="button"
                                onClick={() => openStudentSubmitModal(assign)}
                                className="rf-btn rf-btn-primary rf-btn-sm"
                              >
                                {mySub?.revision_requested === 1
                                  ? 'Kirim Revisi'
                                  : mySub
                                    ? 'Ubah Jawaban'
                                    : 'Kumpulkan'}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {assign.instructions && (
                      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                        {assign.instructions}
                      </p>
                    )}

                    {assign.attachment_path && (
                      <div className="mt-3">
                        <a
                          href={getAuthenticatedFileUrl(assign.attachment_path)}
                          target="_blank"
                          rel="noreferrer"
                          className="rf-btn rf-btn-secondary rf-btn-sm"
                        >
                          <IconPaperclip size={15} />
                          <span>{assign.attachment_name}</span>
                        </a>
                      </div>
                    )}

                    {/* Student own submission summary */}
                    {!canManage && mySub && (
                      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm space-y-1.5">
                        <p className="text-xs font-semibold text-slate-600">
                          Jawaban · {formatDateTimeId(mySub.submitted_at)}
                        </p>
                        {mySub.text_answer && (
                          <p className="whitespace-pre-wrap text-slate-800">{mySub.text_answer}</p>
                        )}
                        <div className="flex flex-wrap gap-3 pt-1">
                          {mySub.link_url && (
                            <a
                              href={mySub.link_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold underline"
                              style={{ color: 'var(--teal)' }}
                            >
                              <IconExternalLink size={14} />
                              <span>Tautan Jawaban</span>
                            </a>
                          )}
                          {mySub.file_path && (
                            <a
                              href={getAuthenticatedFileUrl(mySub.file_path)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold underline"
                              style={{ color: 'var(--navy)' }}
                            >
                              <IconPaperclip size={14} />
                              <span>{mySub.file_name}</span>
                            </a>
                          )}
                        </div>
                        {mySub.revision_requested === 1 && mySub.revision_note && (
                          <div
                            className="mt-2 rounded-md border px-3 py-2 text-xs"
                            style={{
                              backgroundColor: 'var(--amber-bg)',
                              borderColor: 'var(--amber-border)',
                              color: 'var(--amber-text)',
                            }}
                          >
                            <strong>Catatan Revisi Guru:</strong> {mySub.revision_note}
                          </div>
                        )}
                        {mySub.feedback && (
                          <div className="mt-2 rounded-md border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs text-slate-800">
                            <strong className="text-[#0f766e]">Catatan Guru:</strong> {mySub.feedback}
                          </div>
                        )}
                      </div>
                    )}

                    <DiscussionBox
                      targetType="assignment"
                      targetId={assign.id}
                      canModerate={canManage}
                      initialCount={assign.comment_count}
                    />
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* TAB 3B: KUIS */}
      <div
        role="tabpanel"
        aria-labelledby="tab-kuis"
        hidden={activeTab !== 'kuis'}
        className="rf-enter"
      >
        <ClassQuizzesTab
          classId={classId}
          canManage={canManage}
          sessions={data.sessions.map((s) => ({
            id: s.id,
            meeting_number: s.meeting_number,
            title: s.title,
          }))}
          onFeedback={showNotice}
        />
      </div>

      {/* TAB 4: PENGUMUMAN KELAS */}
      <div
        role="tabpanel"
        aria-labelledby="tab-pengumuman"
        hidden={activeTab !== 'pengumuman'}
        className="rf-enter"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
              Pengumuman ({data.announcements.length})
            </h2>
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setAnnErr('');
                  setAnnModalOpen(true);
                }}
                className="rf-btn rf-btn-primary rf-btn-sm"
              >
                <IconPlus size={16} />
                <span>Buat Pengumuman</span>
              </button>
            )}
          </div>

          {data.announcements.length === 0 ? (
            <EmptyState title="Belum ada pengumuman" />
          ) : (
            <div className="rf-stagger space-y-3">
              {data.announcements.map((ann) => (
                <article key={ann.id} className="rf-surface p-5">
                  <p className="text-xs text-slate-500">{formatDateTimeId(ann.created_at)}</p>
                  <h3 className="mt-1 text-base font-bold text-slate-900">{ann.title}</h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">{ann.body}</p>
                  <p className="mt-2.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {ann.author_name}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* TAB 5: ANGGOTA KELAS */}
      <div
        role="tabpanel"
        aria-labelledby="tab-anggota"
        hidden={activeTab !== 'anggota'}
        className="rf-enter"
      >
        <div className="space-y-4">
          <h2 className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
            Siswa ({data.students.length})
          </h2>
          {data.students.length === 0 ? (
            <EmptyState title="Belum ada siswa" />
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-label="Daftar siswa kelas"
              className="rf-table-wrapper"
            >
              <table className="rf-table rf-table-stack">
                <caption>Daftar siswa terdaftar pada kelas {cls.name}</caption>
                <thead>
                  <tr>
                    <th>Nama Siswa</th>
                    <th>NIS</th>
                    <th>Email</th>
                    <th>Tanggal Bergabung</th>
                  </tr>
                </thead>
                <tbody>
                  {data.students.map((st) => (
                    <tr key={st.id}>
                      <th>{st.full_name}</th>
                      <td data-label="NIS" className="font-mono-data">
                        {st.identifier}
                      </td>
                      <td data-label="Email">{st.email || '-'}</td>
                      <td data-label="Bergabung">{formatDateId(st.enrolled_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* MODAL: Add Session */}
      <Modal
        open={sessionModalOpen}
        onClose={() => setSessionModalOpen(false)}
        title="Tambah Pertemuan"
      >
        <form onSubmit={handleCreateSession} className="space-y-4">
          <div>
            <label htmlFor="sess-title" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Topik / Judul Pertemuan <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="sess-title"
              type="text"
              value={sessTitle}
              onChange={(e) => setSessTitle(e.target.value)}
              placeholder="Contoh: Grafik Fungsi Eksponen"
              className="w-full"
              required
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="sess-date" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Tanggal Pertemuan <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="sess-date"
              type="date"
              value={sessDate}
              onChange={(e) => setSessDate(e.target.value)}
              className="w-full"
              required
            />
          </div>
          <div>
            <label htmlFor="sess-summary" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Ringkasan Singkat (Opsional)
            </label>
            <textarea
              id="sess-summary"
              value={sessSummary}
              onChange={(e) => setSessSummary(e.target.value)}
              placeholder="Tujuan pembelajaran atau catatan singkat pertemuan..."
              className="w-full"
              rows={3}
            />
          </div>
          {sessErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {sessErr}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSessionModalOpen(false)} className="rf-btn rf-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={sessSubmitting} className="rf-btn rf-btn-primary">
              {sessSubmitting ? 'Menyimpan...' : 'Simpan Pertemuan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Add Material */}
      <Modal
        open={matSessionId !== null}
        onClose={() => setMatSessionId(null)}
        title="Tambah Materi"
      >
        <form onSubmit={handleCreateMaterial} className="space-y-4">
          <div>
            <label htmlFor="mat-title" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Judul <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="mat-title"
              type="text"
              value={matTitle}
              onChange={(e) => setMatTitle(e.target.value)}
              placeholder="Contoh: Slide Materi Pertemuan 3"
              className="w-full"
              required
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="mat-content" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Catatan
            </label>
            <textarea
              id="mat-content"
              value={matContent}
              onChange={(e) => setMatContent(e.target.value)}
              placeholder="Catatan materi..."
              className="w-full"
              rows={4}
            />
          </div>
          <div>
            <label htmlFor="mat-url" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Tautan (Opsional)
            </label>
            <input
              id="mat-url"
              type="url"
              value={matUrl}
              onChange={(e) => setMatUrl(e.target.value)}
              placeholder="https://..."
              className="w-full"
            />
          </div>
          <div>
            <label htmlFor="mat-file" className="mb-1.5 block text-sm font-semibold text-slate-800">
              File (Maks 10 MB)
            </label>
            <input
              id="mat-file"
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setMatFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-slate-700"
            />
          </div>
          {matErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {matErr}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setMatSessionId(null)} className="rf-btn rf-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={matSubmitting} className="rf-btn rf-btn-primary">
              {matSubmitting ? 'Mengunggah...' : 'Simpan Materi'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Student Self Attendance */}
      <Modal
        open={selfAttSession !== null}
        onClose={() => setSelfAttSession(null)}
        title="Absensi"
        subtitle={
          selfAttSession
            ? `Pertemuan ${selfAttSession.meeting_number}: ${selfAttSession.title}`
            : ''
        }
      >
        <form onSubmit={handleSubmitSelfAttendance} className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-slate-800">
              Status Kehadiran Anda <span aria-hidden="true" className="text-red-700">*</span>
            </legend>
            <div className="flex flex-wrap gap-4 pt-1">
              {(['hadir', 'izin', 'sakit'] as const).map((st) => (
                <label key={st} className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium">
                  <input
                    type="radio"
                    name="self-att-status"
                    value={st}
                    checked={selfStatus === st}
                    onChange={() => setSelfStatus(st)}
                  />
                  <span>{getAttendanceLabel(st)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {(selfStatus === 'izin' || selfStatus === 'sakit') && (
            <>
              <div>
                <label htmlFor="self-att-note" className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Alasan Singkat <span aria-hidden="true" className="text-red-700">*</span>
                </label>
                <textarea
                  id="self-att-note"
                  value={selfNote}
                  onChange={(e) => setSelfNote(e.target.value)}
                  placeholder="Jelaskan alasan izin atau keterangan sakit Anda..."
                  className="w-full"
                  rows={3}
                  required
                />
              </div>
              <div>
                <label htmlFor="self-att-file" className="mb-1.5 block text-sm font-semibold text-slate-800">
                  Lampiran Bukti / Surat Dokter (Opsional, JPG/PNG/PDF)
                </label>
                <input
                  id="self-att-file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => setSelfFile(e.target.files?.[0] || null)}
                  className="block w-full text-sm text-slate-700"
                />
              </div>
            </>
          )}

          {selfErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {selfErr}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSelfAttSession(null)} className="rf-btn rf-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={selfSubmitting} className="rf-btn rf-btn-primary">
              {selfSubmitting ? 'Mencatat...' : 'Kirim Absensi'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Teacher Manual Attendance */}
      <Modal
        open={manageAttSession !== null}
        onClose={() => setManageAttSession(null)}
        title="Absensi Manual"
        subtitle={
          manageAttSession
            ? `Pertemuan ${manageAttSession.meeting_number}: ${manageAttSession.title}`
            : ''
        }
        maxWidthClass="w-[min(48rem,calc(100vw-2rem))]"
      >
        {attLoading ? (
          <p className="py-6 text-center text-sm text-slate-600">Memuat daftar siswa...</p>
        ) : (
          <form onSubmit={handleSaveManualAttendance} className="space-y-4">
            {attStaleNotice && manageAttSession && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--teal-tint)',
                  borderColor: 'var(--teal-border)',
                  color: 'var(--teal)',
                }}
              >
                <span>Ada pembaruan absensi terbaru dari siswa.</span>
                <button
                  type="button"
                  onClick={() => void openManageAttendance(manageAttSession)}
                  className="font-bold underline"
                >
                  Muat Ulang
                </button>
              </div>
            )}
            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {attRecords.map((rec) => {
                const draft = attDraft[rec.student_id] || { status: 'hadir', note: '' };
                return (
                  <div key={rec.student_id} className="p-3.5 space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{rec.full_name}</p>
                        <p className="font-mono-data text-xs text-slate-500">
                          {rec.identifier}
                          {rec.marked_via ? ` (${rec.marked_via === 'self' ? 'Mandiri' : 'Guru'})` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(['hadir', 'izin', 'sakit', 'alpha'] as const).map((st) => (
                          <label
                            key={st}
                            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold ${
                              draft.status === st
                                ? 'border-[#0f766e] bg-teal-50 text-[#0f766e]'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            <input
                              type="radio"
                              name={`att-${rec.student_id}`}
                              checked={draft.status === st}
                              onChange={() =>
                                setAttDraft((prev) => ({
                                  ...prev,
                                  [rec.student_id]: { ...draft, status: st },
                                }))
                              }
                            />
                            <span>{getAttendanceLabel(st)}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <label htmlFor={`att-note-${rec.student_id}`} className="visually-hidden">
                        Catatan untuk {rec.full_name}
                      </label>
                      <input
                        id={`att-note-${rec.student_id}`}
                        type="text"
                        value={draft.note}
                        onChange={(e) =>
                          setAttDraft((prev) => ({
                            ...prev,
                            [rec.student_id]: { ...draft, note: e.target.value },
                          }))
                        }
                        placeholder="Catatan (opsional)"
                        className="w-full text-xs"
                      />
                      {rec.attachment_path && (
                        <a
                          href={getAuthenticatedFileUrl(rec.attachment_path)}
                          target="_blank"
                          rel="noreferrer"
                          className="rf-btn rf-btn-secondary rf-btn-sm shrink-0"
                        >
                          <IconPaperclip size={14} />
                          <span>Bukti</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {attErr && (
              <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
                {attErr}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setManageAttSession(null)} className="rf-btn rf-btn-secondary">
                Batal
              </button>
              <button type="submit" disabled={attSaving} className="rf-btn rf-btn-primary">
                {attSaving ? 'Menyimpan...' : 'Simpan Semua Status'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL: Create Assignment */}
      <Modal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Buat Tugas"
      >
        <form onSubmit={handleCreateAssignment} className="space-y-4">
          <div>
            <label htmlFor="assign-title" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Judul Tugas <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="assign-title"
              type="text"
              value={assignTitle}
              onChange={(e) => setAssignTitle(e.target.value)}
              placeholder="Contoh: Tugas Analisis Fungsi Kuadrat"
              className="w-full"
              required
              autoFocus
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="assign-due" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Batas Pengumpulan <span aria-hidden="true" className="text-red-700">*</span>
              </label>
              <input
                id="assign-due"
                type="datetime-local"
                value={assignDueAt}
                onChange={(e) => setAssignDueAt(e.target.value)}
                className="w-full"
                required
              />
            </div>
            <div>
              <label htmlFor="assign-max" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Skor Maksimal
              </label>
              <input
                id="assign-max"
                type="number"
                min={1}
                max={1000}
                value={assignMaxScore}
                onChange={(e) => setAssignMaxScore(e.target.value)}
                className="w-full"
                required
              />
            </div>
          </div>
          {data.sessions.length > 0 && (
            <div>
              <label htmlFor="assign-session" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Kaitkan dengan Pertemuan (Opsional)
              </label>
              <select
                id="assign-session"
                value={assignSessionId}
                onChange={(e) => setAssignSessionId(e.target.value)}
                className="w-full"
              >
                <option value="">Tidak dikaitkan ke pertemuan tertentu</option>
                {data.sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    Pertemuan {s.meeting_number}: {s.title}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="assign-instr" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Instruksi Tugas
            </label>
            <textarea
              id="assign-instr"
              value={assignInstructions}
              onChange={(e) => setAssignInstructions(e.target.value)}
              placeholder="Tuliskan langkah pengerjaan dan format jawaban yang diharapkan..."
              className="w-full"
              rows={4}
            />
          </div>
          <div>
            <label htmlFor="assign-file" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Lampiran Lembar Kerja / Soal (Opsional)
            </label>
            <input
              id="assign-file"
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setAssignFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-slate-700"
            />
          </div>
          {assignErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {assignErr}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAssignModalOpen(false)} className="rf-btn rf-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={assignSubmitting} className="rf-btn rf-btn-primary">
              {assignSubmitting ? 'Menerbitkan...' : 'Terbitkan Tugas'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Student Submit Assignment */}
      <Modal
        open={submitTarget !== null}
        onClose={() => setSubmitTarget(null)}
        title="Kumpulkan Tugas"
        subtitle={submitTarget ? submitTarget.title : ''}
      >
        <form onSubmit={handleStudentSubmit} className="space-y-4">
          {submitTarget &&
            new Date(submitTarget.due_at).getTime() < Date.now() &&
            !(
              submitTarget.mySubmission?.revision_requested === 1 &&
              submitTarget.mySubmission?.is_late === 0
            ) && (
            <p
              className="rounded-lg border px-3.5 py-2.5 text-xs font-medium"
              style={{
                backgroundColor: 'var(--amber-bg)',
                borderColor: 'var(--amber-border)',
                color: 'var(--amber-text)',
              }}
            >
              Batas waktu lewat. Kiriman akan ditandai Terlambat.
            </p>
          )}
          <div>
            <label htmlFor="sub-text" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Teks Jawaban
            </label>
            <textarea
              id="sub-text"
              value={subText}
              onChange={(e) => setSubText(e.target.value)}
              placeholder="Ketik jawaban atau ringkasan penyelesaian tugas Anda..."
              className="w-full"
              rows={4}
            />
          </div>
          <div>
            <label htmlFor="sub-link" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Tautan Dokumen / Karya (Opsional)
            </label>
            <input
              id="sub-link"
              type="url"
              value={subLink}
              onChange={(e) => setSubLink(e.target.value)}
              placeholder="https://docs.google.com/..."
              className="w-full"
            />
          </div>
          <div>
            <label htmlFor="sub-file" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Unggah File Lampiran (Opsional, maks 10 MB)
            </label>
            <input
              id="sub-file"
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setSubFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-slate-700"
            />
            {submitTarget?.mySubmission?.file_name && !subFile && (
              <p className="mt-1 text-xs text-slate-600">
                File sebelumnya: {submitTarget.mySubmission.file_name}
              </p>
            )}
          </div>
          {subErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {subErr}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSubmitTarget(null)} className="rf-btn rf-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={subSubmitting} className="rf-btn rf-btn-primary">
              {subSubmitting ? 'Mengirim...' : 'Kirim Jawaban'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Teacher Grade Submissions */}
      <Modal
        open={gradeTarget !== null}
        onClose={() => setGradeTarget(null)}
        title="Penilaian"
        subtitle={gradeTarget ? `${gradeTarget.title} · Maks ${gradeTarget.max_score}` : ''}
        maxWidthClass="w-[min(50rem,calc(100vw-2rem))]"
      >
        {gradeLoading ? (
          <p className="py-6 text-center text-sm text-slate-600">Memuat pengumpulan siswa...</p>
        ) : (
          <div className="space-y-4">
            {gradeStaleNotice && gradeTarget && (
              <div
                role="status"
                className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--teal-tint)',
                  borderColor: 'var(--teal-border)',
                  color: 'var(--teal)',
                }}
              >
                <span>Ada kiriman tugas terbaru dari siswa.</span>
                <button
                  type="button"
                  onClick={() => void openGradeModal(gradeTarget)}
                  className="font-bold underline"
                >
                  Muat Ulang
                </button>
              </div>
            )}
            {gradeErr && (
              <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
                {gradeErr}
              </p>
            )}
            <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {gradeSubmissions.map((sub) => {
                const subId = sub.submission_id;
                const draft = subId ? gradeDrafts[subId] || { score: '', feedback: '' } : null;
                return (
                  <div key={sub.student_id} className="p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{sub.full_name}</p>
                        <p className="font-mono-data text-xs text-slate-500">{sub.identifier}</p>
                      </div>
                      {!subId ? (
                        <span className="rf-badge rf-badge-neutral">Belum Mengumpulkan</span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          {sub.revision_requested === 1 && (
                            <span className="rf-badge rf-badge-izin">Perlu Revisi</span>
                          )}
                          {(sub.revision_count ?? 0) > 0 && sub.revision_requested !== 1 && (
                            <span className="rf-badge rf-badge-sakit">
                              Revisi #{sub.revision_count}
                            </span>
                          )}
                          {sub.is_late === 1 && <span className="rf-badge rf-badge-izin">Terlambat</span>}
                          <span className="text-xs text-slate-500">
                            Dikirim {formatDateTimeId(sub.submitted_at)}
                          </span>
                        </div>
                      )}
                    </div>

                    {subId && draft && (
                      <>
                        {sub.text_answer && (
                          <div className="rounded-md bg-slate-50 p-3 text-sm whitespace-pre-wrap text-slate-800">
                            {sub.text_answer}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-3">
                          {sub.link_url && (
                            <a
                              href={sub.link_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold underline"
                              style={{ color: 'var(--teal)' }}
                            >
                              <IconExternalLink size={14} />
                              <span>Buka Tautan Siswa</span>
                            </a>
                          )}
                          {sub.file_path && (
                            <a
                              href={getAuthenticatedFileUrl(sub.file_path)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold underline"
                              style={{ color: 'var(--navy)' }}
                            >
                              <IconPaperclip size={14} />
                              <span>Unduh: {sub.file_name}</span>
                            </a>
                          )}
                        </div>

                        <div className="grid gap-2.5 pt-2 sm:grid-cols-12 sm:items-end">
                          <div className="sm:col-span-3">
                            <label
                              htmlFor={`score-${subId}`}
                              className="mb-1 block text-xs font-semibold text-slate-700"
                            >
                              Nilai (0-{gradeTarget?.max_score ?? 100})
                            </label>
                            <input
                              id={`score-${subId}`}
                              type="number"
                              min={0}
                              max={gradeTarget?.max_score ?? 100}
                              value={draft.score}
                              onChange={(e) =>
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [subId]: { ...draft, score: e.target.value },
                                }))
                              }
                              className="font-mono-data w-full"
                            />
                          </div>
                          <div className="sm:col-span-5">
                            <label
                              htmlFor={`fb-${subId}`}
                              className="mb-1 block text-xs font-semibold text-slate-700"
                            >
                              Umpan Balik / Catatan Revisi
                            </label>
                            <input
                              id={`fb-${subId}`}
                              type="text"
                              value={draft.feedback}
                              onChange={(e) =>
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [subId]: { ...draft, feedback: e.target.value },
                                }))
                              }
                              placeholder="Catatan evaluasi atau instruksi revisi..."
                              className="w-full"
                            />
                          </div>
                          <div className="flex flex-wrap gap-2 sm:col-span-4">
                            <button
                              type="button"
                              disabled={gradeSavingId === subId || revisionSavingId === subId}
                              onClick={() => void handleSaveGrade(subId)}
                              className="rf-btn rf-btn-primary flex-1"
                            >
                              {gradeSavingId === subId ? 'Menyimpan...' : 'Simpan Nilai'}
                            </button>
                            <button
                              type="button"
                              disabled={gradeSavingId === subId || revisionSavingId === subId}
                              onClick={() => void handleRequestRevision(subId)}
                              className="rf-btn rf-btn-secondary flex-1"
                            >
                              {revisionSavingId === subId ? 'Mengirim...' : 'Minta Revisi'}
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: Class Announcement */}
      <Modal
        open={annModalOpen}
        onClose={() => setAnnModalOpen(false)}
        title="Pengumuman Kelas"
      >
        <form onSubmit={handleCreateClassAnnouncement} className="space-y-4">
          <div>
            <label htmlFor="cls-ann-title" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Judul Pengumuman <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <input
              id="cls-ann-title"
              type="text"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              className="w-full"
              required
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="cls-ann-body" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Isi Pengumuman <span aria-hidden="true" className="text-red-700">*</span>
            </label>
            <textarea
              id="cls-ann-body"
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              className="w-full"
              rows={4}
              required
            />
          </div>
          {annErr && (
            <p role="alert" className="text-sm font-medium" style={{ color: 'var(--red-text)' }}>
              {annErr}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAnnModalOpen(false)} className="rf-btn rf-btn-secondary">
              Batal
            </button>
            <button type="submit" disabled={annSubmitting} className="rf-btn rf-btn-primary">
              {annSubmitting ? 'Menerbitkan...' : 'Terbitkan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Material Completions Tracker */}
      <Modal
        open={Boolean(completionModal)}
        onClose={() => setCompletionModal(null)}
        title="Status Pembaca Materi"
        subtitle={
          completionModal
            ? `${completionModal.title} (${completionModal.completedCount}/${completionModal.totalStudents} selesai)`
            : undefined
        }
      >
        {completionLoading ? (
          <p className="py-6 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            Memuat daftar siswa...
          </p>
        ) : !completionModal || completionModal.students.length === 0 ? (
          <p className="py-4 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
            Belum ada siswa terdaftar di kelas ini.
          </p>
        ) : (
          <ul className="max-h-80 divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200">
            {completionModal.students.map((st) => (
              <li key={st.student_id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{st.full_name}</p>
                  <p className="font-mono-data text-xs text-slate-500">{st.identifier}</p>
                </div>
                {st.completed_at ? (
                  <span className="rf-badge rf-badge-hadir shrink-0">
                    Selesai · {formatDateId(st.completed_at)}
                  </span>
                ) : (
                  <span className="rf-badge rf-badge-neutral shrink-0">Belum Selesai</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Modal>

      {copyItem && (
        <CopyToClassModal
          open={Boolean(copyItem)}
          onClose={() => setCopyItem(null)}
          sourceClassId={classId}
          itemKind={copyItem.kind}
          itemId={copyItem.id}
          itemTitle={copyItem.title}
          defaultDueAt={copyItem.defaultDueAt}
          onCopied={(msg) => showNotice(msg)}
        />
      )}

      <ConfirmModal
        open={deleteConfirm !== null}
        title={
          deleteConfirm?.kind === 'session'
            ? 'Hapus Pertemuan'
            : deleteConfirm?.kind === 'material'
              ? 'Hapus Materi'
              : 'Hapus Tugas'
        }
        description={
          deleteConfirm
            ? deleteConfirm.kind === 'session'
              ? `Hapus "${deleteConfirm.label}"? Materi, catatan absensi, dan komentar pada pertemuan ini juga akan ikut terhapus.`
              : `Hapus "${deleteConfirm.label}"? Lampiran dan komentar diskusi terkait juga akan ikut terhapus permanen.`
            : ''
        }
        confirmLabel="Ya, Hapus"
        busy={deletingItem}
        onCancel={() => setDeleteConfirm(null)}
        onConfirm={() => void executeDeleteConfirm()}
      />
    </div>
  );
}
