import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { useApp } from '../../demo/context/AppContext';
import {
  errorMessage,
  isApiSession,
  CourseClassOption,
  ProposeSessionRequest,
  TopicResponse,
} from '../../../api';
import {
  QUESTION_DIFFICULTY_OPTIONS,
  type QuestionDifficultyValue,
} from '../../proposals/difficulty';
import {
  proposalGateway,
  subjectsOfCourseClasses,
} from '../../proposals/proposalGateway';
import type { SubmissionWithStatus } from '../../proposals/types';
import { SubmissionDetailModal } from './SubmissionDetailModal';
import { EditSubmissionModal } from './EditSubmissionModal';
import { BulkImportModal, type BulkImportOptions } from './BulkImportModal';
import type { ParsedQuestion } from '../bulkQuestionParser';
import {
  FilePlus,
  ListOrdered,
  Plus,
  Trash2,
  BookOpen,
  CheckCircle2,
  Eye,
  Send,
  Sparkles,
  Filter,
  RefreshCw,
  Edit3,
  Calendar,
  MessageSquare,
  Heart,
  GraduationCap,
  ChevronRight,
  ChevronLeft,
  Info,
  Clock,
  ListPlus,
} from 'lucide-react';
import { CardListSkeleton } from '../../../shared/components/Skeleton';

