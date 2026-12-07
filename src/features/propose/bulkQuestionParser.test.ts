import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  chooseMode,
  ERR_NO_ANSWER,
  parseBulkQuestions,
  withAnswer,
} from './bulkQuestionParser';

const correctKey = (q: { options: { key: string; is_correct: boolean }[] }) =>
  q.options.find((o) => o.is_correct)?.key;

describe('parseBulkQuestions — một dòng một câu', () => {
  it('đọc cú pháp chuẩn với dấu |', () => {
    const r = parseBulkQuestions(
      'Cờ nào khởi tạo bắt tay 3 bước? | SYN | ACK | FIN | RST | A | Gửi SYN=1 để đồng bộ ISN\n' +
        'HTTP mặc định dùng cổng? | 21 | 80 | 443 | 8080 | B',
    );
    expect(r.mode).toBe('line');
    expect(r.separator).toBe('|');
    expect(r.questions).toHaveLength(2);
    const [q1, q2] = r.questions;
    expect(q1.content).toBe('Cờ nào khởi tạo bắt tay 3 bước?');
    expect(q1.options.map((o) => o.text)).toEqual(['SYN', 'ACK', 'FIN', 'RST']);
    expect(correctKey(q1)).toBe('A');
    expect(q1.explanation).toBe('Gửi SYN=1 để đồng bộ ISN');
    expect(q1.errors).toEqual([]);
    expect(correctKey(q2)).toBe('B');
    expect(q2.explanation).toBe('');
    expect(q2.line).toBe(2);
  });

  it('không nhầm phương án tên "C" với cột đáp án', () => {
    const r = parseBulkQuestions('Ngôn ngữ nào có con trỏ? | Java | Python | Go | C | D');
    const q = r.questions[0];
    expect(q.options.map((o) => o.text)).toEqual(['Java', 'Python', 'Go', 'C']);
    expect(correctKey(q)).toBe('D');
  });

  it('nhận đáp án dạng "Đáp án: c" và số phương án khác 4', () => {
    const r = parseBulkQuestions('2 + 2 = ? | 3 | 4 | 5 | Đáp án: b');
    expect(r.questions[0].options).toHaveLength(3);
    expect(correctKey(r.questions[0])).toBe('B');
  });

  it('cho phép đánh dấu * thay cho cột đáp án, bỏ tiền tố "A."', () => {
    const r = parseBulkQuestions('Thủ đô Pháp? | A. Lyon | *B. Paris | C. Nice');
    const q = r.questions[0];
    expect(q.options.map((o) => o.text)).toEqual(['Lyon', 'Paris', 'Nice']);
    expect(correctKey(q)).toBe('B');
    expect(q.errors).toEqual([]);
  });

  it('dán từ Excel (Tab) và dấu // đều nhận được', () => {
    expect(parseBulkQuestions('Q\tx\ty\tA').separator).toBe('\t');
    const r = parseBulkQuestions('TCP/IP có mấy tầng? // 4 // 7 // A // Mô hình TCP/IP');
    expect(r.separator).toBe('//');
    expect(r.questions[0].content).toBe('TCP/IP có mấy tầng?');
    expect(r.questions[0].explanation).toBe('Mô hình TCP/IP');
  });

  it('báo lỗi khi thiếu đáp án hoặc đáp án nằm ngoài phương án', () => {
    const r = parseBulkQuestions('Câu thiếu đáp án | x | y | z\nCâu sai | x | y | E');
    expect(r.questions[0].errors).toContain('Chưa có đáp án đúng');
    // "E" đứng ngay sau 2 phương án nên được hiểu là đáp án, nhưng không tồn tại.
    expect(r.questions[1].errors.join()).toMatch(/Đáp án E/u);
  });

  it('bỏ qua dòng trống và tiền tố "Câu 1:"', () => {
    const r = parseBulkQuestions('\n\nCâu 1: Hỏi gì? | a | b | A\n\n');
    expect(r.questions).toHaveLength(1);
    expect(r.questions[0].content).toBe('Hỏi gì?');
    expect(r.questions[0].line).toBe(3);
  });
});

describe('parseBulkQuestions — dạng khối (copy từ đề thi)', () => {
  it('đọc nhiều câu có Đáp án / Giải thích nhiều dòng', () => {
    const text = [
      'Câu 1: Trong TCP, cờ nào khởi tạo',
      'quá trình bắt tay 3 bước?',
      'A. SYN',
      'B. ACK',
      'C. FIN',
      'D. RST',
      'Đáp án: A',
      'Giải thích: Gửi SYN = 1.',
      'Sau đó server trả SYN-ACK.',
      '',
      'Câu 2: HTTP mặc định dùng cổng nào?',
      'A) 21',
      'B) 80',
      'C) 443',
      'Đáp án: B',
    ].join('\n');
    const r = parseBulkQuestions(text);
    expect(r.mode).toBe('block');
    expect(r.questions).toHaveLength(2);
    const [q1, q2] = r.questions;
    expect(q1.content).toBe('Trong TCP, cờ nào khởi tạo\nquá trình bắt tay 3 bước?');
    expect(q1.options.map((o) => o.text)).toEqual(['SYN', 'ACK', 'FIN', 'RST']);
    expect(correctKey(q1)).toBe('A');
    expect(q1.explanation).toBe('Gửi SYN = 1.\nSau đó server trả SYN-ACK.');
    expect(q1.errors).toEqual([]);
    expect(q2.options).toHaveLength(3);
    expect(correctKey(q2)).toBe('B');
    expect(q2.line).toBe(11);
  });

  it('câu không đánh số, đáp án đánh dấu *', () => {
    const text = [
      'Thủ đô của Pháp?',
      'A. Lyon',
      '*B. Paris',
      'Thủ đô của Đức?',
      'A. Berlin',
      'B. Munich',
      'Đáp án: A',
    ].join('\n');
    const r = parseBulkQuestions(text);
    expect(r.questions).toHaveLength(2);
    expect(correctKey(r.questions[0])).toBe('B');
    expect(r.questions[1].content).toBe('Thủ đô của Đức?');
    expect(correctKey(r.questions[1])).toBe('A');
  });

  it('báo lỗi câu chưa có đáp án', () => {
    const r = parseBulkQuestions('Câu 1: X?\nA. 1\nB. 2');
    expect(r.questions[0].errors).toContain('Chưa có đáp án đúng');
  });
});

