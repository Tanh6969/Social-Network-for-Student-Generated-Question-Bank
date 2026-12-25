import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ChevronDown, Flag, Info, Search } from 'lucide-react';
import { errorMessage, examsApi, isApiSession } from '../../../../api';
import type {
  ErrorReportCounts,
  ErrorReportDetail,
  ErrorReportGroup,
  ErrorReportStatus,
  ErrorReportTicket,
} from '../../../../api/games';
import type { CourseClassResponse } from '../../../../api/exams';
import { useApp } from '../../../demo/context/AppContext';
import { gamesGateway } from '../../../games/gamesGateway';
import {
  CardListSkeleton,
  SkeletonRows,
} from '../../../../shared/components/Skeleton';

const STATUS_TABS: {
  id: ErrorReportStatus;
  label: string;
  count: keyof ErrorReportCounts;
}[] = [
  { id: 'PENDING', label: 'Chờ xử lý', count: 'pending' },
  { id: 'CONFIRMED', label: 'Đã xác nhận lỗi', count: 'confirmed' },
  { id: 'REJECTED', label: 'Đã bác bỏ', count: 'rejected' },
];

const STATUS_CHIP: Record<ErrorReportStatus, { label: string; cls: string }> = {
  PENDING: { label: 'Chờ xử lý', cls: 'bg-fb-warning-soft text-fb-warning' },
  CONFIRMED: {
    label: 'Đã xác nhận lỗi',
    cls: 'bg-fb-danger-soft text-fb-danger',
  },
  REJECTED: { label: 'Đã bác bỏ', cls: 'bg-fb-input text-fb-text-2' },
};

const formatTime = (iso?: string) =>
  iso ? new Date(iso).toLocaleString('vi-VN') : '';

/** Giải thích ngắn gọn cơ chế Game 5 cho giảng viên. */
function MechanismCard() {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg bg-fb-card shadow-fb-card">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left cursor-pointer"
      >
        <span className="flex items-center gap-2 text-body font-semibold text-fb-text">
          <Info className="w-4 h-4 text-fb-blue" /> Cơ chế Game 5 · Thợ săn lỗi
        </span>
        <ChevronDown
          className={`w-4 h-4 text-fb-text-2 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && (
        <ol className="px-4 pb-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4 text-sm">
          {[
            [
              'Sinh viên báo lỗi',
              'Khi luyện tập, sinh viên thấy câu hỏi sai (đáp án sai, thiếu dữ kiện, nhiều đáp án đúng…) thì gửi phiếu báo lỗi kèm mô tả.',
            ],
            [
              'Phiếu vào hàng đợi',
              'Các phiếu được gom theo câu hỏi và hiện ở tab "Chờ xử lý". Bạn nhận thông báo khi có phiếu mới.',
            ],
            [
              'Bạn đối chiếu',
              'Mở câu hỏi để xem đáp án, lời giải và từng phản ánh; xử lý riêng từng phiếu.',
            ],
            [
              'Kết quả',
              'Xác nhận lỗi: câu hỏi bị thu hồi khỏi ngân hàng, tác giả bị trừ điểm, người báo được cộng điểm (tổng kết cuối kỳ). Bác bỏ: câu hỏi giữ nguyên.',
            ],
          ].map(([title, desc], i) => (
            <li key={title} className="rounded-lg bg-fb-input p-3">
              <p className="font-semibold text-fb-text">
                {i + 1}. {title}
              </p>
              <p className="mt-1 text-fb-text-2">{desc}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function TicketCard({
  ticket,
  onDecide,
}: {
  ticket: ErrorReportTicket;
  onDecide: (
    ticket: ErrorReportTicket,
    confirmed: boolean,
    notes: string,
  ) => Promise<void>;
}) {
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const status = ticket.status ?? 'PENDING';
  const decide = async (confirmed: boolean) => {
    setBusy(true);
    try {
      await onDecide(ticket, confirmed, notes);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="rounded-lg border border-fb-divider p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-fb-text-2">
        <span>
          Gửi lúc {formatTime(ticket.created_at)}
          {ticket.staff_request &&
            ' · Đề nghị từ người duyệt (xung đột đáp án)'}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_CHIP[status].cls}`}
        >
          {STATUS_CHIP[status].label}
        </span>
      </div>
      <p className="flex items-start gap-2 rounded-lg bg-fb-danger-soft p-2.5 text-sm text-fb-danger">
        <Flag className="mt-0.5 h-4 w-4 shrink-0" />
        <span className="whitespace-pre-wrap">
          {ticket.description || 'Sinh viên không ghi mô tả lỗi.'}
        </span>
      </p>

      {status === 'PENDING' ? (
        <div className="space-y-2">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Ghi chú khi xử lý (không bắt buộc)"
            className="w-full rounded-lg border border-fb-divider bg-fb-input px-3 py-2 text-sm text-fb-text"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => void decide(false)}
              disabled={busy}
              className="h-9 rounded-md bg-fb-btn px-3 text-sm font-semibold text-fb-text hover:bg-fb-btn-hover disabled:opacity-50 cursor-pointer"
            >
              Bác bỏ
            </button>
            <button
              type="button"
              onClick={() => void decide(true)}
              disabled={busy}
              className="h-9 rounded-md bg-fb-danger px-3 text-sm font-semibold text-white hover:bg-fb-danger/90 disabled:opacity-50 cursor-pointer"
            >
              Xác nhận câu hỏi có lỗi
            </button>
          </div>
        </div>
      ) : (
        (ticket.review_note || ticket.reviewed_at) && (
          <p className="text-sm text-fb-text-2">
            {ticket.reviewed_at && (
              <>Xử lý lúc {formatTime(ticket.reviewed_at)}. </>
            )}
            {ticket.review_note && (
              <>
                Ghi chú:{' '}
                <span className="text-fb-text">{ticket.review_note}</span>
              </>
            )}
          </p>
        )
      )}
    </li>
  );
}

