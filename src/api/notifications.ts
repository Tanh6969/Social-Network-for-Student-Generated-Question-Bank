import { api, expectEnvelope } from './client';
import type { components } from './generated/openapi';

export type NotificationDto = components['schemas']['NotificationDto'];

export const notificationsApi = {
  async list(after?: number) {
    const data = expectEnvelope(
      await api.GET('/notifications', {
        params: { query: { after, limit: 50 } },
      }),
    ).data;
    return {
      items: data?.items ?? [],
      after: data?.pagination?.after,
      hasNext: data?.pagination?.has_next ?? false,
      unreadCount: data?.unread_count ?? 0,
    };
  },
  async markRead(id: number) {
    const data = expectEnvelope(
      await api.POST('/notifications/{id}/read', {
        params: { path: { id } },
      }),
    ).data;
    return {
      unreadCount: data?.unread_count,
      read: data?.read,
      readAt: data?.read_at,
    };
  },
  /** GET /notifications/{id} — chi tiết thông báo tổng kết, trừ điểm hoặc kiểm duyệt. */
  async getDetail(id: number): Promise<NotificationDto | null> {
    const result = await api.GET('/notifications/{id}', {
      params: { path: { id } },
    });
    return expectEnvelope(result).data ?? null;
  },
  async markAllRead(): Promise<void> {
    expectEnvelope(await api.POST('/notifications/read-all'));
  },
};
