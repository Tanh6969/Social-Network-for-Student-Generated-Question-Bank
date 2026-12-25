import { describe, expect, it } from 'vitest';
import type { AppNotification, CommentItem, User } from '../demo/types';
import {
  groupedActorSuffix,
  notificationAction,
  notificationMetaFromApi,
} from './notificationActions';
import { mergeCommentContext } from '../feed/apiPosts';

const base: AppNotification = {
  id: '1',
  recipientId: 'me',
  title: 't',
  message: 'm',
  timestamp: '',
  isRead: false,
  type: 'SYSTEM',
};
const actor = { id: '77', name: 'Tiến Thành' } as User;

describe('notificationAction', () => {
  it('COMMENT_REPLY / NEW_COMMENT mở đúng bình luận nguồn', () => {
    expect(
      notificationAction({
        ...base,
        apiType: 'COMMENT_REPLY',
        targetType: 'POST',
        targetId: '42',
        meta: { sourceCommentId: 45, parentCommentId: 37 },
      }),
    ).toEqual({ kind: 'comment', commentId: 45, postId: 42 });
    // Thiếu metadata.source thì rơi về mở bài viết
    expect(
      notificationAction({
        ...base,
        apiType: 'NEW_COMMENT',
        targetType: 'POST',
        targetId: '42',
      }),
    ).toEqual({ kind: 'post', postId: 42 });
  });

  it('FRIEND_ACCEPTED mở trang cá nhân người chấp nhận', () => {
    expect(
      notificationAction({ ...base, apiType: 'FRIEND_ACCEPTED', actor }),
    ).toEqual({ kind: 'profile', userId: '77' });
    expect(notificationAction({ ...base, apiType: 'FRIEND_ACCEPTED' })).toEqual(
      { kind: 'tab', tab: 'friends' },
    );
  });

  it('tổng kết / trừ điểm / kiểm duyệt mở hộp chi tiết', () => {
    for (const apiType of [
      'GAME5_SEMESTER_RECAP',
      'QUESTION_ERROR_PENALTY',
      'MODERATION_NOTICE',
      'REPORT_REVIEWED',
    ])
      expect(notificationAction({ ...base, apiType })).toEqual({
        kind: 'detail',
      });
  });

  it('QUESTION_ERROR_REPORTED mở Game 5 kèm câu hỏi', () => {
    expect(
      notificationAction({
        ...base,
        apiType: 'QUESTION_ERROR_REPORTED',
        targetType: 'QUESTION',
        targetId: '9',
      }),
    ).toEqual({ kind: 'game5', questionId: 9 });
  });

  it('giữ hành vi cũ cho các loại khác', () => {
    expect(
      notificationAction({
        ...base,
        type: 'FRIEND_REQUEST',
        apiType: 'FRIEND_REQUEST',
      }),
    ).toEqual({ kind: 'tab', tab: 'friends' });
    expect(
      notificationAction({ ...base, targetType: 'USER', targetId: '5' }),
    ).toEqual({ kind: 'profile', userId: '5' });
    expect(notificationAction(base)).toEqual({ kind: 'none' });
  });
});

describe('notificationMetaFromApi', () => {
  it('rút trường dùng tới, bỏ metadata rỗng', () => {
    expect(notificationMetaFromApi(undefined)).toBeUndefined();
    expect(notificationMetaFromApi({ bucket: 'requests' })).toBeUndefined();
    const meta = notificationMetaFromApi({
      source: 45,
      actor_count: 3,
      withdrawn: true,
      confirmed_questions: [
        {
          question_id: 1,
          subject_name: 'CTDL',
          question_snippet: 'AVL?',
          points: 2,
        },
      ],
    });
    expect(meta).toMatchObject({
      sourceCommentId: 45,
      actorCount: 3,
      withdrawn: true,
      confirmedQuestions: [
        { questionId: 1, subjectName: 'CTDL', snippet: 'AVL?', points: 2 },
      ],
    });
    expect(groupedActorSuffix({ ...base, meta })).toBe('+2 người khác');
    expect(groupedActorSuffix(base)).toBe('');
  });
});

describe('mergeCommentContext', () => {
  const me = { id: 'me', name: 'Tôi' } as User;
  const c = (id: string, replies?: CommentItem[]): CommentItem => ({
    id,
    author: me,
    content: id,
    createdAt: '',
    likesCount: 0,
    isLiked: false,
    replies,
  });

  it('chèn trả lời nằm ngoài trang đã tải vào đúng bình luận cha', () => {
    const merged = mergeCommentContext(
      [c('1', [c('2')])],
      [
        { comment_id: 1, content: '1' },
        { comment_id: 99, parent_comment_id: 1, content: '99' },
      ],
      me,
    );
    expect(merged.map((x) => x.id)).toEqual(['1']);
    expect(merged[0].replies?.map((x) => x.id)).toEqual(['2', '99']);
  });

  it('thêm bình luận gốc chưa có, không nhân đôi cái đã có', () => {
    const merged = mergeCommentContext(
      [c('1')],
      [
        { comment_id: 1, content: '1' },
        {
          comment_id: 5,
          content: '5',
          replies: [{ comment_id: 6, parent_comment_id: 5 }],
        },
      ],
      me,
    );
    expect(merged.map((x) => x.id)).toEqual(['1', '5']);
    expect(merged[1].replies?.map((x) => x.id)).toEqual(['6']);
  });
});
