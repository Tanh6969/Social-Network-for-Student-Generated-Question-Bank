import { describe, expect, it } from 'vitest';
import {
  chatDividerBefore,
  computeChatDividers,
  formatDividerLabel,
} from './chatTimeDividers';

const local = (y: number, mo: number, d: number, h: number, mi: number) =>
  new Date(y, mo - 1, d, h, mi).toISOString();
const NOW = new Date(2026, 11, 25, 20, 0); // Thứ 6, 25/12/2026 20:00

describe('chatDividerBefore', () => {
  it('luôn có mốc ở tin nhắn đầu tiên', () => {
    expect(
      chatDividerBefore(
        undefined,
        { createdAt: local(2026, 12, 25, 9, 5) },
        NOW,
      ),
    ).toBe('09:05');
  });

  it('không chèn mốc khi hai tin cách nhau dưới 30 phút', () => {
    expect(
      chatDividerBefore(
        { createdAt: local(2026, 12, 25, 9, 5) },
        { createdAt: local(2026, 12, 25, 9, 34) },
        NOW,
      ),
    ).toBeNull();
  });

  it('chèn mốc khi cách ≥ 30 phút hoặc sang ngày mới', () => {
    expect(
      chatDividerBefore(
        { createdAt: local(2026, 12, 25, 9, 5) },
        { createdAt: local(2026, 12, 25, 9, 35) },
        NOW,
      ),
    ).toBe('09:35');
    expect(
      chatDividerBefore(
        { createdAt: local(2026, 12, 24, 23, 55) },
        { createdAt: local(2026, 12, 25, 0, 1) },
        NOW,
      ),
    ).toBe('00:01');
  });

  it('tin đang gửi (chưa có thời điểm) không tạo mốc', () => {
    expect(
      chatDividerBefore({ createdAt: local(2026, 12, 25, 9, 5) }, {}, NOW),
    ).toBeNull();
  });

  it('hiểu ISO không kèm múi giờ là UTC', () => {
    const utcNaive = '2026-12-25T02:05:00';
    const expected = new Date(Date.UTC(2026, 11, 25, 2, 5));
    const hh = String(expected.getHours()).padStart(2, '0');
    expect(chatDividerBefore(undefined, { createdAt: utcNaive }, NOW)).toMatch(
      new RegExp(`^${hh}:05`),
    );
  });
});

describe('formatDividerLabel', () => {
  it('hôm qua / trong tuần / xa hơn', () => {
    expect(formatDividerLabel(new Date(2026, 11, 24, 8, 30), NOW)).toBe(
      'Hôm qua 08:30',
    );
    expect(formatDividerLabel(new Date(2026, 11, 22, 8, 30), NOW)).toBe(
      'Th 3 08:30',
    );
    expect(formatDividerLabel(new Date(2026, 10, 2, 8, 30), NOW)).toBe(
      '08:30, 02/11/2026',
    );
  });
});

describe('computeChatDividers', () => {
  it('bỏ qua tin chưa có thời điểm khi so khoảng cách', () => {
    const labels = computeChatDividers(
      [
        { createdAt: local(2026, 12, 25, 9, 0) },
        {}, // tin vừa gửi
        { createdAt: local(2026, 12, 25, 9, 5) },
        { createdAt: local(2026, 12, 25, 14, 0) },
      ],
      NOW,
    );
    expect(labels).toEqual(['09:00', null, null, '14:00']);
  });
});
