import { describe, expect, it } from 'vitest';
import { foldVietnamese, matchesSearch, rankPeople } from './searchText';

describe('matchesSearch', () => {
  it('không dấu vẫn khớp', () => {
    expect(matchesSearch('tien thanh', 'Nguyễn Tiến Thành')).toBe(true);
    expect(matchesSearch('dong', 'Phạm Văn Đồng')).toBe(true);
    expect(matchesSearch('DONG VAN', 'Phạm Văn Đồng')).toBe(true);
  });

  it('đảo thứ tự từ vẫn khớp', () => {
    expect(matchesSearch('Thành Tiến', 'Nguyễn Tiến Thành')).toBe(true);
    expect(matchesSearch('thanh tien', 'Nguyễn Tiến Thành')).toBe(true);
  });

  it('các từ có thể nằm ở nhiều trường khác nhau', () => {
    expect(matchesSearch('anh it4788', 'Nguyễn Tuấn Anh', 'IT4788-01')).toBe(true);
  });

  it('thiếu một từ thì không khớp', () => {
    expect(matchesSearch('tien hung', 'Nguyễn Tiến Thành')).toBe(false);
  });

  it('truy vấn rỗng khớp tất cả', () => {
    expect(matchesSearch('   ', 'bất kỳ')).toBe(true);
  });

  it('foldVietnamese chuẩn hoá cả dạng tổ hợp (NFD) lẫn dựng sẵn (NFC)', () => {
    expect(foldVietnamese('Tiê\u0301n')).toBe('tien');
    expect(foldVietnamese('Tiến')).toBe('tien');
  });
});

describe('ví dụ trong ghi chú test', () => {
  it.each([
    'Tien Thanh Nguyen',
    'nguyen tien thanh',
    'Tiến Thành',
    'Thành Tiến',
    'NGUYEN TIEN',
    'thanh',
  ])('"%s" khớp "Nguyễn Tiến Thành"', (q) => {
    expect(matchesSearch(q, 'Nguyễn Tiến Thành')).toBe(true);
  });
  it('không khớp tên khác', () => {
    expect(matchesSearch('Tien Thanh', 'Nguyễn Văn Thành')).toBe(false);
  });
});

describe('rankPeople', () => {
  const server = [
    { id: '20', name: 'Nguyễn Thanh Dương' },
    { id: '209', name: 'Phạm Thanh Hải' },
    { id: '141', name: 'Nguyễn Thiệu Thành' },
    { id: '2', name: 'Nguyễn Tiến Thành' },
  ];
  it('người quen (bạn bè/đã nhắn/giảng viên của mình) lên đầu khi cùng mức khớp', () => {
    const ranked = rankPeople('thanh', server.map((p) => (p.id === '2' ? { ...p, boost: 2 } : p)));
    expect(ranked[0].id).toBe('2');
  });
  it('khớp nhiều từ hơn thắng', () => {
    expect(rankPeople('tien thanh', server)[0].id).toBe('2');
  });
  it('gõ có dấu thì người đúng dấu lên trước', () => {
    expect(rankPeople('thành', server).map((p) => p.id).slice(0, 2)).toEqual(['141', '2']);
  });
  it('không có tín hiệu gì thì giữ thứ tự server', () => {
    expect(rankPeople('thanh', server).map((p) => p.id)).toEqual(['20', '209', '141', '2']);
  });
});
