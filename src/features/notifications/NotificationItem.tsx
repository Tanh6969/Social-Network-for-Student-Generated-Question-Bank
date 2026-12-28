import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Award,
  Bell,
  CheckCircle2,
  Flag,
  MessageCircle,
  Reply,
  Settings,
  ShieldAlert,
  Trophy,
  UserCheck,
  UserPlus,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { AppNotification } from '../demo/types';
import { AvatarWithFrame } from '../../shared/components/AvatarWithFrame';
import { notificationsApi } from '../../api/notifications';
import { isApiSession } from '../../api/session-mode';
import {
  groupedActorSuffix,
  notificationMetaFromApi,
} from './notificationActions';

const TYPE_ICON: Record<string, { icon: LucideIcon; tone: string }> = {
  FRIEND_REQUEST: { icon: UserPlus, tone: 'bg-fb-blue' },
  FRIEND_ACCEPTED: { icon: UserCheck, tone: 'bg-fb-blue' },
  NEW_COMMENT: { icon: MessageCircle, tone: 'bg-emerald-500' },
  COMMENT_REPLY: { icon: Reply, tone: 'bg-emerald-500' },
  QUESTION_APPROVED: { icon: CheckCircle2, tone: 'bg-emerald-500' },
  EARNED_BADGE: { icon: Award, tone: 'bg-amber-500' },
  BADGE_REVOKED: { icon: Award, tone: 'bg-gray-500' },
  QUESTION_ERROR_REPORTED: { icon: Flag, tone: 'bg-orange-500' },
  QUESTION_ERROR_PENALTY: { icon: AlertTriangle, tone: 'bg-red-500' },
  GAME5_SEMESTER_RECAP: { icon: Trophy, tone: 'bg-amber-500' },
  LEADERBOARD_HONOR: { icon: Trophy, tone: 'bg-amber-500' },
  REPORT_REVIEWED: { icon: ShieldAlert, tone: 'bg-gray-600' },
  MODERATION_NOTICE: { icon: ShieldAlert, tone: 'bg-red-500' },
};

function typeIcon(n: AppNotification) {
  return TYPE_ICON[n.apiType ?? n.type] ?? { icon: Bell, tone: 'bg-fb-blue' };
}

function isSystemNotification(n: AppNotification) {
  return (
    Boolean(n.actor?.isSystemAccount) ||
    [n.actor?.name, n.title, n.message]
      .filter(Boolean)
      .some((text) => text?.toLocaleLowerCase('vi').includes('hệ thống'))
  );
}

