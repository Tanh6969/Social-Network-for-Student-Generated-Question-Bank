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