function QuestionDetail({
  questionId,
  onChanged,
}: {
  questionId: number;
  onChanged: () => void;
}) {
  const { showToast } = useApp();
  const [detail, setDetail] = useState<ErrorReportDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setDetail(await gamesGateway.getErrorReportDetail(questionId));
    } catch (err: unknown) {
      setError(errorMessage(err, 'Không tải được câu hỏi bị báo lỗi.'));
    }
  }, [questionId]);

  useEffect(() => {
    setDetail(null);
    void load();
  }, [load]);

  const onDecide = async (
    ticket: ErrorReportTicket,
    confirmed: boolean,
    notes: string,
  ) => {
    if (!ticket.report_key) return;
    if (
      confirmed &&
      !window.confirm(
        'Xác nhận câu hỏi có lỗi? Câu hỏi sẽ bị thu hồi khỏi ngân hàng và tác giả bị trừ điểm.',
      )
    )
      return;
    try {
      const message = await gamesGateway.reviewErrorReport(
        questionId,
        ticket.report_key,
        confirmed,
        notes,
      );
      showToast(
        message ||
          (confirmed
            ? 'Đã xác nhận câu hỏi có lỗi.'
            : 'Đã bác bỏ phiếu báo lỗi.'),
        'success',
      );
      await load();
      onChanged();
    } catch (err: unknown) {
      showToast(errorMessage(err, 'Không gửi được kết quả xử lý.'), 'error');
    }
  };

  if (error)
    return (
      <p
        role="alert"
        className="rounded-lg bg-fb-card p-4 text-sm text-fb-danger shadow-fb-card"
      >
        {error}
      </p>
    );
  if (!detail)
    return (
      <div className="rounded-lg bg-fb-card p-4 shadow-fb-card">
        <SkeletonRows count={5} label="Đang tải câu hỏi…" />
      </div>
    );

  const tickets = detail.reports ?? [];
  const pending = tickets.filter((t) => (t.status ?? 'PENDING') === 'PENDING');
  const done = tickets.filter((t) => (t.status ?? 'PENDING') !== 'PENDING');

  return (
    <article className="rounded-lg bg-fb-card p-4 shadow-fb-card space-y-4">
      <div>
        <p className="text-[13px] text-fb-text-2">
          Câu hỏi #{detail.question_id}
          {detail.subject_name && ` · ${detail.subject_name}`}
          {detail.class_code && ` · ${detail.class_code}`}
        </p>
        {detail.confirmed_error && (
          <p className="mt-2 flex items-center gap-2 rounded-lg bg-fb-danger-soft px-3 py-2 text-sm font-semibold text-fb-danger">
            <AlertTriangle className="h-4 w-4" /> Câu hỏi đã bị thu hồi do xác
            nhận sai sót.
          </p>
        )}
        <p className="mt-2 whitespace-pre-wrap text-body font-medium text-fb-text">
          {detail.content}
        </p>
        {detail.image_urls?.map((url) => (
          <img
            key={url}
            src={url}
            alt=""
            className="mt-2 max-h-64 rounded-lg border border-fb-divider object-contain"
          />
        ))}
      </div>

      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {detail.options?.map((o) => (
          <li
            key={o.key}
            className={`rounded-md border px-3 py-2 text-sm ${
              o.is_correct
                ? 'border-fb-success bg-fb-success-soft font-semibold text-fb-success'
                : 'border-fb-divider text-fb-text'
            }`}
          >
            {o.key}. {o.text}
            {o.is_correct && ' · Đáp án hiện tại'}
          </li>
        ))}
      </ul>

      {detail.explanation && (
        <p className="rounded-lg bg-fb-input p-3 text-sm text-fb-text-2">
          <span className="font-semibold text-fb-text">Lời giải: </span>
          {detail.explanation}
        </p>
      )}

      <section className="space-y-2">
        <h3 className="text-body font-semibold text-fb-text">
          Phiếu báo lỗi ({tickets.length})
        </h3>
        {tickets.length === 0 && (
          <p className="text-sm text-fb-text-2">Không có phiếu nào.</p>
        )}
        <ul className="space-y-2">
          {[...pending, ...done].map((t, i) => (
            <TicketCard
              key={t.report_key ?? i}
              ticket={t}
              onDecide={onDecide}
            />
          ))}
        </ul>
      </section>
    </article>
  );
}