/** Một dòng trong danh sách thông báo: ảnh người gửi + biểu tượng loại. */
export function NotificationItem({
  notif,
  onClick,
}: {
  notif: AppNotification;
  onClick: () => void;
}) {
  const { icon: Icon, tone } = typeIcon(notif);
  const withdrawn = notif.meta?.withdrawn;
  const systemNotification = isSystemNotification(notif);
  return (
    <div
      onClick={onClick}
      className={`flex items-start gap-3 p-2.5 rounded-lg cursor-pointer transition ${
        notif.isRead
          ? 'hover:bg-fb-hover/50 opacity-80'
          : 'bg-fb-blue-soft/60 hover:bg-fb-blue/20 font-medium'
      }`}
    >
      <div className="relative shrink-0">
        {systemNotification ? (
          <div className="w-10 h-10 rounded-full bg-gray-600 text-white flex items-center justify-center">
            <Settings className="w-5 h-5" />
          </div>
        ) : notif.actor ? (
          <AvatarWithFrame user={notif.actor} size="md" />
        ) : (
          <div
            className={`w-10 h-10 rounded-full ${tone} text-white flex items-center justify-center`}
          >
            <Icon className="w-5 h-5" />
          </div>
        )}
        {notif.actor && !systemNotification && (
          <span
            className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full ${tone} text-white flex items-center justify-center ring-2 ring-fb-card`}
          >
            <Icon className="w-3 h-3" />
          </span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-fb-text">{notif.title}</p>
        <p
          className={`text-xs text-fb-text-2 line-clamp-2 mt-0.5 ${withdrawn ? 'line-through' : ''}`}
        >
          {notif.message}
        </p>
        <span className="text-xs text-fb-text-3 mt-1 block">
          {notif.timestamp}
          {groupedActorSuffix(notif) && (
            <span className="ml-1">· {groupedActorSuffix(notif)}</span>
          )}
          {withdrawn && (
            <span className="ml-2 font-semibold text-fb-text-2">
              · Đã thu hồi
            </span>
          )}
        </span>
      </div>
      {!notif.isRead && (
        <span className="w-2.5 h-2.5 rounded-full bg-fb-blue shrink-0 mt-1" />
      )}
    </div>
  );
}

/**
 * Chi tiết thông báo tổng kết / trừ điểm / kiểm duyệt (GET /notifications/{id}).
 * Hiển thị ngay nội dung đã có trong danh sách, rồi thay bằng bản đầy đủ khi tải xong.
 */
export function NotificationDetailModal({
  notif,
  onClose,
  onOpenGames,
}: {
  notif: AppNotification;
  onClose: () => void;
  onOpenGames?: () => void;
}) {
  const [detail, setDetail] = useState(notif);
  const [loading, setLoading] = useState(isApiSession());
  const [error, setError] = useState('');
  const id = Number(notif.id);

  useEffect(() => {
    if (!isApiSession() || !Number.isSafeInteger(id)) return;
    let cancelled = false;
    notificationsApi
      .getDetail(id)
      .then((dto) => {
        if (cancelled || !dto) return;
        setDetail((prev) => ({
          ...prev,
          title: dto.title ?? prev.title,
          message: dto.body ?? prev.message,
          meta: notificationMetaFromApi(dto.metadata) ?? prev.meta,
        }));
      })
      .catch(() => {
        if (!cancelled)
          setError('Không tải được chi tiết, đang hiện bản tóm tắt.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const { icon: Icon, tone } = typeIcon(notif);
  const questions = detail.meta?.confirmedQuestions ?? [];
  const total = questions.reduce((sum, q) => sum + (q.points ?? 0), 0);
  const isGame =
    notif.apiType === 'GAME5_SEMESTER_RECAP' ||
    notif.apiType === 'QUESTION_ERROR_PENALTY';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={detail.title}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 z-[400] flex items-center justify-center bg-black/65 p-4 animate-in fade-in duration-150"
    >
      <div className="w-full max-w-[520px] max-h-[85vh] flex flex-col overflow-hidden rounded-xl border border-fb-divider bg-fb-card text-fb-text shadow-2xl">
        <div className="relative flex items-center gap-3 border-b border-fb-divider px-4 py-3">
          <span
            className={`w-9 h-9 rounded-full ${tone} text-white flex items-center justify-center shrink-0`}
          >
            <Icon className="w-4 h-4" />
          </span>
          <div className="min-w-0 flex-1 pr-10">
            <h3 className="text-[17px] font-bold leading-tight">
              {detail.title}
            </h3>
            <p className="text-[13px] text-fb-text-3">{notif.timestamp}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="absolute right-4 flex h-9 w-9 items-center justify-center rounded-full bg-fb-btn text-fb-text-2 transition hover:bg-fb-btn-hover hover:text-fb-text cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-4 py-4 space-y-4">
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed">
            {detail.message || 'Không có nội dung.'}
          </p>

          {questions.length > 0 && (
            <div>
              <div className="flex items-baseline justify-between mb-2">
                <h4 className="text-[15px] font-semibold">
                  Câu hỏi được xác nhận ({questions.length})
                </h4>
                {total !== 0 && (
                  <span className="text-[13px] font-semibold text-emerald-600">
                    Tổng {total > 0 ? '+' : ''}
                    {total} điểm
                  </span>
                )}
              </div>
              <ul className="space-y-2">
                {questions.map((q, i) => (
                  <li
                    key={q.questionId ?? i}
                    className="rounded-lg bg-fb-input px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[13px] text-fb-text-2">
                      <span className="truncate">
                        {q.subjectName ?? 'Môn học'}
                        {q.questionId != null && ` · #${q.questionId}`}
                      </span>
                      {q.points != null && (
                        <span className="font-semibold text-emerald-600 shrink-0">
                          {q.points > 0 ? '+' : ''}
                          {q.points}
                        </span>
                      )}
                    </div>
                    {q.snippet && (
                      <p className="text-[15px] line-clamp-2 mt-0.5">
                        {q.snippet}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {loading && (
            <p className="text-[13px] text-fb-text-3">Đang tải chi tiết…</p>
          )}
          {error && <p className="text-[13px] text-fb-text-3">{error}</p>}
        </div>

        {isGame && onOpenGames && (
          <div className="border-t border-fb-divider px-4 py-3 flex justify-end">
            <button
              type="button"
              onClick={onOpenGames}
              className="rounded-lg bg-fb-blue px-4 py-2 text-[15px] font-semibold text-white hover:bg-fb-blue-hover cursor-pointer"
            >
              Mở trò chơi
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
