/**
 * So khớp tìm kiếm tiếng Việt phía trình duyệt:
 *  - không phân biệt hoa/thường và dấu ("tien thanh" khớp "Tiến Thành", "đ" ≡ "d");
 *  - không phụ thuộc thứ tự từ ("Thành Tiến" khớp "Tiến Thành"): mọi từ của truy vấn
 *    phải xuất hiện ở đâu đó trong các trường.
 *
 * Chỉ dùng cho dữ liệu đã có trên máy (gợi ý, lọc danh sách). Kết quả từ API /search
 * do Elasticsearch phía backend quyết định.
 */
export function foldVietnamese(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .replace(/đ/gu, 'd')
    .replace(/Đ/gu, 'D')
    .toLowerCase();
}

export function searchTokens(query: string): string[] {
  return foldVietnamese(query)
    .split(/[\s,.;:/\\|()[\]{}"'!?-]+/u)
    .filter(Boolean);
}

/** true nếu mọi từ trong `query` đều có mặt trong ít nhất một trường. Truy vấn rỗng → true. */
export function matchesSearch(
  query: string,
  ...fields: (string | null | undefined)[]
): boolean {
  const tokens = searchTokens(query);
  if (tokens.length === 0) return true;
  const haystack = foldVietnamese(fields.filter(Boolean).join(' \u0001 '));
  return tokens.every((t) => haystack.includes(t));
}

export interface PersonCandidate {
  id: string;
  name: string;
  /** Mức "quen biết" do nơi gọi tính: bạn bè, đã nhắn tin… (càng cao càng lên đầu). */
  boost?: number;
}

/**
 * Xếp người theo kiểu Facebook: khớp nhiều từ hơn trước; cùng mức thì người quen
 * (boost) trước; gõ có dấu thì người khớp đúng dấu được ưu tiên; còn lại giữ thứ tự
 * đầu vào (thứ tự server trả về).
 */
export function rankPeople<T extends PersonCandidate>(query: string, people: T[]): T[] {
  const tokens = searchTokens(query);
  const rawTokens = query
    .toLowerCase()
    .split(/\s+/u)
    .filter(Boolean);
  const score = (p: T) => {
    const words = foldVietnamese(p.name).split(/\s+/u);
    const rawWords = p.name.toLowerCase().split(/\s+/u);
    const wordHits = tokens.filter((t) => words.some((w) => w.startsWith(t))).length;
    const exactAccent = rawTokens.filter((t) => rawWords.includes(t)).length;
    return wordHits * 100 + (p.boost ?? 0) * 10 + exactAccent;
  };
  return people
    .map((p, i) => ({ p, i, s: score(p) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.p);
}