/**
 * Game 5 · Thợ săn lỗi — màn xét duyệt của giảng viên.
 * GET /games/error-reports (+counts), GET /games/error-reports/{questionId},
 * POST /games/error-reports/{questionId}/review.
 */
export function ErrorReviewPanel({
  initialQuestionId,
}: {
  initialQuestionId?: number | null;
}) {
  const [status, setStatus] = useState<ErrorReportStatus>('PENDING');
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [classId, setClassId] = useState<number | undefined>(undefined);
  const [classes, setClasses] = useState<CourseClassResponse[]>([]);
  const [counts, setCounts] = useState<ErrorReportCounts>({});
  const [groups, setGroups] = useState<ErrorReportGroup[] | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(
    initialQuestionId ?? null,
  );

  useEffect(() => {
    if (initialQuestionId) setSelected(initialQuestionId);
  }, [initialQuestionId]);

  useEffect(() => {
    if (!isApiSession()) return;
    examsApi
      .getMyCourseClasses()
      .then((list) =>
        setClasses(list.filter((c) => c.active_semester !== false)),
      )
      .catch(() => setClasses([]));
  }, []);

  const loadCounts = useCallback(() => {
    gamesGateway
      .getErrorReportCounts()
      .then(setCounts)
      .catch(() => setCounts({}));
  }, []);

  const loadPage = useCallback(
    async (nextPage: number) => {
      setListError(null);
      if (nextPage === 0) setGroups(null);
      try {
        const res = await gamesGateway.listErrorReports({
          status,
          class_id: classId,
          q: appliedQuery,
          page: nextPage,
        });
        setGroups((prev) =>
          nextPage === 0
            ? (res.items ?? [])
            : [...(prev ?? []), ...(res.items ?? [])],
        );
        setHasMore(Boolean(res.has_more));
        setPage(nextPage);
      } catch (err: unknown) {
        setGroups([]);
        setListError(errorMessage(err, 'Không tải được danh sách báo lỗi.'));
      }
    },
    [status, classId, appliedQuery],
  );

  useEffect(() => {
    void loadPage(0);
  }, [loadPage]);
  useEffect(loadCounts, [loadCounts]);

  const refreshAll = () => {
    loadCounts();
    void loadPage(0);
  };

  return (
    <div className="space-y-4">
      <MechanismCard />

      <div className="rounded-lg bg-fb-card shadow-fb-card">
        <div
          role="tablist"
          aria-label="Trạng thái phiếu"
          className="flex gap-1 border-b border-fb-divider px-2"
        >
          {STATUS_TABS.map((t) => {
            const active = status === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatus(t.id)}
                className={`relative px-3 py-3 text-body font-semibold transition cursor-pointer ${
                  active ? 'text-fb-blue' : 'text-fb-text-2 hover:text-fb-text'
                }`}
              >
                {t.label}
                {counts[t.count] != null && (
                  <span
                    className={`ml-1.5 rounded-full px-1.5 py-0.5 text-xs ${
                      active
                        ? 'bg-fb-blue text-white'
                        : 'bg-fb-btn text-fb-text-2'
                    }`}
                  >
                    {counts[t.count]}
                  </span>
                )}
                {active && (
                  <span className="absolute inset-x-2 -bottom-px h-[3px] rounded-full bg-fb-blue" />
                )}
              </button>
            );
          })}
        </div>
        <form
          className="flex flex-col gap-2 p-3 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedQuery(query);
          }}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fb-text-2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onBlur={() => setAppliedQuery(query)}
              maxLength={150}
              placeholder="Lọc theo nội dung câu hỏi"
              className="h-9 w-full rounded-full bg-fb-input pl-9 pr-3 text-sm text-fb-text outline-none focus:ring-2 focus:ring-fb-blue/40"
            />
          </div>
          {classes.length > 0 && (
            <select
              aria-label="Lọc theo lớp học phần"
              value={classId ?? ''}
              onChange={(e) =>
                setClassId(e.target.value ? Number(e.target.value) : undefined)
              }
              className="h-9 rounded-md border border-fb-divider bg-fb-card px-2 text-sm text-fb-text cursor-pointer"
            >
              <option value="">Tất cả lớp</option>
              {classes.map((c) => (
                <option key={c.course_class_id} value={c.course_class_id}>
                  {c.class_code} · {c.subject_name}
                </option>
              ))}
            </select>
          )}
        </form>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start">
        <div className="space-y-2">
          {listError && (
            <p
              role="alert"
              className="rounded-lg bg-fb-card p-4 text-sm text-fb-danger shadow-fb-card"
            >
              {listError}
            </p>
          )}
          {groups === null && (
            <CardListSkeleton count={3} label="Đang tải báo lỗi…" />
          )}
          {groups?.length === 0 && !listError && (
            <p className="rounded-lg bg-fb-card p-8 text-center text-sm text-fb-text-2 shadow-fb-card">
              {status === 'PENDING'
                ? 'Không có báo lỗi nào cần xử lý.'
                : 'Chưa có câu hỏi nào ở mục này.'}
            </p>
          )}
          {groups?.map((g) => {
            const active = selected === g.question_id;
            return (
              <button
                key={g.question_id}
                type="button"
                onClick={() => setSelected(g.question_id ?? null)}
                aria-current={active ? 'true' : undefined}
                className={`w-full rounded-lg p-3 text-left shadow-fb-card transition cursor-pointer ${
                  active
                    ? 'bg-fb-blue-soft ring-1 ring-fb-blue/40'
                    : 'bg-fb-card hover:bg-fb-hover'
                }`}
              >
                <p className="text-[13px] text-fb-text-2 truncate">
                  {[g.subject_name, g.class_code].filter(Boolean).join(' · ') ||
                    `Câu hỏi #${g.question_id}`}
                </p>
                <p className="mt-0.5 line-clamp-2 text-body font-medium text-fb-text">
                  {g.content}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[13px] text-fb-text-2">
                  <span className="font-semibold text-fb-danger">
                    {g.report_count ?? 0} phiếu
                  </span>
                  {g.last_activity && (
                    <span>· {formatTime(g.last_activity)}</span>
                  )}
                  {g.confirmed_error && (
                    <span className="rounded-full bg-fb-danger-soft px-2 py-0.5 text-xs font-semibold text-fb-danger">
                      Đã thu hồi
                    </span>
                  )}
                </p>
              </button>
            );
          })}
          {hasMore && (
            <button
              type="button"
              onClick={() => void loadPage(page + 1)}
              className="w-full rounded-lg bg-fb-card py-2.5 text-sm font-semibold text-fb-blue shadow-fb-card hover:bg-fb-hover cursor-pointer"
            >
              Xem thêm
            </button>
          )}
        </div>

        <div className="lg:sticky lg:top-18">
          {selected ? (
            <QuestionDetail questionId={selected} onChanged={refreshAll} />
          ) : (
            <p className="rounded-lg bg-fb-card p-8 text-center text-sm text-fb-text-2 shadow-fb-card">
              Chọn một câu hỏi ở danh sách để xem đáp án và các phiếu báo lỗi.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
