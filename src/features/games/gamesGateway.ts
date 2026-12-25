/**
 * Điểm vào duy nhất cho màn hình trò chơi. Phiên thật chỉ gọi API (lỗi được ném
 * nguyên vẹn); phiên demo dùng demoGameStore.
 */
import { ApiError } from '../../api/client';
import { isApiSession } from '../../api/session-mode';
import { gamesApi } from '../../api/games';
import type {
  CheckInResponse,
  CheckInStatusResponse,
  Game1ClassDto,
  Game6ActiveSessionResponse,
  GamePredictionResponse,
  LeaderboardParams,
  LeaderboardResponse,
  UserBadgeResponseDto,
  ErrorReportCounts,
  ErrorReportDetail,
  ErrorReportListParams,
  ErrorReportPage,
  ErrorReportStatus,
} from '../../api/games';
import { collectAllPages } from '../proposals/proposalGateway';
import { demoGameStore, type DemoErrorReport } from './demoGameStore';

// ── Game 5 ở phiên demo: dựng cùng định dạng Swagger từ dữ liệu mẫu ──────────
const demoKey = (r: DemoErrorReport) => `${r.question_id}:${r.rating_user_id}`;
const demoStatus = (r: DemoErrorReport): ErrorReportStatus =>
  !r.review ? 'PENDING' : r.review.is_confirmed ? 'CONFIRMED' : 'REJECTED';

function demoErrorReportPage(params: ErrorReportListParams): ErrorReportPage {
  const status = params.status ?? 'PENDING';
  const q = params.q?.trim().toLowerCase() ?? '';
  const groups = new Map<number, DemoErrorReport[]>();
  for (const r of demoGameStore.listErrorReports()) {
    if (demoStatus(r) !== status) continue;
    if (q && !r.content.toLowerCase().includes(q)) continue;
    groups.set(r.question_id, [...(groups.get(r.question_id) ?? []), r]);
  }
  return {
    has_more: false,
    items: [...groups.values()].map((rs) => ({
      question_id: rs[0].question_id,
      content: rs[0].content,
      report_count: rs.length,
      last_activity: rs[0].created_at,
      confirmed_error: rs.some((r) => r.review?.is_confirmed),
    })),
  };
}

function demoErrorReportDetail(questionId: number): ErrorReportDetail {
  const rs = demoGameStore
    .listErrorReports()
    .filter((r) => r.question_id === questionId);
  const first = rs[0];
  if (!first) throw new ApiError('Không tìm thấy câu hỏi bị báo lỗi.', 404);
  return {
    question_id: questionId,
    content: first.content,
    options: first.options,
    explanation: first.explanation,
    confirmed_error: rs.some((r) => r.review?.is_confirmed),
    reports: rs.map((r) => ({
      report_key: demoKey(r),
      description: r.comment,
      created_at: r.created_at,
      status: demoStatus(r),
      review_note: r.review?.notes,
    })),
  };
}

const NO_DATA_CODE = '9994';

export const gamesGateway = {
  async getCheckInStatus(): Promise<CheckInStatusResponse> {
    return isApiSession()
      ? gamesApi.getCheckInStatus()
      : demoGameStore.getCheckInStatus();
  },

  async checkIn(): Promise<CheckInResponse> {
    return isApiSession() ? gamesApi.checkIn() : demoGameStore.checkIn();
  },

  async getLeaderboard(
    params: LeaderboardParams,
  ): Promise<LeaderboardResponse> {
    return isApiSession()
      ? gamesApi.getLeaderboard(params)
      : demoGameStore.getLeaderboard(params);
  },

  /** Toàn bộ lịch sử dự đoán (đọc hết các trang). */
  async getMyPredictions(): Promise<GamePredictionResponse[]> {
    if (!isApiSession()) return demoGameStore.getMyPredictions();
    return collectAllPages(async (after) => {
      const res = await gamesApi.getMyPredictions({ after, limit: 50 });
      return {
        items: res.contents ?? [],
        hasNext: res.pagination?.has_next ?? false,
        after: res.pagination?.after,
      };
    });
  },

  async getGame1Classes(): Promise<Game1ClassDto[]> {
    return isApiSession()
      ? gamesApi.getGame1Classes()
      : demoGameStore.getGame1Classes();
  },

  async predictParticipants(courseClassId: number, count: number) {
    return isApiSession()
      ? gamesApi.predictParticipants(courseClassId, count)
      : demoGameStore.predictParticipants(courseClassId, count);
  },

  async predictApprovedQuestions(
    sessionId: number,
    llm: number,
    human: number,
  ) {
    return isApiSession()
      ? gamesApi.predictApprovedQuestions(sessionId, llm, human)
      : demoGameStore.predictApprovedQuestions(sessionId, llm, human);
  },

  async predictBankSize(subjectId: number, size: number) {
    return isApiSession()
      ? gamesApi.predictBankSize(subjectId, size)
      : demoGameStore.predictBankSize(subjectId, size);
  },

  /** Phiên Game 6 đang mở; null nếu hiện không có phiên (backend trả 404 ngoài Thứ 7). */
  async getGame6ActiveSession(): Promise<Game6ActiveSessionResponse | null> {
    if (!isApiSession()) return demoGameStore.getGame6ActiveSession();
    try {
      return await gamesApi.getGame6ActiveSession();
    } catch (err: unknown) {
      // Máy chủ thật báo "không có phiên" bằng HTTP 200 + mã 9994 (NO_DATA).
      if (
        err instanceof ApiError &&
        (err.status === 404 || err.code === NO_DATA_CODE)
      )
        return null;
      throw err;
    }
  },

  async submitGame6(sessionId: number, selected: number[]) {
    return isApiSession()
      ? gamesApi.submitGame6(sessionId, selected)
      : demoGameStore.submitGame6(sessionId, selected);
  },

  async getMyBadges(): Promise<UserBadgeResponseDto[]> {
    return isApiSession()
      ? gamesApi.getMyBadges()
      : demoGameStore.getMyBadges();
  },

  // ── Game 5 · Thợ săn lỗi (giảng viên / quản trị viên xét duyệt) ───────────

  async listErrorReports(
    params: ErrorReportListParams,
  ): Promise<ErrorReportPage> {
    return isApiSession()
      ? gamesApi.listErrorReports(params)
      : demoErrorReportPage(params);
  },

  async getErrorReportCounts(): Promise<ErrorReportCounts> {
    if (isApiSession()) return gamesApi.getErrorReportCounts();
    const all = demoGameStore.listErrorReports().map(demoStatus);
    return {
      pending: all.filter((s) => s === 'PENDING').length,
      confirmed: all.filter((s) => s === 'CONFIRMED').length,
      rejected: all.filter((s) => s === 'REJECTED').length,
    };
  },

  async getErrorReportDetail(questionId: number): Promise<ErrorReportDetail> {
    return isApiSession()
      ? gamesApi.getErrorReportDetail(questionId)
      : demoErrorReportDetail(questionId);
  },

  async reviewErrorReport(
    questionId: number,
    reportKey: string,
    confirmed: boolean,
    notes?: string,
  ): Promise<string | undefined> {
    if (isApiSession())
      return gamesApi.reviewErrorReport(
        questionId,
        reportKey,
        confirmed,
        notes,
      );
    const ratingUserId = Number(reportKey.split(':')[1]);
    return demoGameStore.reviewError(
      questionId,
      ratingUserId,
      confirmed,
      notes,
    );
  },
};
