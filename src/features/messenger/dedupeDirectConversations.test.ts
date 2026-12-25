import { describe, expect, it } from 'vitest';
import type { Conversation, User } from '../demo/types';
import { dedupeDirectConversations } from './apiChat';

const conv = (
  id: string,
  partnerId: string,
  lastAt?: string,
  type: Conversation['type'] = 'DIRECT',
): Conversation =>
  ({
    id,
    type,
    partner: { id: partnerId, name: 'X' } as User,
    participantIds: ['252', partnerId],
    lastMessage: '',
    lastMessageTime: '',
    unreadCount: 0,
    messages: lastAt
      ? [
          {
            id: 'm' + id,
            conversationId: id,
            senderId: partnerId,
            text: 'hi',
            timestamp: '',
            createdAt: lastAt,
            status: 'SENT',
          },
        ]
      : [],
  }) as Conversation;

describe('dedupeDirectConversations', () => {
  it('giữ cuộc có tin gần nhất khi trùng người (như 809/810 trên server)', () => {
    const list = [
      conv('810', '256'),
      conv('809', '256', '2026-12-19T07:49:25Z'),
      conv('807', '255', '2026-12-10T00:00:00Z'),
      conv('808', '255', '2026-12-01T00:00:00Z'),
    ];
    expect(dedupeDirectConversations(list).map((c) => c.id)).toEqual([
      '809',
      '807',
    ]);
  });

  it('không đụng tới nhóm và hội thoại chưa rõ người kia', () => {
    const list = [
      conv('1', 'group_1', undefined, 'GROUP'),
      conv('2', 'conv_partner_2'),
      conv('3', 'conv_partner_3'),
    ];
    expect(dedupeDirectConversations(list)).toHaveLength(3);
  });
});
