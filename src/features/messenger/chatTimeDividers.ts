/**
 * Mốc thời gian giữa các đoạn chat (giống Messenger): hiện một nhãn ở giữa khung
 * chat khi bắt đầu đoạn mới — tin nhắn đầu tiên, cách tin trước ≥ 30 phút, hoặc sang ngày khác.
 */

/** Khoảng lặng tối thiểu để coi là một đoạn chat mới. */
export const CHAT_GAP_MS = 30 * 60 * 1000;

const WEEKDAYS = ['CN', 'Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7'];

/** Backend có lúc trả ISO không kèm múi giờ (UTC) — chuẩn hóa như formatChatTime. */
export function parseChatDate(iso?: string): Date | null {
  if (!iso) return null;
  const trimmed = iso.trim();
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(
    trimmed,
  )
    ? `${trimmed}Z`
    : trimmed;
  const t = Date.parse(normalized);
  return Number.isNaN(t) ? null : new Date(t);
}

const startOfDay = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "14:05" · "Hôm qua 14:05" · "Th 3 14:05" (trong tuần) · "14:05, 12/12/2026". */
export function formatDividerLabel(date: Date, now: Date = new Date()): string {
  const hhmm = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days <= 0) return hhmm;
  if (days === 1) return `Hôm qua ${hhmm}`;
  if (days < 7) return `${WEEKDAYS[date.getDay()]} ${hhmm}`;
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${hhmm}, ${dd}/${mm}/${date.getFullYear()}`;
}

/**
 * Nhãn mốc thời gian cần hiện TRƯỚC tin nhắn `current`, hoặc null.
 * Tin nhắn chưa có thời điểm (đang gửi) thì không tạo mốc.
 */
export function chatDividerBefore(
  previous: { createdAt?: string } | undefined,
  current: { createdAt?: string },
  now: Date = new Date(),
): string | null {
  const cur = parseChatDate(current.createdAt);
  if (!cur) return null;
  const prev = parseChatDate(previous?.createdAt);
  if (
    !prev ||
    cur.getTime() - prev.getTime() >= CHAT_GAP_MS ||
    startOfDay(cur) !== startOfDay(prev)
  ) {
    return formatDividerLabel(cur, now);
  }
  return null;
}

/**
 * Mốc thời gian cho cả danh sách tin nhắn (cùng thứ tự). Mỗi tin được so với tin
 * gần nhất CÓ thời điểm, để tin vừa gửi (chưa có createdAt) không làm mốc nhảy lung tung.
 */
export function computeChatDividers(
  messages: { createdAt?: string }[],
  now: Date = new Date(),
): (string | null)[] {
  let lastDated: { createdAt?: string } | undefined;
  return messages.map((m) => {
    const label = chatDividerBefore(lastDated, m, now);
    if (parseChatDate(m.createdAt)) lastDated = m;
    return label;
  });
}

/** Như computeChatDividers nhưng cho một vị trí — dùng trong `.map((msg, i, list) => …)`. */
export function chatDividerAt(
  list: { createdAt?: string }[],
  index: number,
  now: Date = new Date(),
): string | null {
  let j = index - 1;
  while (j >= 0 && !parseChatDate(list[j].createdAt)) j--;
  return chatDividerBefore(j >= 0 ? list[j] : undefined, list[index], now);
}
