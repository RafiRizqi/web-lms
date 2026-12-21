import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmModal } from './ConfirmModal';
import { CopyToClassModal } from './CopyToClassModal';
import {
  IconCheck,
  IconDownload,
  IconPlus,
  IconTrash,
} from './Icons';
import { Modal } from './Modal';
import { EmptyState, LoadingState } from './StateViews';
import { apiRequest, getAuthenticatedFileUrl } from '../lib/api';
import { formatDateTimeId, toLocalDateTimeInputValue } from '../lib/format';
import { subscribeRealtime } from '../lib/realtime';

interface QuizOption {
  key: string;
  text: string;
}

interface QuizSummary {
  id: number;
  class_id: number;
  session_id: number | null;
  meeting_number: number | null;
  session_title: string | null;
  title: string;
  description: string;
  duration_minutes: number;
  max_attempts: number;
  shuffle_questions: number;
  shuffle_options: number;
  show_result_mode: 'immediate' | 'after_close';
  opens_at: string | null;
  closes_at: string | null;
  is_published: number;
  question_count: number;
  total_points: number;
  attempts_count: number;
  needs_grading_count: number;
  // Student fields
  my_attempts_count?: number;
  active_attempt_id?: number | null;
  active_expires_at?: string | null;
  latest_attempt_id?: number | null;
  latest_status?: string | null;
  latest_needs_grading?: number;
  best_score?: number | null;
  can_view_result?: boolean;
}

interface QuizQuestionItem {
  id: number;
  quiz_id: number;
  order_index: number;
  type: 'mcq' | 'essay';
  prompt: string;
  image_path: string | null;
  image_name: string | null;
  options: QuizOption[];
  correct_option: string | null;
  points: number;
  explanation: string;
}

interface AttemptSummary {
  id: number;
  quiz_id: number;
  student_id: number;
  student_identifier: string;
  student_name: string;
  attempt_number: number;
  status: 'in_progress' | 'submitted' | 'graded';
  started_at: string;
  submitted_at: string | null;
  earned_points: number;
  max_points: number;
  total_score: number | null;
  needs_manual_grading: number;
}

interface AttemptDetailPayload {
  class: { id: number; name: string } | null;
  quiz: {
    id: number;
    class_id: number;
    title: string;
    duration_minutes: number;
    show_result_mode: 'immediate' | 'after_close';
    closes_at: string | null;
  };
  student: { identifier: string; full_name: string } | null;
  resultsReleased: boolean;
  attempt: {
    id: number;
    attempt_number: number;
    status: 'in_progress' | 'submitted' | 'graded';
    started_at: string;
    submitted_at: string | null;
    needs_manual_grading: number;
    earned_points?: number;
    max_points?: number;
    total_score?: number | null;
  };
  questions: Array<{
    id: number;
    number: number;
    type: 'mcq' | 'essay';
    prompt: string;
    image_path: string | null;
    image_name: string | null;
    points: number;
    options: QuizOption[];
    selected_option: string | null;
    essay_text: string;
    correct_option?: string | null;
    explanation?: string;
    is_correct?: number | null;
    points_awarded?: number | null;
    feedback?: string;
  }>;
}

interface CsvImportResult {
  imported: number;
  failed: number;
  errors: Array<{ row: number; reason: string }>;
}

interface ClassQuizzesTabProps {
  classId: number;
  canManage: boolean;
  sessions: Array<{ id: number; meeting_number: number; title: string }>;
  onFeedback: (msg: string) => void;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'];

const CSV_TEMPLATE = [
  'type,prompt,option_a,option_b,option_c,option_d,correct,points,explanation',
  'mcq,"Hasil dari 2^3 x 2^2 adalah...",16,32,64,12,B,25,"Gunakan sifat pangkat: 2^(3+2) = 2^5 = 32."',
  'essay,"Jelaskan langkah menyederhanakan bentuk (a^2)^3 / a^4!",,,,,,50,"Gunakan sifat pangkat berjenjang dan pembagian basis sama."',
].join('\n');

function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return toLocalDateTimeInputValue(d);
}