export const ProposeView: React.FC = () => {
  const { showToast } = useApp();
  // Hỗ trợ mở thẳng từ sidebar: /propose?view=my-submissions&status=PENDING
  const [searchParams] = useSearchParams();
  const initialStatus = searchParams.get('status');

  // Active view tab: 'create' | 'my-submissions'
  const [activeTab, setActiveTab] = useState<'create' | 'my-submissions'>(
    searchParams.get('view') === 'my-submissions' ? 'my-submissions' : 'create',
  );

  // Lớp học phần đang tham gia; chỉ lớp can_propose mới được đề xuất câu hỏi.
  const [courseClasses, setCourseClasses] = useState<CourseClassOption[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const proposableClasses = useMemo(
    () => courseClasses.filter((c) => c.can_propose),
    [courseClasses],
  );
  const enrolledSubjects = useMemo(
    () => subjectsOfCourseClasses(courseClasses),
    [courseClasses],
  );

  // My Submissions state
  const [submissions, setSubmissions] = useState<SubmissionWithStatus[]>([]);
  const [submissionsError, setSubmissionsError] = useState<string | null>(null);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [filterSubjectId, setFilterSubjectId] = useState<number | undefined>(undefined);
  const [filterStatus, setFilterStatus] = useState<'PENDING' | 'REVIEWING' | 'RESOLVED' | undefined>(
    initialStatus === 'PENDING' || initialStatus === 'REVIEWING' || initialStatus === 'RESOLVED'
      ? initialStatus
      : undefined,
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Active modals
  const [selectedDetailId, setSelectedDetailId] = useState<number | null>(null);
  const [selectedEditId, setSelectedEditId] = useState<number | null>(null);

  // Form state for creating a new proposal
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [selectedCourseClassId, setSelectedCourseClassId] = useState<number>(0);
  const selectedCourseClass = courseClasses.find(
    (c) => c.course_class_id === selectedCourseClassId,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [topics, setTopics] = useState<TopicResponse[]>([]);

  interface LocalQuestion {
    content: string;
    topic_id?: number;
    difficulty: QuestionDifficultyValue;
    media_urls: string[];
    options: { key: string; text: string; is_correct: boolean; media_url?: string }[];
    explanation: string;
    llm_generated: boolean;
    confidence: number;
  }

  const [questions, setQuestions] = useState<LocalQuestion[]>([
    {
      content: 'Trong giao thức TCP, cờ (Flag) nào được sử dụng để khởi tạo quá trình bắt tay 3 bước?',
      difficulty: 'UNCLASSIFIED',
      media_urls: [],
      options: [
        { key: 'A', text: 'SYN', is_correct: true },
        { key: 'B', text: 'ACK', is_correct: false },
        { key: 'C', text: 'FIN', is_correct: false },
        { key: 'D', text: 'RST', is_correct: false },
      ],
      explanation: 'Bên khởi tạo gửi gói tin mang cờ SYN = 1 để đồng bộ số thứ tự chuỗi ban đầu (ISN).',
      llm_generated: false,
      confidence: 4,
    },
  ]);
  const [activeQIndex, setActiveQIndex] = useState(0);
  const [showBulkImport, setShowBulkImport] = useState(false);

  // Load lớp học phần (GET /sessions/my-enrolled-course-classes hoặc dữ liệu demo)
  const fetchEnrolledSubjects = useCallback(async () => {
    setLoadingSubjects(true);
    try {
      const data = await proposalGateway.getEnrolledCourseClasses();
      setCourseClasses(data);
      const proposable = data.filter((c) => c.can_propose);
      const firstProposable = proposable[0];
      setSelectedCourseClassId((current) =>
        proposable.some((c) => c.course_class_id === current)
          ? current
          : (firstProposable?.course_class_id || 0),
      );
    } catch (err: unknown) {
      setCourseClasses([]);
      setSelectedCourseClassId(0);
      showToast(errorMessage(err, 'Không tải được danh sách môn học đang tham gia'), 'error');
    } finally {
      setLoadingSubjects(false);
    }
  }, [showToast]);

  const selectedSubjectId = selectedCourseClass?.subject_id;
  useEffect(() => {
    if (!selectedSubjectId) {
      setTopics([]);
      return;
    }
    let cancelled = false;
    proposalGateway
      .getSubjectTopics(selectedSubjectId)
      .then((list) => {
        if (!cancelled) setTopics(list.filter((t) => t.active !== false));
      })
      .catch(() => {
        if (!cancelled) setTopics([]);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSubjectId]);

  // Load My Submissions (mọi trang, kèm trạng thái — xem proposalGateway)
  const fetchMySubmissions = useCallback(async () => {
    setLoadingSubmissions(true);
    setSubmissionsError(null);
    try {
      const list = await proposalGateway.getMySubmissions({
        subject_id: filterSubjectId,
        status: filterStatus,
      });
      setSubmissions(list);
    } catch (err: unknown) {
      setSubmissions([]);
      setSubmissionsError(errorMessage(err, 'Không tải được danh sách phiên đề xuất'));
    } finally {
      setLoadingSubmissions(false);
    }
  }, [filterSubjectId, filterStatus]);

  useEffect(() => {
    const timer = setTimeout(() => void fetchEnrolledSubjects(), 0);
    return () => clearTimeout(timer);
  }, [fetchEnrolledSubjects]);

  useEffect(() => {
    if (activeTab !== 'my-submissions') return;
    const timer = setTimeout(() => void fetchMySubmissions(), 0);
    return () => clearTimeout(timer);
  }, [activeTab, fetchMySubmissions]);

  // Reset page when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filterSubjectId, filterStatus]);

  // Pagination calculations for My Submissions
  const totalPages = Math.max(1, Math.ceil(submissions.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedSubmissions = submissions.slice(
    (safeCurrentPage - 1) * pageSize,
    safeCurrentPage * pageSize
  );

  // Question editing handlers
  const currentQ = questions[activeQIndex] || questions[0];

  const handleUpdateCurrentQ = (updates: Partial<LocalQuestion>) => {
    setQuestions((prev) =>
      prev.map((q, idx) => (idx === activeQIndex ? { ...q, ...updates } : q))
    );
  };

  const handleUpdateOption = (optKey: string, text: string) => {
    if (!currentQ) return;
    const newOptions = currentQ.options.map((opt) =>
      opt.key === optKey ? { ...opt, text } : opt
    );
    handleUpdateCurrentQ({ options: newOptions });
  };

  const handleSetCorrectOption = (optKey: string) => {
    if (!currentQ) return;
    const newOptions = currentQ.options.map((opt) => ({
      ...opt,
      is_correct: opt.key === optKey,
    }));
    handleUpdateCurrentQ({ options: newOptions });
  };

  const handleAddQuestion = () => {
    const newQ: LocalQuestion = {
      content: '',
      difficulty: 'UNCLASSIFIED',
      media_urls: [],
      options: [
        { key: 'A', text: '', is_correct: true },
        { key: 'B', text: '', is_correct: false },
        { key: 'C', text: '', is_correct: false },
        { key: 'D', text: '', is_correct: false },
      ],
      explanation: '',
      llm_generated: false,
      confidence: 3.5,
    };
    setQuestions([...questions, newQ]);
    setActiveQIndex(questions.length);
  };

  const handleBulkImport = (
    parsed: ParsedQuestion[],
    { replace, llmGenerated }: BulkImportOptions,
  ) => {
    const imported: LocalQuestion[] = parsed.map((q) => ({
      content: q.content,
      difficulty: 'UNCLASSIFIED',
      media_urls: [],
      options: q.options.map((o) => ({ ...o })),
      explanation: q.explanation,
      llm_generated: llmGenerated,
      confidence: 3.5,
    }));
    // Một câu trống duy nhất (form mới mở) thì coi như chưa có gì, thay luôn.
    const onlyBlank =
      questions.length === 1 &&
      !questions[0].content.trim() &&
      questions[0].options.every((o) => !o.text.trim());
    if (replace || onlyBlank) {
      setQuestions(imported);
      setActiveQIndex(0);
    } else {
      setActiveQIndex(questions.length);
      setQuestions([...questions, ...imported]);
    }
    setShowBulkImport(false);
    showToast(`Đã thêm ${imported.length} câu hỏi. Kiểm tra lại từng câu trước khi gửi.`, 'success');
  };

  const handleDeleteQuestion = (idx: number) => {
    if (questions.length <= 1) {
      showToast('Phiên đề xuất cần tối thiểu 1 câu hỏi', 'warning');
      return;
    }
    setQuestions(questions.filter((_, i) => i !== idx));
    setActiveQIndex(Math.max(0, activeQIndex - 1));
  };

  // Submit new proposal
  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Vui lòng nhập tiêu đề cho phiên đề xuất', 'warning');
      return;
    }
    if (!selectedCourseClassId) {
      showToast('Vui lòng chọn lớp học phần đang tham gia', 'warning');
      return;
    }
    if (isApiSession() && questions.length < 3) {
      showToast('Mỗi phiên đề xuất cần tối thiểu 3 câu hỏi trước khi gửi.', 'warning');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.content.trim()) {
        showToast(`Vui lòng nhập nội dung cho câu hỏi ${i + 1}`, 'warning');
        return;
      }
      const hasCorrect = q.options.some((opt) => opt.is_correct);
      if (!hasCorrect) {
        showToast(`Câu hỏi ${i + 1} chưa được chọn đáp án đúng`, 'warning');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload: ProposeSessionRequest = {
        title: title.trim(),
        content: content.trim(),
        source_url: sourceUrl.trim() || undefined,
        course_class_id: selectedCourseClassId,
        questions: questions.map((q) => ({
          content: q.content,
          topic_id: q.topic_id,
          difficulty: q.difficulty,
          media_urls: q.media_urls,
          options: q.options.map((opt) => ({
            key: opt.key,
            text: opt.text,
            is_correct: opt.is_correct,
            media_url: opt.media_url,
          })),
          explanation: q.explanation,
          llm_generated: q.llm_generated,
          confidence: q.confidence,
        })),
      };

      // Lỗi (sai dữ liệu, chưa vào lớp, hết phiên…) rơi xuống catch bên dưới.
      await proposalGateway.proposeSession(payload);

      showToast(`Đã đăng bộ câu hỏi "${title}". Giảng viên sẽ xem xét và chọn câu vào ngân hàng đề.`, 'success');

      // Reset form
      setTitle('');
      setContent('');
      setSourceUrl('');
      setQuestions([
        {
          content: '',
          difficulty: 'UNCLASSIFIED',
          media_urls: [],
          options: [
            { key: 'A', text: '', is_correct: true },
            { key: 'B', text: '', is_correct: false },
            { key: 'C', text: '', is_correct: false },
            { key: 'D', text: '', is_correct: false },
          ],
          explanation: '',
          llm_generated: false,
          confidence: 3.5,
        },
      ]);
      setActiveQIndex(0);

      // Switch to my-submissions tab to review
      void fetchMySubmissions();
      setActiveTab('my-submissions');
    } catch (err: unknown) {
      showToast(errorMessage(err, 'Lỗi gửi đề xuất câu hỏi'), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete proposal
  const handleDeleteSubmission = async (sessionId: number, sessionTitle?: string) => {
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn hủy và xóa phiên đề xuất "${sessionTitle || sessionId}"? Hành động này không thể hoàn tác.`
      )
    ) {
      return;
    }

    try {
      await proposalGateway.deleteMySubmission(sessionId);
      showToast('Đã xóa phiên đề xuất thành công', 'success');
      setSubmissions((prev) => prev.filter((s) => s.session_id !== sessionId));
    } catch (err: unknown) {
      showToast(errorMessage(err, 'Không thể xóa phiên đề xuất'), 'error');
    }
  };

  return (
    <div className="w-full min-h-[calc(100vh-3.5rem)] flex flex-col md:flex-row items-start bg-fb-canvas">
      {/* ================= CỘT TRÁI (LEFT SIDEBAR): CỐ ĐỊNH KHI CUỘN TRANG ================= */}
      <aside className="scrollbar-hover w-full md:w-80 lg:w-[320px] xl:w-[360px] shrink-0 bg-fb-card shadow-fb-card md:sticky md:top-14 md:h-[calc(100vh-3.5rem)] overflow-y-auto p-2 flex flex-col select-none z-20">
        <div className="space-y-4">
          <div className="mx-2 pt-2 pb-3 border-b border-fb-divider">
            <h1 className="text-2xl font-bold text-fb-text">
              Đề xuất câu hỏi
            </h1>
            <p className="text-sm text-fb-text-2 mt-1 leading-relaxed">
              Biên soạn & đóng góp câu hỏi vào ngân hàng đề toàn trường
            </p>
          </div>

          {/* 2 Tabs Dọc Bên Trái */}
          <div className="space-y-2">
            {/* Tab 1: Soạn phiên đề xuất mới */}
            <button
              onClick={() => setActiveTab('create')}
              className={`w-full flex items-center justify-between p-3.5 rounded-lg transition cursor-pointer text-left ${activeTab === 'create'
                  ? 'bg-fb-blue-soft border border-fb-blue/30 text-fb-blue font-semibold shadow-xs'
                  : 'hover:bg-fb-hover text-fb-text font-semibold'
                }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${activeTab === 'create'
                      ? 'bg-fb-blue text-white shadow-xs'
                      : 'bg-fb-input text-fb-text-2'
                    }`}
                >
                  <FilePlus className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="text-body block truncate">Soạn phiên mới</span>
                  <span className="text-sm text-fb-text-2 font-normal block truncate">
                    Tạo & đăng bộ câu hỏi
                  </span>
                </div>
              </div>
              <ChevronRight
                className={`w-4 h-4 shrink-0 transition-transform ${activeTab === 'create' ? 'text-fb-blue translate-x-0.5' : 'text-fb-text-3 opacity-60'
                  }`}
              />
            </button>

            {/* Tab 2: Phiên đề xuất của tôi */}
            <button
              onClick={() => setActiveTab('my-submissions')}
              className={`w-full flex items-center justify-between p-3.5 rounded-lg transition cursor-pointer text-left ${activeTab === 'my-submissions'
                  ? 'bg-fb-blue-soft border border-fb-blue/30 text-fb-blue font-semibold shadow-xs'
                  : 'hover:bg-fb-hover text-fb-text font-semibold'
                }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${activeTab === 'my-submissions'
                      ? 'bg-fb-blue text-white shadow-xs'
                      : 'bg-fb-input text-fb-text-2'
                    }`}
                >
                  <ListOrdered className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="text-body block truncate">Phiên của tôi</span>
                  <span className="text-sm text-fb-text-2 font-normal block truncate">
                    Theo dõi, sửa & xóa
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {submissions.length > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${activeTab === 'my-submissions'
                        ? 'bg-fb-blue text-white'
                        : 'bg-fb-btn text-fb-text'
                      }`}
                  >
                    {submissions.length}
                  </span>
                )}
                <ChevronRight
                  className={`w-4 h-4 transition-transform ${activeTab === 'my-submissions' ? 'text-fb-blue translate-x-0.5' : 'text-fb-text-3 opacity-60'
                    }`}
                />
              </div>
            </button>
          </div>
        </div>
      </aside>

      {/* ================= CỘT PHẢI (MAIN CONTENT): NỘI DUNG THEO TAB ================= */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-4 space-y-6 md:min-h-[calc(100vh-3.5rem)] flex flex-col">
        {/* ================= NỘI DUNG TAB 1: SOẠN PHIÊN ĐỀ XUẤT MỚI ================= */}
        {activeTab === 'create' && !loadingSubjects && proposableClasses.length === 0 && (
          <div className="bg-fb-card rounded-lg shadow-fb-card p-10 text-center space-y-3 max-w-xl mx-auto my-8">
            <div className="w-14 h-14 rounded-full bg-fb-warning-soft text-fb-warning flex items-center justify-center mx-auto">
              <GraduationCap className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-fb-text">
              Chưa có lớp học phần nào đang mở đề xuất
            </h3>
            <p className="text-sm text-fb-text-2 leading-relaxed">
              Bạn chỉ có thể đề xuất câu hỏi cho các lớp học phần trong học kỳ hiện tại mà bạn đã được thêm vào. Hãy liên hệ giảng viên để được thêm vào lớp học phần.
            </p>
            <button
              type="button"
              onClick={() => void fetchEnrolledSubjects()}
              className="px-4 py-2 rounded-lg bg-fb-blue hover:bg-fb-blue-hover text-white text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Kiểm tra lại danh sách lớp</span>
            </button>
          </div>
        )}

        {activeTab === 'create' && (loadingSubjects || proposableClasses.length > 0) && (
          <form onSubmit={handleSubmitProposal} className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Form soạn thảo (7 cols) */}
              <div className="lg:col-span-7 bg-fb-card rounded-lg shadow-fb-card p-4 sm:p-5 space-y-4">
                <div className="border-b border-fb-divider pb-2.5">
                  <h3 className="text-xl font-bold text-fb-text">
                    Thông tin phiên nộp
                  </h3>
                  <p className="text-sm text-fb-text-2">
                    Các trường đánh dấu (*) là bắt buộc
                  </p>
                </div>

                {/* Tiêu đề & Môn học */}
                <div className="space-y-3.5">
                  <div>
                    <label className="block text-body font-semibold text-fb-text mb-1">
                      Tiêu đề phiên đề xuất *
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ví dụ: Bộ câu hỏi ôn tập Chương 3 - Giao thức Tầng Mạng & Định tuyến OSPF"
                      required
                      className="w-full px-3 py-2 text-body rounded-lg border border-fb-divider bg-fb-inset/50 text-fb-text focus:outline-hidden focus:ring-2 focus:ring-fb-blue transition"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-body font-semibold text-fb-text mb-1">
                        Lớp học phần *
                      </label>
                      <select
                        value={selectedCourseClassId}
                        onChange={(e) => {
                          setSelectedCourseClassId(Number(e.target.value));
                          setQuestions((prev) =>
                            prev.map((q) => ({ ...q, topic_id: undefined })),
                          );
                        }}
                        className="w-full px-3 py-2 text-body rounded-lg border border-fb-divider bg-fb-inset/50 text-fb-text focus:outline-hidden focus:ring-2 focus:ring-fb-blue transition font-medium"
                      >
                        {proposableClasses.length === 0 && (
                          <option value={0}>
                            {loadingSubjects
                              ? 'Đang tải lớp học phần...'
                              : 'Không có lớp nào đang mở đề xuất'}
                          </option>
                        )}
                        {proposableClasses.map((c) => (
                          <option key={c.course_class_id} value={c.course_class_id}>
                            {c.subject_name} ({c.subject_code}) · Lớp {c.class_code}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-body font-semibold text-fb-text mb-1">
                        URL tài liệu tham khảo (source_url)
                      </label>
                      <input
                        type="url"
                        value={sourceUrl}
                        onChange={(e) => setSourceUrl(e.target.value)}
                        placeholder="https://tailieu.hust.edu.vn/..."
                        className="w-full px-3 py-2 text-body rounded-lg border border-fb-divider bg-fb-inset/50 text-fb-text focus:outline-hidden focus:ring-2 focus:ring-fb-blue transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-body font-semibold text-fb-text mb-1">
                      Mô tả tổng quan / Ghi chú cho Giảng viên
                    </label>
                    <textarea
                      rows={2}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Tóm tắt nội dung bộ câu hỏi hoặc mục đích ôn tập..."
                      className="w-full px-3 py-2 text-body rounded-lg border border-fb-divider bg-fb-inset/50 text-fb-text focus:outline-hidden focus:ring-2 focus:ring-fb-blue transition"
                    />
                  </div>
                </div>

                {/* Danh sách câu hỏi */}
                <div className="pt-3 border-t border-fb-divider space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-card-title font-semibold text-fb-text">
                        Danh sách câu hỏi
                      </span>
                      <span className="text-sm text-fb-text-2">
                        ({questions.length} câu{isApiSession() && questions.length < 3 ? ' · tối thiểu 3 câu' : ''})
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowBulkImport(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-fb-blue text-white text-sm font-semibold hover:bg-fb-blue-hover transition cursor-pointer"
                      >
                        <ListPlus className="w-4 h-4" />
                        <span>Nhập nhanh</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleAddQuestion}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-fb-blue-soft text-fb-blue border border-fb-blue/30 text-sm font-semibold hover:bg-fb-blue/20 transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Thêm câu mới</span>
                      </button>
                    </div>
                  </div>

                  {/* Tabs các câu hỏi */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
                    {questions.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveQIndex(idx)}
                        className={`px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap transition cursor-pointer ${idx === activeQIndex
                            ? 'bg-fb-blue text-white shadow-xs'
                            : 'bg-fb-input text-fb-text hover:bg-fb-btn-hover'
                          }`}
                      >
                        Câu {idx + 1}
                      </button>
                    ))}
                  </div>

                  {/* Question Editor */}
                  {currentQ && (
                    <div className="p-4 rounded-lg border border-fb-divider bg-fb-inset/70 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-body font-semibold text-fb-blue">
                          Nội dung Câu {activeQIndex + 1}
                        </span>
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteQuestion(activeQIndex)}
                            className="text-sm text-fb-danger hover:text-fb-danger flex items-center gap-1 cursor-pointer font-medium"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Xóa câu này</span>
                          </button>
                        )}
                      </div>

                      <div>
                        <label className="block text-body font-semibold text-fb-text mb-1">
                          Nội dung câu hỏi *
                        </label>
                        <textarea
                          rows={3}
                          value={currentQ.content}
                          onChange={(e) => handleUpdateCurrentQ({ content: e.target.value })}
                          placeholder="Nhập đề bài câu hỏi trắc nghiệm..."
                          required
                          className="w-full p-2.5 text-body rounded-lg border border-fb-divider bg-fb-card text-fb-text focus:outline-hidden focus:ring-2 focus:ring-fb-blue"
                        />
                      </div>

                      {/* 4 Options */}
                      <div className="space-y-2">
                        <label className="block text-body font-semibold text-fb-text">
                          Các phương án trả lời
                          <span className="block mt-0.5 text-sm font-normal text-fb-text-2">
                            Bấm chữ A/B/C/D để đánh dấu đáp án đúng, tự động xuống dòng khi nhập dài.
                          </span>
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {currentQ.options.map((opt) => (
                            <div
                              key={opt.key}
                              className={`p-2.5 rounded-lg border flex items-start gap-2.5 transition ${opt.is_correct
                                  ? 'border-fb-success bg-fb-success-soft/70'
                                  : 'border-fb-divider bg-fb-card'
                                }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleSetCorrectOption(opt.key)}
                                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 cursor-pointer transition mt-0.5 ${opt.is_correct
                                    ? 'bg-fb-success text-white shadow-xs scale-105'
                                    : 'bg-fb-btn text-fb-text hover:bg-fb-btn-hover'
                                  }`}
                                title={opt.is_correct ? 'Đáp án đúng' : 'Bấm để đặt làm đáp án đúng'}
                              >
                                {opt.key}
                              </button>
                              <textarea
                                rows={2}
                                value={opt.text}
                                onChange={(e) => handleUpdateOption(opt.key, e.target.value)}
                                placeholder={`Phương án ${opt.key}...`}
                                className="flex-1 bg-transparent text-body text-fb-text focus:outline-hidden resize-y min-h-[44px] break-words leading-relaxed"
                              />
                              {opt.is_correct && (
                                <CheckCircle2 className="w-4 h-4 text-fb-success shrink-0 mt-1" />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Explanation */}
                      <div>
                        <label className="block text-body font-semibold text-fb-text mb-1">
                          Lời giải thích chi tiết cho đáp án đúng
                        </label>
                        <textarea
                          rows={2}
                          value={currentQ.explanation}
                          onChange={(e) =>
                            handleUpdateCurrentQ({ explanation: e.target.value })
                          }
                          placeholder="Giải thích nguyên lý hoặc tài liệu tham khảo..."
                          className="w-full p-2.5 text-body rounded-lg border border-fb-divider bg-fb-card text-fb-text focus:outline-hidden"
                        />
                      </div>

                      {/* Difficulty & Topic classification */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-body font-semibold text-fb-text mb-1">
                            Độ khó đề xuất
                          </label>
                          <select
                            value={currentQ.difficulty}
                            onChange={(e) =>
                              handleUpdateCurrentQ({
                                difficulty: e.target.value as QuestionDifficultyValue,
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-fb-divider bg-fb-card text-sm font-medium text-fb-text focus:outline-hidden"
                          >
                            {QUESTION_DIFFICULTY_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-body font-semibold text-fb-text mb-1">
                            Chủ đề (tùy chọn)
                          </label>
                          <select
                            value={currentQ.topic_id ?? ''}
                            onChange={(e) =>
                              handleUpdateCurrentQ({
                                topic_id: e.target.value ? Number(e.target.value) : undefined,
                              })
                            }
                            disabled={topics.length === 0}
                            className="w-full px-3 py-2 rounded-lg border border-fb-divider bg-fb-card text-sm font-medium text-fb-text focus:outline-hidden disabled:opacity-60"
                          >
                            <option value="">
                              {topics.length === 0
                                ? 'Môn học chưa có chủ đề'
                                : 'Chưa gắn chủ đề'}
                            </option>
                            {topics.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Additional settings */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm border-t border-fb-divider">
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={currentQ.llm_generated}
                            onChange={(e) =>
                              handleUpdateCurrentQ({ llm_generated: e.target.checked })
                            }
                            className="w-4 h-4 text-fb-blue rounded"
                          />
                          <span className="text-fb-text font-medium">
                            Đánh dấu do AI/LLM hỗ trợ sinh
                          </span>
                        </label>

                        <div className="flex items-center gap-2">
                          <span className="text-fb-text-2 font-medium">Độ tự tin [0 - 4]:</span>
                          <select
                            value={currentQ.confidence}
                            onChange={(e) =>
                              handleUpdateCurrentQ({ confidence: Number(e.target.value) })
                            }
                            className="px-2 py-1 rounded-lg border border-fb-divider bg-fb-card text-sm font-semibold text-fb-text"
                          >
                            <option value={4}>4.0 - Tự tin / Câu hỏi hay</option>
                            <option value={3.5}>3.5 - Cơ bản / Tốt</option>
                            <option value={2}>2.0 - Chưa nắm vững</option>
                            <option value={1}>1.0 - Cần kiểm tra kỹ</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Submit button bar */}
                <div className="pt-2 border-t border-fb-divider flex justify-end">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-lg bg-fb-blue hover:bg-fb-blue-hover text-white font-semibold text-body shadow-md transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-fb-card border-t-transparent rounded-full animate-spin" />
                        <span>Đang nộp phiên đề xuất...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Gửi phiên đề xuất tới Giảng viên</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Live Preview (5 cols) */}
              <div className="lg:col-span-5 space-y-4 sticky top-18">
                <div className="bg-fb-card rounded-lg shadow-fb-card p-4 sm:p-5">
                  <div className="flex items-center justify-between pb-3 border-b border-fb-divider mb-3.5">
                    <div className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-fb-blue" />
                      <h4 className="text-card-title font-semibold text-fb-text">
                        Xem trước trực tiếp (Live Preview)
                      </h4>
                    </div>
                    <span className="text-sm font-semibold text-fb-text-3">
                      Câu {activeQIndex + 1} / {questions.length}
                    </span>
                  </div>

                  {/* Preview Box */}
                  <div className="space-y-3.5">
                    <div className="p-3.5 rounded-lg bg-fb-blue-soft/50 border border-fb-blue/30">
                      <span className="text-sm font-semibold text-fb-blue block mb-1 [overflow-wrap:anywhere]">
                        {selectedCourseClass?.subject_name || 'Môn học chưa chọn'}{' '}
                        - {title || 'Chưa nhập tiêu đề'}
                      </span>
                      <p className="font-semibold text-body text-fb-text leading-relaxed [overflow-wrap:anywhere]">
                        {currentQ?.content || 'Nội dung câu hỏi sẽ hiển thị ở đây...'}
                      </p>
                    </div>

                    {/* Options preview */}
                    <div className="space-y-2">
                      {currentQ?.options.map((opt) => (
                        <div
                          key={opt.key}
                          className={`p-2.5 rounded-lg border text-body flex items-start gap-2.5 transition ${opt.is_correct
                              ? 'border-fb-success bg-fb-success-soft/70 text-fb-success font-semibold'
                              : 'border-fb-divider bg-fb-inset/40 text-fb-text'
                            }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5 ${opt.is_correct
                                ? 'bg-fb-success text-white'
                                : 'bg-fb-btn text-fb-text'
                              }`}
                          >
                            {opt.key}
                          </span>
                          <span className="flex-1 min-w-0 [overflow-wrap:anywhere] whitespace-pre-wrap leading-relaxed">
                            {opt.text || `Nội dung phương án ${opt.key}`}
                          </span>
                          {opt.is_correct && (
                            <span className="text-xs font-semibold text-fb-success bg-fb-success-soft px-2 py-0.5 rounded-full shrink-0">
                              Đáp án đúng
                            </span>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Explanation preview */}
                    {currentQ?.explanation && (
                      <div className="p-3 rounded-lg bg-fb-warning-soft/60 border border-fb-warning/30 text-sm text-fb-warning space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold">
                          <Sparkles className="w-3.5 h-3.5 text-fb-warning" />
                          <span>Giải thích chi tiết:</span>
                        </div>
                        <p className="text-fb-text [overflow-wrap:anywhere]">
                          {currentQ.explanation}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* ================= NỘI DUNG TAB 2: DANH SÁCH PHIÊN CỦA TÔI ================= */}
        {activeTab === 'my-submissions' && (
          <div className="flex flex-1 flex-col gap-4">
            {/* Filter Bar */}
            <div className="bg-fb-card rounded-lg shadow-fb-card p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-fb-text-2">
                  <Filter className="w-4 h-4" />
                  <span>Lọc:</span>
                </div>

                {/* Subject filter */}
                <select
                  value={filterSubjectId ?? ''}
                  onChange={(e) =>
                    setFilterSubjectId(e.target.value ? Number(e.target.value) : undefined)
                  }
                  className="px-3 py-1.5 rounded-lg border border-fb-divider bg-fb-input text-sm font-medium text-fb-text focus:outline-hidden"
                >
                  <option value="">Tất cả môn học</option>
                  {enrolledSubjects.map((sub) => (
                    <option key={sub.subject_id} value={sub.subject_id}>
                      {sub.name} ({sub.code})
                    </option>
                  ))}
                </select>

                {/* Status filter */}
                <select
                  value={filterStatus ?? ''}
                  onChange={(e) =>
                    setFilterStatus(
                      e.target.value
                        ? (e.target.value as 'PENDING' | 'REVIEWING' | 'RESOLVED')
                        : undefined
                    )
                  }
                  className="px-3 py-1.5 rounded-lg border border-fb-divider bg-fb-input text-sm font-medium text-fb-text focus:outline-hidden"
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="PENDING">Chờ xem xét</option>
                  <option value="REVIEWING">Giảng viên đang xem xét</option>
                  <option value="RESOLVED">Đã xem xét xong</option>
                </select>
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  onClick={() => fetchMySubmissions()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-fb-divider text-sm font-semibold text-fb-text hover:bg-fb-hover transition cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingSubmissions ? 'animate-spin' : ''}`} />
                  <span>Làm mới</span>
                </button>
                <span className="text-sm text-fb-text-2 font-medium ml-1">
                  Tổng <span className="font-semibold text-fb-blue">{submissions.length}</span> phiên
                </span>
              </div>
            </div>

            {/* Dòng hướng dẫn sinh viên: Chỉ sửa & xóa khi Chờ xem xét */}
            <div className="flex items-start gap-2.5 p-3.5 sm:px-4 sm:py-3 rounded-lg bg-fb-warning-soft border border-fb-warning/30 text-sm text-fb-text">
              <Info className="w-4 h-4 text-fb-warning shrink-0 mt-px" />
              <p className="leading-relaxed">
                <span className="font-semibold">Lưu ý sinh viên:</span> Bạn chỉ có thể{' '}
                <span className="font-semibold">Chỉnh sửa</span> và{' '}
                <span className="font-semibold">Xóa</span> phiên đề xuất khi đang ở trạng thái{' '}
                <span className="font-semibold text-fb-warning">Chờ xem xét</span>
                . Khi giảng viên đã bắt đầu hoặc đã xem xét xong, các nút thao tác này sẽ tự động được làm mờ và khóa lại.
              </p>
            </div>

            {/* Submissions Cards List */}
            {loadingSubmissions ? (
              <CardListSkeleton count={3} label="Đang tải danh sách phiên đề xuất…" />
            ) : submissionsError ? (
              <div className="bg-fb-card rounded-lg border border-fb-divider p-8 text-center space-y-3">
                <p className="text-body text-fb-danger">{submissionsError}</p>
                <button
                  onClick={() => void fetchMySubmissions()}
                  className="px-4 py-2 bg-fb-blue text-white rounded-lg text-sm font-semibold hover:bg-fb-blue-hover transition cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            ) : submissions.length === 0 ? (
              <div className="bg-fb-card rounded-lg border border-fb-divider p-12 text-center space-y-3">
                <div className="w-14 h-14 rounded-full bg-fb-blue-soft text-fb-blue flex items-center justify-center mx-auto">
                  <FilePlus className="w-7 h-7" />
                </div>
                <div className="max-w-md mx-auto space-y-1">
                  <h4 className="text-card-title font-semibold text-fb-text">
                    Chưa có phiên đề xuất nào
                  </h4>
                  <p className="text-sm text-fb-text-2">
                    Bạn chưa nộp phiên đề xuất nào phù hợp với bộ lọc hiện tại. Hãy tạo
                    phiên mới để đóng góp vào ngân hàng đề!
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('create')}
                  className="px-4 py-2 bg-fb-blue text-white rounded-lg text-sm font-semibold hover:bg-fb-blue-hover transition cursor-pointer"
                >
                  + Soạn phiên đề xuất ngay
                </button>
              </div>
            ) : (
              <div className="flex flex-1 flex-col">
                <div className="space-y-3">
                  {paginatedSubmissions.map((sub) => {
                    const status = sub.status || 'PENDING';
                    const isPending = status === 'PENDING';

                    return (
                      <div
                        key={sub.session_id}
                        className="bg-fb-card rounded-lg p-4 sm:p-5 shadow-fb-card hover:border-fb-blue transition space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1 max-w-2xl">
                            <div className="flex items-center gap-2 flex-wrap">
                              {status === 'RESOLVED' ? (
                                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-fb-success-soft text-fb-success border border-fb-success/30 flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Đã xem xét xong</span>
                                </span>
                              ) : status === 'REVIEWING' ? (
                                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-fb-blue-soft text-fb-blue border border-fb-blue/30 flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  <span>Giảng viên đang xem xét</span>
                                </span>
                              ) : (
                                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-fb-warning-soft text-fb-warning border border-fb-warning/30 flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  <span>Chờ xem xét</span>
                                </span>
                              )}
                            </div>

                            <h4
                              className="text-card-title font-semibold text-fb-text hover:text-fb-blue cursor-pointer [overflow-wrap:anywhere]"
                              onClick={() => setSelectedDetailId(sub.session_id || null)}
                            >
                              {sub.title}
                            </h4>

                            {sub.content && (
                              <p className="text-sm text-fb-text-2 line-clamp-2 [overflow-wrap:anywhere]">
                                {sub.content}
                              </p>
                            )}
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => setSelectedDetailId(sub.session_id || null)}
                              className="px-3 py-1.5 rounded-lg border border-fb-divider text-sm font-semibold text-fb-text hover:bg-fb-hover transition cursor-pointer flex items-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Chi tiết</span>
                            </button>

                            <button
                              disabled={!isPending}
                              onClick={() => isPending && setSelectedEditId(sub.session_id || null)}
                              className={`px-3 py-1.5 rounded-lg border text-sm font-semibold transition flex items-center gap-1.5 ${
                                isPending
                                  ? 'border-fb-blue/30 bg-fb-blue-soft text-fb-blue hover:bg-fb-blue/20 cursor-pointer shadow-2xs'
                                  : 'opacity-40 cursor-not-allowed border-fb-divider bg-fb-input text-fb-text-3'
                              }`}
                              title={
                                isPending
                                  ? 'Chỉnh sửa phiên đề xuất'
                                  : 'Chỉ có thể chỉnh sửa khi bộ câu hỏi đang chờ xem xét'
                              }
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Sửa</span>
                            </button>

                            <button
                              disabled={!isPending}
                              onClick={() =>
                                isPending && handleDeleteSubmission(sub.session_id!, sub.title)
                              }
                              className={`p-1.5 rounded-lg border transition ${
                                isPending
                                  ? 'border-fb-danger/30 text-fb-danger hover:bg-fb-danger-soft cursor-pointer shadow-2xs'
                                  : 'opacity-40 cursor-not-allowed border-fb-divider bg-fb-input text-fb-text-3'
                              }`}
                              title={
                                isPending
                                  ? 'Hủy & xóa phiên đề xuất'
                                  : 'Chỉ có thể xóa khi bộ câu hỏi đang chờ xem xét'
                              }
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                      {/* Metadata footer */}
                      <div className="pt-2 border-t border-fb-divider flex flex-wrap items-center justify-between gap-3 text-sm text-fb-text-2">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="font-semibold text-fb-text">
                            Môn: {sub.subject_name || sub.subject_code} ({sub.subject_code})
                          </span>
                          <span>•</span>
                          <span>{sub.question_counts || 0} câu trắc nghiệm</span>
                          {sub.created_at && (
                            <>
                              <span>•</span>
                              <div className="flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5" />
                                <span>{new Date(sub.created_at).toLocaleDateString('vi-VN')}</span>
                              </div>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1">
                            <Heart className="w-3.5 h-3.5 text-fb-danger" />
                            <span>{sub.react_count || 0}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <MessageSquare className="w-3.5 h-3.5 text-fb-blue" />
                            <span>{sub.comment_count || 0}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                </div>

                {/* Phân trang (Pagination) */}
                {submissions.length > 0 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 pb-1 px-1 text-sm text-fb-text-2 border-t border-fb-divider/60 mt-auto">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span>
                        Hiển thị{' '}
                        <span className="font-semibold text-fb-text">
                          {(safeCurrentPage - 1) * pageSize + 1}
                        </span>
                        -
                        <span className="font-semibold text-fb-text">
                          {Math.min(safeCurrentPage * pageSize, submissions.length)}
                        </span>{' '}
                        trong tổng số{' '}
                        <span className="font-semibold text-fb-blue">{submissions.length}</span> phiên
                      </span>

                      <div className="flex items-center gap-1.5">
                        <span className="text-fb-text-3">•</span>
                        <span>Mỗi trang:</span>
                        <select
                          value={pageSize}
                          onChange={(e) => {
                            setPageSize(Number(e.target.value));
                            setCurrentPage(1);
                          }}
                          className="px-2 py-1 rounded-lg border border-fb-divider bg-fb-card text-sm font-semibold text-fb-text focus:outline-hidden cursor-pointer"
                        >
                          <option value={3}>3 phiên</option>
                          <option value={5}>5 phiên</option>
                          <option value={10}>10 phiên</option>
                          <option value={20}>20 phiên</option>
                        </select>
                      </div>
                    </div>

                    {totalPages > 1 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          disabled={safeCurrentPage === 1}
                          className="px-2.5 py-1.5 rounded-lg border border-fb-divider bg-fb-card text-fb-text font-semibold hover:bg-fb-hover disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer flex items-center gap-1"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Trước</span>
                        </button>

                        <div className="flex items-center gap-1">
                          {Array.from({ length: totalPages }, (_, i) => i + 1)
                            .filter((page) => {
                              return (
                                page === 1 ||
                                page === totalPages ||
                                Math.abs(page - safeCurrentPage) <= 1
                              );
                            })
                            .map((page, idx, arr) => {
                              const prev = arr[idx - 1];
                              const hasGap = prev && page - prev > 1;

                              return (
                                <React.Fragment key={page}>
                                  {hasGap && (
                                    <span className="px-1 text-fb-text-3 font-semibold">...</span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setCurrentPage(page)}
                                    className={`w-8 h-8 rounded-lg text-sm font-semibold transition cursor-pointer ${
                                      page === safeCurrentPage
                                        ? 'bg-fb-blue text-white shadow-xs'
                                        : 'border border-fb-divider bg-fb-card text-fb-text hover:bg-fb-hover'
                                    }`}
                                  >
                                    {page}
                                  </button>
                                </React.Fragment>
                              );
                            })}
                        </div>

                        <button
                          type="button"
                          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                          disabled={safeCurrentPage === totalPages}
                          className="px-2.5 py-1.5 rounded-lg border border-fb-divider bg-fb-card text-fb-text font-semibold hover:bg-fb-hover disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer flex items-center gap-1"
                        >
                          <span className="hidden sm:inline">Sau</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modal Xem chi tiết phiên đề xuất */}
      <SubmissionDetailModal
        sessionId={selectedDetailId}
        onClose={() => setSelectedDetailId(null)}
      />

      {/* Modal Chỉnh sửa phiên đề xuất */}
      <EditSubmissionModal
        sessionId={selectedEditId}
        courseClasses={proposableClasses}
        onClose={() => setSelectedEditId(null)}
        onSuccess={() => fetchMySubmissions()}
        showToast={showToast}
      />

      {/* Modal Nhập nhanh nhiều câu hỏi */}
      {showBulkImport && (
        <BulkImportModal
          onClose={() => setShowBulkImport(false)}
          onImport={handleBulkImport}
        />
      )}
    </div>
  );
};