describe('parseBulkQuestions — đề copy tự do (phương án cùng dòng, có code)', () => {
  const fixture = readFileSync(
    fileURLToPath(new URL('./__fixtures__/jsAdvanced.txt', import.meta.url)),
    'utf8',
  );

  it('tách đúng 4 câu, 4 phương án mỗi câu, giữ code và giải thích', () => {
    const r = parseBulkQuestions(fixture);
    expect(r.mode).toBe('block');
    expect(r.questions).toHaveLength(4);
    for (const q of r.questions) {
      expect(q.options).toHaveLength(4);
      expect(q.explanation.length).toBeGreaterThan(20);
      // Đề không ghi đáp án → chỉ còn thiếu đáp án, người dùng bấm chọn ở bản xem trước.
      expect(q.errors).toEqual([ERR_NO_ANSWER]);
    }
    const [q1, q2, , q4] = r.questions;
    expect(q1.content).toContain("setTimeout(() => console.log('Timeout'), 0);");
    expect(q1.options[1].text).toBe('Start -> End -> Promise -> Microtask -> Timeout');
    // Phương án nối ngay sau câu hỏi trên cùng một dòng
    expect(q2.content).toMatch(/không được giải phóng\?$/u);
    expect(q2.options[0].text).toBe('JS Engine tự động dọn dẹp nhờ cơ chế Mark-and-Sweep.');
    // Giữ thụt lề của code
    expect(q4.content).toContain('\n    console.log(1);');
    expect(q4.options.map((o) => o.text)).toEqual([
      '3 -> 1 -> 4 -> 2',
      '3 -> 1 -> 2 -> 4',
      '1 -> 3 -> 4 -> 2',
      '3 -> 4 -> 1 -> 2',
    ]);
    expect(q4.line).toBe(14);
  });

  it('withAnswer: bấm chọn đáp án làm câu hợp lệ', () => {
    const q = parseBulkQuestions(fixture).questions[0];
    const fixed = withAnswer(q, 'B');
    expect(fixed.errors).toEqual([]);
    expect(fixed.options.find((o) => o.is_correct)?.key).toBe('B');
  });

  it('không cắt nhầm code object / phương thức thành phương án', () => {
    const text = [
      'Câu 1: Kết quả của đoạn mã?',
      'const o = { a: 1, b: 2 };',
      'a.push(o.b);',
      'A. 1 B. 2 C. undefined D. Lỗi',
      'Đáp án: B',
    ].join('\n');
    const q = parseBulkQuestions(text).questions[0];
    expect(q.content).toBe('Kết quả của đoạn mã?\nconst o = { a: 1, b: 2 };\na.push(o.b);');
    expect(q.options.map((o) => o.text)).toEqual(['1', '2', 'undefined', 'Lỗi']);
    expect(q.errors).toEqual([]);
  });

  it('nhận "GIẢI THÍCH -" viết hoa và đáp án nằm cuối giải thích', () => {
    const text = 'Câu 1. 1 + 1? a) 1 b) 2\nGIẢI THÍCH - phép cộng cơ bản. Đáp án: B';
    const q = parseBulkQuestions(text).questions[0];
    expect(q.options.map((o) => o.text)).toEqual(['1', '2']);
    expect(q.explanation).toBe('phép cộng cơ bản.');
    expect(q.options[1].is_correct).toBe(true);
  });

  it('không nhầm "Vitamin A." đơn lẻ trong câu hỏi', () => {
    const text = 'Câu 1: Thiếu vitamin A. gây bệnh gì?\nA. Quáng gà\nB. Còi xương\nĐáp án: A';
    const q = parseBulkQuestions(text).questions[0];
    expect(q.content).toBe('Thiếu vitamin A. gây bệnh gì?');
    expect(q.options).toHaveLength(2);
  });
});

describe('chooseMode — tự nhận diện', () => {
  it('code có dấu ; hoặc // không bị coi là "một dòng một câu"', () => {
    const text = 'Câu 1: Đoạn mã?\nlet a = 1; // khởi tạo\nA. 1\nB. 2\nĐáp án: A';
    expect(chooseMode(text).mode).toBe('block');
  });
  it('đa số dòng có ≥3 dấu | thì là "một dòng một câu"', () => {
    expect(chooseMode('Q1 | a | b | A\nQ2 | a | b | B').separator).toBe('|');
  });
});