function localInputToIso(val: string): string | null {
  if (!val.trim()) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function ClassQuizzesTab({
  classId,
  canManage,
  sessions,
  onFeedback,
}: ClassQuizzesTabProps) {
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create / Edit Quiz modal
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<QuizSummary | null>(null);
  const [qTitle, setQTitle] = useState('');
  const [qDescription, setQDescription] = useState('');
  const [qSessionId, setQSessionId] = useState('');
  const [qDuration, setQDuration] = useState('30');
  const [qMaxAttempts, setQMaxAttempts] = useState('1');
  const [qShuffleQuestions, setQShuffleQuestions] = useState(false);
  const [qShuffleOptions, setQShuffleOptions] = useState(false);
  const [qShowResultMode, setQShowResultMode] = useState<'immediate' | 'after_close'>('immediate');
  const [qOpensAt, setQOpensAt] = useState('');
  const [qClosesAt, setQClosesAt] = useState('');
  const [qSaving, setQSaving] = useState(false);
  const [qErr, setQErr] = useState('');

  // Confirm delete quiz or question
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'quiz' | 'question';
    id: number;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Manage Questions modal (Manual + CSV Import)
  const [questionsQuiz, setQuestionsQuiz] = useState<QuizSummary | null>(null);
  const [questionsTab, setQuestionsTab] = useState<'manual' | 'csv'>('manual');
  const [questions, setQuestions] = useState<QuizQuestionItem[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuizQuestionItem | null>(null);
  const [qfType, setQfType] = useState<'mcq' | 'essay'>('mcq');
  const [qfPrompt, setQfPrompt] = useState('');
  const [qfPoints, setQfPoints] = useState('25');
  const [qfExplanation, setQfExplanation] = useState('');
  const [qfOptions, setQfOptions] = useState<QuizOption[]>([
    { key: 'A', text: '' },
    { key: 'B', text: '' },
    { key: 'C', text: '' },
    { key: 'D', text: '' },
  ]);
  const [qfCorrect, setQfCorrect] = useState('A');
  const [qfImage, setQfImage] = useState<File | null>(null);
  const [qfRemoveImage, setQfRemoveImage] = useState(false);
  const [qfSaving, setQfSaving] = useState(false);
  const [qfErr, setQfErr] = useState('');

  // CSV Import state
  const [csvText, setCsvText] = useState('');
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvResult, setCsvResult] = useState<CsvImportResult | null>(null);
  const [csvErr, setCsvErr] = useState('');

  // Teacher Attempts & Essay Grading modal
  const [attemptsQuiz, setAttemptsQuiz] = useState<QuizSummary | null>(null);
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [attemptsLoading, setAttemptsLoading] = useState(false);
  const [selectedAttemptDetail, setSelectedAttemptDetail] = useState<AttemptDetailPayload | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [essayDrafts, setEssayDrafts] = useState<Record<number, { points: string; feedback: string }>>({});
  const [gradeSaving, setGradeSaving] = useState(false);
  const [gradeErr, setGradeErr] = useState('');

  // Student Review modal
  const [reviewDetail, setReviewDetail] = useState<AttemptDetailPayload | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);

  // Copy quiz modal
  const [copyQuizTarget, setCopyQuizTarget] = useState<QuizSummary | null>(null);

  const loadQuizzes = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError('');
    }
    try {
      const res = await apiRequest<{ quizzes: QuizSummary[] }>(`/classes/${classId}/quizzes`);
      setQuizzes(res.quizzes);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Gagal memuat daftar kuis.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [classId]);

  useEffect(() => {
    if (Number.isInteger(classId)) {
      void loadQuizzes();
    }
  }, [classId, loadQuizzes]);

  useEffect(() => {
    if (!Number.isInteger(classId)) return;
    return subscribeRealtime('quiz:updated', (payload) => {
      if (payload.classId === undefined || Number(payload.classId) === classId) {
        void loadQuizzes(true);
      }
    });
  }, [classId, loadQuizzes]);

  function openCreateQuiz() {
    setEditingQuiz(null);
    setQTitle('');
    setQDescription('');
    setQSessionId('');
    setQDuration('30');
    setQMaxAttempts('1');
    setQShuffleQuestions(false);
    setQShuffleOptions(false);
    setQShowResultMode('immediate');
    setQOpensAt('');
    setQClosesAt('');
    setQErr('');
    setQuizModalOpen(true);
  }

  function openEditQuiz(quiz: QuizSummary) {
    setEditingQuiz(quiz);
    setQTitle(quiz.title);
    setQDescription(quiz.description || '');
    setQSessionId(quiz.session_id ? String(quiz.session_id) : '');
    setQDuration(String(quiz.duration_minutes));
    setQMaxAttempts(String(quiz.max_attempts));
    setQShuffleQuestions(quiz.shuffle_questions === 1);
    setQShuffleOptions(quiz.shuffle_options === 1);
    setQShowResultMode(quiz.show_result_mode);
    setQOpensAt(isoToLocalInput(quiz.opens_at));
    setQClosesAt(isoToLocalInput(quiz.closes_at));
    setQErr('');
    setQuizModalOpen(true);
  }

  async function handleSaveQuiz(e: FormEvent) {
    e.preventDefault();
    setQErr('');
    setQSaving(true);
    try {
      const payload = {
        title: qTitle.trim(),
        description: qDescription.trim(),
        sessionId: qSessionId ? Number(qSessionId) : null,
        durationMinutes: Number(qDuration) || 0,
        maxAttempts: Math.max(1, Number(qMaxAttempts) || 1),
        shuffleQuestions: qShuffleQuestions,
        shuffleOptions: qShuffleOptions,
        showResultMode: qShowResultMode,
        opensAt: localInputToIso(qOpensAt),
        closesAt: localInputToIso(qClosesAt),
      };

      if (editingQuiz) {
        await apiRequest(`/quizzes/${editingQuiz.id}`, { method: 'PATCH', body: payload });
        onFeedback('Pengaturan kuis berhasil diperbarui.');
      } else {
        await apiRequest(`/classes/${classId}/quizzes`, { method: 'POST', body: payload });
        onFeedback('Draf kuis baru dibuat. Tambahkan soal sebelum menerbitkan.');
      }
      setQuizModalOpen(false);
      await loadQuizzes(true);
    } catch (err) {
      setQErr(err instanceof Error ? err.message : 'Gagal menyimpan kuis.');
    } finally {
      setQSaving(false);
    }
  }

  async function handleTogglePublish(quiz: QuizSummary) {
    const next = quiz.is_published !== 1;
    try {
      await apiRequest(`/quizzes/${quiz.id}`, {
        method: 'PATCH',
        body: { isPublished: next },
      });
      await loadQuizzes(true);
      onFeedback(
        next
          ? 'Kuis diterbitkan dan notifikasi dikirim ke siswa.'
          : 'Kuis dikembalikan ke status Draf.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status publikasi kuis.');
    }
  }

  async function executeDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === 'quiz') {
        await apiRequest(`/quizzes/${deleteTarget.id}`, { method: 'DELETE' });
        onFeedback('Kuis berhasil dihapus.');
        await loadQuizzes(true);
      } else {
        await apiRequest(`/quiz-questions/${deleteTarget.id}`, { method: 'DELETE' });
        onFeedback('Soal berhasil dihapus.');
        if (questionsQuiz) {
          await loadQuestions(questionsQuiz.id);
        }
        await loadQuizzes(true);
      }
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus data.');
    } finally {
      setDeleting(false);
    }
  }

  const loadQuestions = useCallback(async (quizId: number) => {
    setQuestionsLoading(true);
    try {
      const res = await apiRequest<{ questions: QuizQuestionItem[] }>(
        `/quizzes/${quizId}/questions`,
      );
      setQuestions(res.questions);
    } catch (err) {
      setQfErr(err instanceof Error ? err.message : 'Gagal memuat bank soal.');
    } finally {
      setQuestionsLoading(false);
    }
  }, []);

  function resetQuestionForm() {
    setEditingQuestion(null);
    setQfType('mcq');
    setQfPrompt('');
    setQfPoints('25');
    setQfExplanation('');
    setQfOptions([
      { key: 'A', text: '' },
      { key: 'B', text: '' },
      { key: 'C', text: '' },
      { key: 'D', text: '' },
    ]);
    setQfCorrect('A');
    setQfImage(null);
    setQfRemoveImage(false);
    setQfErr('');
  }

  function openQuestionsModal(quiz: QuizSummary, tab: 'manual' | 'csv' = 'manual') {
    setQuestionsQuiz(quiz);
    setQuestionsTab(tab);
    resetQuestionForm();
    setCsvText('');
    setCsvResult(null);
    setCsvErr('');
    void loadQuestions(quiz.id);
  }

  function startEditQuestion(q: QuizQuestionItem) {
    setEditingQuestion(q);
    setQfType(q.type);
    setQfPrompt(q.prompt);
    setQfPoints(String(q.points));
    setQfExplanation(q.explanation || '');
    if (q.type === 'mcq' && q.options.length > 0) {
      setQfOptions(q.options.map((o, i) => ({ key: o.key || OPTION_KEYS[i], text: o.text })));
      setQfCorrect(q.correct_option || q.options[0].key || 'A');
    } else {
      setQfOptions([
        { key: 'A', text: '' },
        { key: 'B', text: '' },
        { key: 'C', text: '' },
        { key: 'D', text: '' },
      ]);
      setQfCorrect('A');
    }
    setQfImage(null);
    setQfRemoveImage(false);
    setQfErr('');
    setQuestionsTab('manual');
  }

  function addOptionRow() {
    if (qfOptions.length >= 5) return;
    const nextKey = OPTION_KEYS[qfOptions.length];
    setQfOptions([...qfOptions, { key: nextKey, text: '' }]);
  }

  function removeOptionRow(idx: number) {
    if (qfOptions.length <= 2) return;
    const updated = qfOptions
      .filter((_, i) => i !== idx)
      .map((o, i) => ({ ...o, key: OPTION_KEYS[i] }));
    setQfOptions(updated);
    if (!updated.some((o) => o.key === qfCorrect)) {
      setQfCorrect(updated[0].key);
    }
  }

  async function handleSaveQuestion(e: FormEvent) {
    e.preventDefault();
    if (!questionsQuiz) return;
    setQfErr('');
    setQfSaving(true);
    try {
      const fd = new FormData();
      fd.append('type', qfType);
      fd.append('prompt', qfPrompt.trim());
      fd.append('points', qfPoints);
      fd.append('explanation', qfExplanation.trim());
      if (qfType === 'mcq') {
        const cleanedOptions = qfOptions
          .map((o, i) => ({ key: OPTION_KEYS[i], text: o.text.trim() }))
          .filter((o) => o.text.length > 0);
        if (cleanedOptions.length < 2) {
          setQfErr('Pilihan ganda minimal memiliki 2 opsi jawaban terisi.');
          setQfSaving(false);
          return;
        }
        if (!cleanedOptions.some((o) => o.key === qfCorrect)) {
          setQfErr('Pilih satu kunci jawaban dari opsi yang terisi.');
          setQfSaving(false);
          return;
        }
        fd.append('options', JSON.stringify(cleanedOptions));
        fd.append('correctOption', qfCorrect);
      }
      if (qfImage) fd.append('image', qfImage);
      if (qfRemoveImage && !qfImage) fd.append('removeImage', 'true');

      if (editingQuestion) {
        await apiRequest(`/quiz-questions/${editingQuestion.id}`, {
          method: 'PATCH',
          formData: fd,
        });
        onFeedback('Soal berhasil diperbarui.');
      } else {
        await apiRequest(`/quizzes/${questionsQuiz.id}/questions`, {
          method: 'POST',
          formData: fd,
        });
        onFeedback('Soal baru berhasil ditambahkan.');
      }

      resetQuestionForm();
      await loadQuestions(questionsQuiz.id);
      await loadQuizzes(true);
    } catch (err) {
      setQfErr(err instanceof Error ? err.message : 'Gagal menyimpan soal.');
    } finally {
      setQfSaving(false);
    }
  }

  function handleDownloadCsvTemplate() {
    const blob = new Blob([CSV_TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template-soal-kuis.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function handleCsvFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  async function handleImportCsv(e: FormEvent) {
    e.preventDefault();
    if (!questionsQuiz) return;
    setCsvErr('');
    setCsvResult(null);
    if (!csvText.trim()) {
      setCsvErr('Pilih file CSV atau tempel isi CSV terlebih dahulu.');
      return;
    }
    setCsvImporting(true);
    try {
      const res = await apiRequest<CsvImportResult>(
        `/quizzes/${questionsQuiz.id}/questions/import-csv`,
        { method: 'POST', body: { csv: csvText } },
      );
      setCsvResult(res);
      if (res.imported > 0) {
        await loadQuestions(questionsQuiz.id);
        await loadQuizzes(true);
        onFeedback(`${res.imported} soal berhasil diimpor dari CSV.`);
      }
    } catch (err) {
      setCsvErr(err instanceof Error ? err.message : 'Gagal mengimpor CSV.');
    } finally {
      setCsvImporting(false);
    }
  }

  async function openAttemptsModal(quiz: QuizSummary) {
    setAttemptsQuiz(quiz);
    setSelectedAttemptDetail(null);
    setGradeErr('');
    setAttemptsLoading(true);
    try {
      const res = await apiRequest<{ attempts: AttemptSummary[] }>(
        `/quizzes/${quiz.id}/attempts`,
      );
      setAttempts(res.attempts);
    } catch (err) {
      setGradeErr(err instanceof Error ? err.message : 'Gagal memuat daftar percobaan.');
    } finally {
      setAttemptsLoading(false);
    }
  }

  async function openAttemptDetailForGrading(attemptId: number) {
    setDetailLoading(true);
    setGradeErr('');
    try {
      const res = await apiRequest<AttemptDetailPayload>(`/quiz-attempts/${attemptId}`);
      setSelectedAttemptDetail(res);
      const drafts: Record<number, { points: string; feedback: string }> = {};
      for (const q of res.questions) {
        if (q.type === 'essay') {
          drafts[q.id] = {
            points:
              q.points_awarded !== null && q.points_awarded !== undefined
                ? String(q.points_awarded)
                : '',
            feedback: q.feedback || '',
          };
        }
      }
      setEssayDrafts(drafts);
    } catch (err) {
      setGradeErr(err instanceof Error ? err.message : 'Gagal memuat detail jawaban.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleSaveEssayGrades() {
    if (!selectedAttemptDetail || !attemptsQuiz) return;
    setGradeErr('');
    setGradeSaving(true);
    try {
      const answers = selectedAttemptDetail.questions
        .filter((q) => q.type === 'essay')
        .map((q) => {
          const d = essayDrafts[q.id] || { points: '0', feedback: '' };
          return {
            questionId: q.id,
            pointsAwarded: Math.max(0, Math.min(q.points, Number(d.points) || 0)),
            feedback: d.feedback.trim(),
          };
        });

      const res = await apiRequest<{ message: string }>(
        `/quiz-attempts/${selectedAttemptDetail.attempt.id}/grade`,
        { method: 'PATCH', body: { answers } },
      );
      onFeedback(res.message);
      await openAttemptDetailForGrading(selectedAttemptDetail.attempt.id);
      const listRes = await apiRequest<{ attempts: AttemptSummary[] }>(
        `/quizzes/${attemptsQuiz.id}/attempts`,
      );
      setAttempts(listRes.attempts);
      await loadQuizzes(true);
    } catch (err) {
      setGradeErr(err instanceof Error ? err.message : 'Gagal menyimpan nilai esai.');
    } finally {
      setGradeSaving(false);
    }
  }

  async function openStudentReview(attemptId: number) {
    setReviewLoading(true);
    setReviewDetail(null);
    try {
      const res = await apiRequest<AttemptDetailPayload>(`/quiz-attempts/${attemptId}`);
      setReviewDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat hasil kuis.');
    } finally {
      setReviewLoading(false);
    }
  }

  if (loading) {
    return <LoadingState label="Memuat daftar kuis..." />;
  }

  const nowMs = Date.now();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
          Kuis ({quizzes.length})
        </h2>
        {canManage && (
          <button
            type="button"
            onClick={openCreateQuiz}
            className="rf-btn rf-btn-primary rf-btn-sm"
          >
            <IconPlus size={16} />
            <span>Buat Kuis</span>
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: 'var(--red-bg)',
            borderColor: 'var(--red-border)',
            color: 'var(--red-text)',
          }}
        >
          {error}
        </div>
      )}

      {quizzes.length === 0 ? (
        <EmptyState
          title="Belum ada kuis"
          description={canManage ? 'Buat kuis pertama Anda lalu isi soal secara manual atau impor CSV.' : undefined}
        />
      ) : (
        <div className="rf-stagger space-y-4">
          {quizzes.map((quiz) => {
            const notOpenedYet = quiz.opens_at ? new Date(quiz.opens_at).getTime() > nowMs : false;
            const isClosed = quiz.closes_at ? new Date(quiz.closes_at).getTime() < nowMs : false;
            const myAttempts = quiz.my_attempts_count ?? 0;
            const remainingAttempts = Math.max(0, quiz.max_attempts - myAttempts);
            const hasActive = Boolean(quiz.active_attempt_id);
            const canStartOrRetry = !notOpenedYet && !isClosed && (hasActive || remainingAttempts > 0);

            return (
              <article key={quiz.id} className="rf-surface p-5">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {canManage && (
                        <span
                          className={
                            quiz.is_published === 1
                              ? 'rf-badge rf-badge-hadir'
                              : 'rf-badge rf-badge-neutral'
                          }
                        >
                          {quiz.is_published === 1 ? 'Terbit' : 'Draf'}
                        </span>
                      )}
                      {quiz.meeting_number && (
                        <span className="font-mono-data rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          Pertemuan {quiz.meeting_number}
                        </span>
                      )}
                      <span className="font-mono-data text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                        {quiz.duration_minutes > 0 ? `${quiz.duration_minutes} menit` : 'Tanpa timer'}
                      </span>
                      <span className="font-mono-data text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {quiz.question_count} soal ({quiz.total_points} poin)
                      </span>
                      <span className="font-mono-data text-xs" style={{ color: 'var(--text-secondary)' }}>
                        Maks {quiz.max_attempts}x percobaan
                      </span>
                    </div>

                    <h3 className="text-lg font-bold" style={{ color: 'var(--navy)' }}>
                      {quiz.title}
                    </h3>

                    {quiz.description && (
                      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                        {quiz.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {quiz.opens_at && <span>Buka: {formatDateTimeId(quiz.opens_at)}</span>}
                      {quiz.closes_at && <span>Tutup: {formatDateTimeId(quiz.closes_at)}</span>}
                      <span>
                        Hasil: {quiz.show_result_mode === 'immediate' ? 'Langsung terlihat' : 'Setelah ditutup'}
                      </span>
                      {quiz.shuffle_questions === 1 && <span>Acak soal</span>}
                      {quiz.shuffle_options === 1 && <span>Acak opsi</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canManage ? (
                      <>
                        {quiz.needs_grading_count > 0 && (
                          <span className="rf-badge rf-badge-izin font-mono-data">
                            {quiz.needs_grading_count} perlu nilai esai
                          </span>
                        )}
                        <span className="font-mono-data text-xs font-semibold text-slate-600">
                          {quiz.attempts_count} dikumpulkan
                        </span>
                        <button
                          type="button"
                          onClick={() => openQuestionsModal(quiz, 'manual')}
                          className="rf-btn rf-btn-secondary rf-btn-sm"
                        >
                          Soal ({quiz.question_count})
                        </button>
                        <button
                          type="button"
                          onClick={() => void openAttemptsModal(quiz)}
                          className="rf-btn rf-btn-secondary rf-btn-sm"
                        >
                          Hasil
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditQuiz(quiz)}
                          className="rf-btn rf-btn-secondary rf-btn-sm"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setCopyQuizTarget(quiz)}
                          className="rf-btn rf-btn-secondary rf-btn-sm"
                        >
                          Salin
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleTogglePublish(quiz)}
                          className={
                            quiz.is_published === 1
                              ? 'rf-btn rf-btn-secondary rf-btn-sm'
                              : 'rf-btn rf-btn-primary rf-btn-sm'
                          }
                        >
                          {quiz.is_published === 1 ? 'Tarik Draf' : 'Terbitkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ kind: 'quiz', id: quiz.id, label: quiz.title })
                          }
                          aria-label={`Hapus kuis ${quiz.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700"
                        >
                          <IconTrash size={16} />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="font-mono-data text-xs text-slate-600">
                          Percobaan {myAttempts}/{quiz.max_attempts}
                        </span>
                        {quiz.best_score !== null && quiz.best_score !== undefined ? (
                          <span className="rf-badge rf-badge-hadir font-mono-data">
                            Nilai {quiz.best_score}
                          </span>
                        ) : quiz.latest_needs_grading === 1 ? (
                          <span className="rf-badge rf-badge-izin">Menunggu nilai esai</span>
                        ) : quiz.latest_attempt_id && !quiz.can_view_result ? (
                          <span className="rf-badge rf-badge-neutral">Nilai disembunyikan</span>
                        ) : notOpenedYet ? (
                          <span className="rf-badge rf-badge-neutral">Belum dibuka</span>
                        ) : isClosed ? (
                          <span className="rf-badge rf-badge-alpha">Ditutup</span>
                        ) : null}

                        {quiz.latest_attempt_id && (
                          <button
                            type="button"
                            onClick={() => void openStudentReview(quiz.latest_attempt_id!)}
                            className="rf-btn rf-btn-secondary rf-btn-sm"
                          >
                            Lihat Hasil
                          </button>
                        )}
                        {canStartOrRetry && (
                          <Link
                            to={`/kuis/${quiz.id}/kerjakan`}
                            className="rf-btn rf-btn-primary rf-btn-sm"
                          >
                            {hasActive
                              ? 'Lanjutkan Kuis'
                              : myAttempts > 0
                                ? 'Coba Lagi'
                                : 'Mulai Kuis'}
                          </Link>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* MODAL: Create / Edit Quiz */}
      <Modal
        open={quizModalOpen}
        onClose={() => setQuizModalOpen(false)}
        title={editingQuiz ? 'Edit Pengaturan Kuis' : 'Buat Kuis Baru'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveQuiz} className="space-y-4">
          <div>
            <label htmlFor="quiz-title" className="mb-1 block text-sm font-semibold text-slate-800">
              Judul Kuis <span className="text-red-700">*</span>
            </label>
            <input
              id="quiz-title"
              type="text"
              value={qTitle}
              onChange={(e) => setQTitle(e.target.value)}
              placeholder="Contoh: Kuis Bab 2: Persamaan Kuadrat"
              className="w-full"
              required
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="quiz-desc" className="mb-1 block text-sm font-semibold text-slate-800">
              Petunjuk / Deskripsi
            </label>
            <textarea
              id="quiz-desc"
              rows={2}
              value={qDescription}
              onChange={(e) => setQDescription(e.target.value)}
              placeholder="Aturan pengerjaan singkat untuk siswa"
              className="w-full"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="quiz-session" className="mb-1 block text-sm font-semibold text-slate-800">
                Pertemuan
              </label>
              <select
                id="quiz-session"
                value={qSessionId}
                onChange={(e) => setQSessionId(e.target.value)}
                className="w-full"
              >
                <option value="">Umum</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    P{s.meeting_number}: {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="quiz-duration" className="mb-1 block text-sm font-semibold text-slate-800">
                Durasi (menit)
              </label>
              <input
                id="quiz-duration"
                type="number"
                min={0}
                max={360}
                value={qDuration}
                onChange={(e) => setQDuration(e.target.value)}
                className="w-full font-mono-data"
              />
              <span className="mt-0.5 block text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Isi 0 untuk tanpa timer
              </span>
            </div>
            <div>
              <label htmlFor="quiz-attempts" className="mb-1 block text-sm font-semibold text-slate-800">
                Maks Percobaan
              </label>
              <input
                id="quiz-attempts"
                type="number"
                min={1}
                max={10}
                value={qMaxAttempts}
                onChange={(e) => setQMaxAttempts(e.target.value)}
                className="w-full font-mono-data"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="quiz-opens" className="mb-1 block text-sm font-semibold text-slate-800">
                Waktu Buka (opsional)
              </label>
              <input
                id="quiz-opens"
                type="datetime-local"
                value={qOpensAt}
                onChange={(e) => setQOpensAt(e.target.value)}
                className="w-full"
              />
            </div>
            <div>
              <label htmlFor="quiz-closes" className="mb-1 block text-sm font-semibold text-slate-800">
                Waktu Tutup (opsional)
              </label>
              <input
                id="quiz-closes"
                type="datetime-local"
                value={qClosesAt}
                onChange={(e) => setQClosesAt(e.target.value)}
                className="w-full"
              />
            </div>
          </div>

          <div>
            <label htmlFor="quiz-result-mode" className="mb-1 block text-sm font-semibold text-slate-800">
              Tampilkan Nilai & Pembahasan
            </label>
            <select
              id="quiz-result-mode"
              value={qShowResultMode}
              onChange={(e) =>
                setQShowResultMode(e.target.value === 'after_close' ? 'after_close' : 'immediate')
              }
              className="w-full"
            >
              <option value="immediate">Langsung setelah siswa mengumpulkan</option>
              <option value="after_close">Setelah waktu tutup kuis lewat</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={qShuffleQuestions}
                onChange={(e) => setQShuffleQuestions(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Acak urutan soal</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={qShuffleOptions}
                onChange={(e) => setQShuffleOptions(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Acak urutan opsi PG</span>
            </label>
          </div>

          {qErr && (
            <p role="alert" className="text-sm font-medium text-red-700">
              {qErr}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setQuizModalOpen(false)}
              className="rf-btn rf-btn-secondary"
            >
              Batal
            </button>
            <button type="submit" disabled={qSaving} className="rf-btn rf-btn-primary">
              {qSaving ? 'Menyimpan...' : editingQuiz ? 'Simpan Perubahan' : 'Buat Draf Kuis'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: Manage Questions (Manual + CSV) */}
      <Modal
        open={Boolean(questionsQuiz)}
        onClose={() => setQuestionsQuiz(null)}
        title={questionsQuiz ? `Bank Soal · ${questionsQuiz.title}` : 'Bank Soal'}
        subtitle={`${questions.length} soal tersimpan`}
        maxWidthClass="max-w-4xl"
      >
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2 border-b pb-3" style={{ borderColor: 'var(--border-default)' }}>
            <button
              type="button"
              onClick={() => setQuestionsTab('manual')}
              className={
                questionsTab === 'manual'
                  ? 'rf-btn rf-btn-navy rf-btn-sm'
                  : 'rf-btn rf-btn-secondary rf-btn-sm'
              }
            >
              Editor Manual
            </button>
            <button
              type="button"
              onClick={() => setQuestionsTab('csv')}
              className={
                questionsTab === 'csv'
                  ? 'rf-btn rf-btn-navy rf-btn-sm'
                  : 'rf-btn rf-btn-secondary rf-btn-sm'
              }
            >
              Impor CSV
            </button>
          </div>

          {questionsTab === 'manual' ? (
            <div className="space-y-6">
              {/* Question Editor Form */}
              <form
                onSubmit={handleSaveQuestion}
                className="space-y-4 rounded-xl border p-4"
                style={{ borderColor: 'var(--border-default)', backgroundColor: 'var(--teal-tint)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold" style={{ color: 'var(--navy)' }}>
                    {editingQuestion ? 'Edit Soal' : 'Tambah Soal Baru'}
                  </h3>
                  {editingQuestion && (
                    <button
                      type="button"
                      onClick={resetQuestionForm}
                      className="text-xs font-semibold underline"
                      style={{ color: 'var(--teal)' }}
                    >
                      Batal Edit
                    </button>
                  )}
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="qf-type" className="mb-1 block text-xs font-semibold text-slate-800">
                      Tipe Soal
                    </label>
                    <select
                      id="qf-type"
                      value={qfType}
                      onChange={(e) => setQfType(e.target.value === 'essay' ? 'essay' : 'mcq')}
                      className="w-full"
                    >
                      <option value="mcq">Pilihan Ganda</option>
                      <option value="essay">Esai / Uraian</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="qf-points" className="mb-1 block text-xs font-semibold text-slate-800">
                      Bobot Poin
                    </label>
                    <input
                      id="qf-points"
                      type="number"
                      min={0.5}
                      max={1000}
                      step="0.5"
                      value={qfPoints}
                      onChange={(e) => setQfPoints(e.target.value)}
                      className="w-full font-mono-data"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="qf-img" className="mb-1 block text-xs font-semibold text-slate-800">
                      Gambar Soal (opsional)
                    </label>
                    <input
                      id="qf-img"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        setQfImage(e.target.files?.[0] || null);
                        setQfRemoveImage(false);
                      }}
                      className="w-full text-xs"
                    />
                  </div>
                </div>

                {editingQuestion?.image_path && !qfRemoveImage && !qfImage && (
                  <div className="flex items-center gap-3 text-xs">
                    <img
                      src={getAuthenticatedFileUrl(editingQuestion.image_path)}
                      alt={editingQuestion.image_name || 'Lampiran soal'}
                      className="h-14 w-auto rounded border border-slate-200 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setQfRemoveImage(true)}
                      className="font-semibold text-red-700 underline"
                    >
                      Hapus gambar
                    </button>
                  </div>
                )}

                <div>
                  <label htmlFor="qf-prompt" className="mb-1 block text-xs font-semibold text-slate-800">
                    Pertanyaan <span className="text-red-700">*</span>
                  </label>
                  <textarea
                    id="qf-prompt"
                    rows={2}
                    value={qfPrompt}
                    onChange={(e) => setQfPrompt(e.target.value)}
                    placeholder="Tulis pertanyaan di sini..."
                    className="w-full"
                    required
                  />
                </div>

                {qfType === 'mcq' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800">
                        Opsi Jawaban (pilih tombol radio untuk kunci)
                      </span>
                      {qfOptions.length < 5 && (
                        <button
                          type="button"
                          onClick={addOptionRow}
                          className="text-xs font-semibold underline"
                          style={{ color: 'var(--teal)' }}
                        >
                          + Tambah Opsi
                        </button>
                      )}
                    </div>
                    {qfOptions.map((opt, idx) => (
                      <div key={opt.key} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="correct-option"
                          checked={qfCorrect === opt.key}
                          onChange={() => setQfCorrect(opt.key)}
                          aria-label={`Jadikan opsi ${opt.key} sebagai kunci`}
                          className="h-4 w-4 shrink-0"
                        />
                        <span className="font-mono-data w-6 text-xs font-bold text-slate-700">
                          {opt.key}.
                        </span>
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) => {
                            const next = [...qfOptions];
                            next[idx] = { ...next[idx], text: e.target.value };
                            setQfOptions(next);
                          }}
                          placeholder={`Isi opsi ${opt.key}`}
                          className="flex-1"
                        />
                        {qfOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removeOptionRow(idx)}
                            aria-label={`Hapus opsi ${opt.key}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <IconTrash size={14} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <label htmlFor="qf-exp" className="mb-1 block text-xs font-semibold text-slate-800">
                    Pembahasan / Rubrik Penilaian (opsional)
                  </label>
                  <input
                    id="qf-exp"
                    type="text"
                    value={qfExplanation}
                    onChange={(e) => setQfExplanation(e.target.value)}
                    placeholder="Ditampilkan pada ulasan hasil siswa"
                    className="w-full"
                  />
                </div>

                {qfErr && (
                  <p role="alert" className="text-xs font-semibold text-red-700">
                    {qfErr}
                  </p>
                )}

                <div className="flex justify-end">
                  <button type="submit" disabled={qfSaving} className="rf-btn rf-btn-primary rf-btn-sm">
                    {qfSaving ? 'Menyimpan...' : editingQuestion ? 'Simpan Soal' : 'Tambahkan Soal'}
                  </button>
                </div>
              </form>

              {/* Question List */}
              {questionsLoading ? (
                <LoadingState label="Memuat daftar soal..." />
              ) : questions.length === 0 ? (
                <p className="py-4 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Belum ada soal pada kuis ini.
                </p>
              ) : (
                <ol className="space-y-3">
                  {questions.map((q, idx) => (
                    <li key={q.id} className="rf-surface p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-data rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-800">
                            #{idx + 1}
                          </span>
                          <span
                            className={
                              q.type === 'mcq' ? 'rf-badge rf-badge-sakit' : 'rf-badge rf-badge-izin'
                            }
                          >
                            {q.type === 'mcq' ? 'Pilihan Ganda' : 'Esai'}
                          </span>
                          <span className="font-mono-data text-xs font-semibold text-slate-600">
                            {q.points} poin
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditQuestion(q)}
                            className="text-xs font-semibold underline"
                            style={{ color: 'var(--teal)' }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'question',
                                id: q.id,
                                label: `Soal #${idx + 1}`,
                              })
                            }
                            aria-label={`Hapus soal #${idx + 1}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <IconTrash size={14} />
                          </button>
                        </div>
                      </div>

                      <p className="whitespace-pre-wrap text-sm font-medium text-slate-900">
                        {q.prompt}
                      </p>

                      {q.image_path && (
                        <img
                          src={getAuthenticatedFileUrl(q.image_path)}
                          alt={q.image_name || `Gambar soal ${idx + 1}`}
                          className="max-h-48 rounded-lg border border-slate-200 object-contain"
                        />
                      )}

                      {q.type === 'mcq' && (
                        <ul className="grid gap-1.5 sm:grid-cols-2">
                          {q.options.map((opt) => {
                            const isCorrect = opt.key === q.correct_option;
                            return (
                              <li
                                key={opt.key}
                                className="flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs"
                                style={
                                  isCorrect
                                    ? {
                                        backgroundColor: 'var(--teal-tint)',
                                        borderColor: 'var(--teal-border)',
                                        color: 'var(--teal)',
                                        fontWeight: 600,
                                      }
                                    : { borderColor: 'var(--border-default)' }
                                }
                              >
                                <span className="font-mono-data font-bold">{opt.key}.</span>
                                <span className="flex-1">{opt.text}</span>
                                {isCorrect && <IconCheck size={13} />}
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      {q.explanation && (
                        <p className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>
                          Pembahasan: {q.explanation}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ) : (
            <form onSubmit={handleImportCsv} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <span>
                  Header didukung: <code>type,prompt,option_a,option_b,option_c,option_d,correct,points,explanation</code>
                </span>
                <button
                  type="button"
                  onClick={handleDownloadCsvTemplate}
                  className="rf-btn rf-btn-secondary rf-btn-sm"
                >
                  <IconDownload size={14} />
                  <span>Unduh Template CSV</span>
                </button>
              </div>

              <div>
                <label htmlFor="csv-file" className="mb-1 block text-xs font-semibold text-slate-800">
                  Pilih File CSV
                </label>
                <input
                  id="csv-file"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileChange}
                  className="w-full text-xs"
                />
              </div>

              <div>
                <label htmlFor="csv-textarea" className="mb-1 block text-xs font-semibold text-slate-800">
                  Atau Tempel Isi CSV
                </label>
                <textarea
                  id="csv-textarea"
                  rows={8}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder={CSV_TEMPLATE}
                  className="w-full font-mono-data text-xs"
                />
              </div>

              {csvErr && (
                <p role="alert" className="text-xs font-semibold text-red-700">
                  {csvErr}
                </p>
              )}

              {csvResult && (
                <div
                  role="status"
                  className="space-y-2 rounded-lg border p-3 text-xs"
                  style={{
                    backgroundColor: csvResult.failed > 0 ? 'var(--amber-bg)' : 'var(--teal-tint)',
                    borderColor: csvResult.failed > 0 ? 'var(--amber-border)' : 'var(--teal-border)',
                  }}
                >
                  <p className="font-bold">
                    Berhasil impor: {csvResult.imported} soal · Gagal: {csvResult.failed} baris
                  </p>
                  {csvResult.errors.length > 0 && (
                    <ul className="list-disc space-y-0.5 pl-4">
                      {csvResult.errors.map((err, i) => (
                        <li key={i}>
                          Baris {err.row}: {err.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="flex justify-end">
                <button type="submit" disabled={csvImporting} className="rf-btn rf-btn-primary">
                  {csvImporting ? 'Mengimpor...' : 'Impor Soal Sekarang'}
                </button>
              </div>
            </form>
          )}
        </div>
      </Modal>

      {/* MODAL: Teacher Results & Essay Grading */}
      <Modal
        open={Boolean(attemptsQuiz)}
        onClose={() => {
          setAttemptsQuiz(null);
          setSelectedAttemptDetail(null);
        }}
        title={attemptsQuiz ? `Hasil Kuis · ${attemptsQuiz.title}` : 'Hasil Kuis'}
        maxWidthClass="max-w-4xl"
      >
        <div className="space-y-4">
          {gradeErr && (
            <p role="alert" className="text-xs font-semibold text-red-700">
              {gradeErr}
            </p>
          )}

          {selectedAttemptDetail ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-default)' }}>
                <div>
                  <h3 className="text-base font-bold" style={{ color: 'var(--navy)' }}>
                    {selectedAttemptDetail.student?.full_name} ({selectedAttemptDetail.student?.identifier})
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Percobaan #{selectedAttemptDetail.attempt.attempt_number} ·{' '}
                    Skor sementara/akhir:{' '}
                    <strong className="font-mono-data">
                      {selectedAttemptDetail.attempt.total_score ?? 0}/100
                    </strong>{' '}
                    ({selectedAttemptDetail.attempt.earned_points ?? 0}/{selectedAttemptDetail.attempt.max_points ?? 0} poin)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAttemptDetail(null)}
                  className="rf-btn rf-btn-secondary rf-btn-sm"
                >
                  Kembali ke Daftar
                </button>
              </div>

              {detailLoading ? (
                <LoadingState label="Memuat jawaban siswa..." />
              ) : (
                <div className="space-y-3">
                  {selectedAttemptDetail.questions.map((q) => (
                    <div key={q.id} className="rf-surface p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-data text-xs font-bold text-slate-700">
                          Soal #{q.number} · {q.type === 'mcq' ? 'PG' : 'Esai'} (maks {q.points} poin)
                        </span>
                        {q.type === 'mcq' && (
                          <span
                            className={
                              q.is_correct === 1 ? 'rf-badge rf-badge-hadir' : 'rf-badge rf-badge-alpha'
                            }
                          >
                            {q.is_correct === 1 ? `Benar (+${q.points_awarded ?? 0})` : 'Salah (0)'}
                          </span>
                        )}
                      </div>
                      <p className="whitespace-pre-wrap text-sm font-medium text-slate-900">
                        {q.prompt}
                      </p>

                      {q.type === 'mcq' ? (
                        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          Jawaban siswa: <strong className="font-mono-data">{q.selected_option || '(kosong)'}</strong> · Kunci:{' '}
                          <strong className="font-mono-data">{q.correct_option}</strong>
                        </p>
                      ) : (
                        <div className="space-y-2">
                          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm whitespace-pre-wrap text-slate-800">
                            {q.essay_text || '(Siswa tidak menulis jawaban)'}
                          </div>
                          <div className="grid gap-3 sm:grid-cols-4">
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-slate-700">
                                Skor (0 - {q.points})
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={q.points}
                                step="0.5"
                                value={essayDrafts[q.id]?.points ?? ''}
                                onChange={(e) =>
                                  setEssayDrafts((prev) => ({
                                    ...prev,
                                    [q.id]: {
                                      points: e.target.value,
                                      feedback: prev[q.id]?.feedback || '',
                                    },
                                  }))
                                }
                                className="w-full font-mono-data"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <label className="mb-1 block text-xs font-semibold text-slate-700">
                                Catatan / Umpan Balik
                              </label>
                              <input
                                type="text"
                                value={essayDrafts[q.id]?.feedback ?? ''}
                                onChange={(e) =>
                                  setEssayDrafts((prev) => ({
                                    ...prev,
                                    [q.id]: {
                                      points: prev[q.id]?.points || '',
                                      feedback: e.target.value,
                                    },
                                  }))
                                }
                                placeholder="Umpan balik singkat untuk siswa"
                                className="w-full"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  {selectedAttemptDetail.questions.some((q) => q.type === 'essay') && (
                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        disabled={gradeSaving}
                        onClick={() => void handleSaveEssayGrades()}
                        className="rf-btn rf-btn-primary"
                      >
                        {gradeSaving ? 'Menyimpan Nilai...' : 'Simpan Nilai Esai'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : attemptsLoading ? (
            <LoadingState label="Memuat daftar pengerjaan..." />
          ) : attempts.length === 0 ? (
            <EmptyState title="Belum ada siswa yang mengerjakan kuis ini" />
          ) : (
            <div className="rf-table-wrapper">
              <table className="rf-table">
                <thead>
                  <tr>
                    <th>Siswa</th>
                    <th>Ke-</th>
                    <th>Status</th>
                    <th>Skor</th>
                    <th>Dikumpulkan</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {attempts.map((a) => (
                    <tr key={a.id}>
                      <th>
                        {a.student_name}
                        <div className="font-mono-data text-[11px] font-normal text-slate-500">
                          {a.student_identifier}
                        </div>
                      </th>
                      <td className="font-mono-data">{a.attempt_number}</td>
                      <td>
                        {a.status === 'in_progress' ? (
                          <span className="rf-badge rf-badge-neutral">Sedang dikerjakan</span>
                        ) : a.needs_manual_grading === 1 ? (
                          <span className="rf-badge rf-badge-izin">Perlu nilai esai</span>
                        ) : (
                          <span className="rf-badge rf-badge-hadir">Selesai dinilai</span>
                        )}
                      </td>
                      <td className="font-mono-data font-bold">
                        {a.status === 'in_progress' ? '-' : (a.total_score ?? 0)}
                      </td>
                      <td className="text-xs">{formatDateTimeId(a.submitted_at)}</td>
                      <td>
                        {a.status !== 'in_progress' && (
                          <button
                            type="button"
                            onClick={() => void openAttemptDetailForGrading(a.id)}
                            className="rf-btn rf-btn-secondary rf-btn-sm"
                          >
                            {a.needs_manual_grading === 1 ? 'Nilai Esai' : 'Detail'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>

      {/* MODAL: Student Review Result */}
      <Modal
        open={reviewLoading || Boolean(reviewDetail)}
        onClose={() => setReviewDetail(null)}
        title={reviewDetail ? `Hasil Kuis · ${reviewDetail.quiz.title}` : 'Memuat Hasil Kuis'}
        maxWidthClass="max-w-3xl"
      >
        {reviewLoading || !reviewDetail ? (
          <LoadingState label="Memuat ulasan jawaban..." />
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border p-4" style={{ borderColor: 'var(--teal-border)', backgroundColor: 'var(--teal-tint)' }}>
              {reviewDetail.resultsReleased ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold" style={{ color: 'var(--teal)' }}>
                      {reviewDetail.attempt.needs_manual_grading === 1
                        ? 'Menunggu Penilaian Esai'
                        : 'Nilai Akhir'}
                    </p>
                    <p className="font-mono-data text-2xl font-bold" style={{ color: 'var(--navy)' }}>
                      {reviewDetail.attempt.total_score ?? 0} / 100
                    </p>
                  </div>
                  <p className="font-mono-data text-xs text-slate-700">
                    Poin: {reviewDetail.attempt.earned_points ?? 0} / {reviewDetail.attempt.max_points ?? 0}
                  </p>
                </div>
              ) : (
                <p className="text-sm font-medium" style={{ color: 'var(--navy)' }}>
                  Jawaban sudah dikumpulkan. Nilai dan pembahasan akan dibuka setelah waktu tutup kuis berakhir.
                </p>
              )}
            </div>

            {reviewDetail.resultsReleased && (
              <div className="space-y-3">
                {reviewDetail.questions.map((q) => (
                  <div key={q.id} className="rf-surface p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-data text-xs font-bold text-slate-700">
                        Soal #{q.number}
                      </span>
                      {q.type === 'mcq' ? (
                        <span
                          className={
                            q.is_correct === 1 ? 'rf-badge rf-badge-hadir' : 'rf-badge rf-badge-alpha'
                          }
                        >
                          {q.is_correct === 1 ? 'Benar' : 'Salah'} ({q.points_awarded ?? 0}/{q.points})
                        </span>
                      ) : (
                        <span className="rf-badge rf-badge-neutral font-mono-data">
                          {q.points_awarded !== null && q.points_awarded !== undefined
                            ? `${q.points_awarded}/${q.points} poin`
                            : 'Menunggu nilai'}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-slate-900">{q.prompt}</p>
                    {q.type === 'mcq' ? (
                      <p className="text-xs text-slate-600">
                        Jawaban Anda: <strong className="font-mono-data">{q.selected_option || '-'}</strong> · Kunci:{' '}
                        <strong className="font-mono-data">{q.correct_option}</strong>
                      </p>
                    ) : (
                      <p className="rounded bg-slate-50 p-2 text-xs text-slate-700 whitespace-pre-wrap">
                        {q.essay_text || '(kosong)'}
                      </p>
                    )}
                    {q.feedback && (
                      <p className="text-xs font-medium" style={{ color: 'var(--teal)' }}>
                        Catatan Guru: {q.feedback}
                      </p>
                    )}
                    {q.explanation && (
                      <p className="text-xs italic" style={{ color: 'var(--text-secondary)' }}>
                        Pembahasan: {q.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={deleteTarget?.kind === 'quiz' ? 'Hapus Kuis?' : 'Hapus Soal?'}
        description={`"${deleteTarget?.label || ''}" akan dihapus permanen beserta seluruh data terkait.`}
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void executeDelete()}
      />

      {copyQuizTarget && (
        <CopyToClassModal
          open={Boolean(copyQuizTarget)}
          onClose={() => setCopyQuizTarget(null)}
          sourceClassId={classId}
          itemKind="quiz"
          itemId={copyQuizTarget.id}
          itemTitle={copyQuizTarget.title}
          onCopied={(msg) => onFeedback(msg)}
        />
      )}
    </div>
  );
}
