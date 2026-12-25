import type { NotificationDto } from '../../api/notifications';
import type { AppNotification, MainTab } from '../demo/types';

export type NotificationMeta = NonNullable<AppNotification['meta']>;

/** Rút các trường metadata (Swagger NotificationMetadata) mà giao diện dùng tới. */
export function notificationMetaFromApi(
  metadata: NotificationDto['metadata'],
): NotificationMeta | undefined {
  if (!metadata) return undefined;
  const meta: NotificationMeta = {
    sourceCommentId: metadata.source ?? undefined,
    parentCommentId: metadata.parent_comment_id ?? undefined,
    actorCount: metadata.actor_count ?? undefined,
    eventCount: metadata.event_count ?? undefined,
    withdrawn: metadata.withdrawn ?? undefined,
    confirmedQuestions: metadata.confirmed_questions?.map((q) => ({
      questionId: q.question_id,
      subjectName: q.subject_name,
      snippet: q.question_snippet,
      points: q.points,
    })),
  };
  return Object.values(meta).some((v) => v !== undefined) ? meta : undefined;
}

/** Các loại thông báo có trang chi tiết riêng (GET /notifications/{id}). */
export const DETAIL_NOTIFICATION_TYPES = new Set([
  'GAME5_SEMESTER_RECAP',
  'QUESTION_ERROR_PENALTY',
  'MODERATION_NOTICE',
  'REPORT_REVIEWED',
]);

export type NotificationAction =
  | { kind: 'game5'; questionId?: number }
  | { kind: 'detail' }
  | { kind: 'comment'; commentId: number; postId?: number }
  | { kind: 'post'; postId: number }
  | { kind: 'profile'; userId: string }
  | { kind: 'tab'; tab: MainTab }
  | { kind: 'none' };

const positiveId = (value?: string | number) => {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
};

/** Quyết định bấm vào một thông báo sẽ mở đâu. */
export function notificationAction(n: AppNotification): NotificationAction {
  const targetId = positiveId(n.targetId);
  switch (n.apiType) {
    case 'QUESTION_ERROR_REPORTED':
      return {
        kind: 'game5',
        questionId: n.targetType === 'QUESTION' ? targetId : undefined,
      };
    case 'NEW_COMMENT':
    case 'COMMENT_REPLY': {
      const commentId = positiveId(n.meta?.sourceCommentId);
      const postId = n.targetType === 'POST' ? targetId : undefined;
      if (commentId) return { kind: 'comment', commentId, postId };
      break;
    }
    case 'FRIEND_ACCEPTED': {
      const userId =
        n.actor?.id ??
        (n.targetType === 'USER' && n.targetId ? n.targetId : undefined);
      return userId
        ? { kind: 'profile', userId }
        : { kind: 'tab', tab: 'friends' };
    }
    case 'LEADERBOARD_HONOR':
      return { kind: 'tab', tab: 'game' };
  }
  if (n.apiType && DETAIL_NOTIFICATION_TYPES.has(n.apiType))
    return { kind: 'detail' };
  if (n.targetType === 'POST' && targetId)
    return { kind: 'post', postId: targetId };
  if (n.targetType === 'USER' && n.targetId)
    return { kind: 'profile', userId: n.targetId };
  if (n.targetType === 'CONVERSATION') return { kind: 'tab', tab: 'messenger' };
  switch (n.type) {
    case 'QUESTION_APPROVED':
      return { kind: 'tab', tab: 'bank' };
    case 'FRIEND_REQUEST':
      return { kind: 'tab', tab: 'friends' };
    case 'MINIGAME_WIN':
      return { kind: 'tab', tab: 'game' };
    case 'LECTURER_NOTE':
      return { kind: 'tab', tab: 'feed' };
  }
  return { kind: 'none' };
}

/** "+2 người khác" khi backend gộp nhiều người vào một thông báo. */
export function groupedActorSuffix(n: AppNotification): string {
  const others = (n.meta?.actorCount ?? 1) - 1;
  return others > 0 ? `+${others} người khác` : '';
}
