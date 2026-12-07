/**
 * Bộ đọc "nhập nhanh" câu hỏi trắc nghiệm từ một đoạn văn bản.
 *
 * Hỗ trợ 2 cách viết, tự nhận diện (xem `chooseMode`):
 *
 * 1) MỘT DÒNG = MỘT CÂU, các phần ngăn bằng dấu phân cách (`|`, `//`, `;`, Tab):
 *      Nội dung câu hỏi | Phương án A | Phương án B | ... | Đáp án | Giải thích
 *    - Đáp án là một chữ cái (A–F). Giải thích có thể bỏ trống.
 *    - Hoặc bỏ cột đáp án và đánh dấu `*` trước phương án đúng.
 *
 * 2) DẠNG ĐỀ THI (copy từ Word/PDF/ChatGPT…):
 *      Câu 1: Nội dung (có thể nhiều dòng, kể cả đoạn code)
 *      A. ...   B. ...        ← mỗi phương án một dòng HOẶC nhiều phương án trên một dòng,
 *      C. ...   D. ...          hoặc nối ngay sau câu hỏi: "…? A. x B. y C. z"
 *      Đáp án: B              ← tùy chọn; thiếu thì người dùng bấm chọn ở bản xem trước
 *      Giải thích: ...        ← tùy chọn, có thể nhiều dòng
 *
 * Hàm thuần, không phụ thuộc React — được kiểm thử ở bulkQuestionParser.test.ts.
 */

export type BulkSeparator = 'auto' | '|' | '//' | ';' | '\t';
type ConcreteSeparator = Exclude<BulkSeparator, 'auto'>;

export interface ParsedOption {
  key: string;
  text: string;
  is_correct: boolean;
}

export interface ParsedQuestion {
  /** Dòng bắt đầu của câu trong đoạn văn bản (đếm từ 1) — để báo lỗi. */
  line: number;
  content: string;
  options: ParsedOption[];
  explanation: string;
  errors: string[];
}

export interface BulkParseResult {
  mode: 'line' | 'block';
  separator: ConcreteSeparator | null;
  questions: ParsedQuestion[];
}

const KEYS = ['A', 'B', 'C', 'D', 'E', 'F'];
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = KEYS.length;

export const ERR_NO_ANSWER = 'Chưa có đáp án đúng';

// ─── Các mẫu nhận diện ────────────────────────────────────────────────────────
// Quy ước chung: ký hiệu phương án chỉ là "A." hoặc "A)" và PHẢI có khoảng trắng phía sau,
// để không nhầm với code như `a.push()`, `e.target`, `{ a: 1, b: 2 }`, số thập phân `1.5`.

/** Cột đáp án ở chế độ một dòng: "B", "b", "Đáp án: B", "ans=C", "(C)". */
const ANSWER_FIELD =
  /^\s*(?:(?:đáp\s*án(?:\s*đúng)?|dap\s*an|đ\/?a|answer|ans|key)\s*[:=]?\s*)?\(?([A-F])\)?\s*\.?\s*$/iu;
/** Dòng phương án: "A. …", "a) …", "*B. …", "(C) …", "B. *…". */
const OPTION_LINE = /^\s*(\*)?\s*\(?([A-F])\s*[.)]\s+(\*)?\s*(.*)$/iu;
/** Ký hiệu phương án nằm giữa dòng: đầu dòng hoặc sau khoảng trắng. */
const INLINE_MARKER = /(^|\s)(\*?\(?([A-F])\s*[.)])\s+/giu;
/** Dòng đáp án: "Đáp án: B", "ĐÁP ÁN ĐÚNG - C", "Answer: d", "Chọn B". */
const ANSWER_LINE =
  /^\s*(?:đáp\s*án(?:\s*đúng)?|dap\s*an|đ\/a|answer|ans|chọn|chon)\s*[:：=\-–]?\s*\(?([A-F])\b\)?/iu;
/** Dòng giải thích: "Giải thích: …", "GIẢI THÍCH - …", "Lời giải: …", "Explanation: …". */
const EXPLAIN_LINE =
  /^\s*(?:giải\s*thích|giai\s*thich|lời\s*giải|loi\s*giai|explanation|gt)\s*[:：\-–]\s*(.*)$/iu;
/** Tiền tố số câu: "Câu 1:", "Câu 12.", "Question 3)", "Q4 -", "1. ", "2) ". */
const QUESTION_PREFIX =
  /^\s*(?:(?:câu|cau|question|q)\s*\d+\s*[.:)\-–]?\s*|\d+\s*[.):]\s+)/iu;
/** Tiền tố "A." / "B)" lỡ gõ trong ô phương án ở chế độ một dòng. */
const INLINE_OPTION_PREFIX = /^\s*\(?[A-F]\s*[.)]\s+/iu;

// ─── Tiện ích ────────────────────────────────────────────────────────────────

function cleanOption(raw: string): { text: string; starred: boolean } {
  let text = raw.trim();
  let starred = false;
  if (text.startsWith('*')) {
    starred = true;
    text = text.slice(1).trim();
  }
  text = text.replace(INLINE_OPTION_PREFIX, '').trim();
  if (text.startsWith('*')) {
    starred = true;
    text = text.slice(1).trim();
  }
  return { text, starred };
}

function validate(q: Omit<ParsedQuestion, 'errors'>, answerKey: string | null): string[] {
  const errors: string[] = [];
  if (!q.content.trim()) errors.push('Thiếu nội dung câu hỏi');
  if (q.options.length < MIN_OPTIONS) errors.push(`Cần ít nhất ${MIN_OPTIONS} phương án`);
  if (q.options.length > MAX_OPTIONS) errors.push(`Tối đa ${MAX_OPTIONS} phương án (A–F)`);
  if (q.options.some((o) => !o.text)) errors.push('Có phương án bị trống');
  if (answerKey && !q.options.some((o) => o.key === answerKey)) {
    errors.push(`Đáp án ${answerKey} không có trong các phương án`);
  } else {
    const correct = q.options.filter((o) => o.is_correct).length;
    if (correct === 0) errors.push(ERR_NO_ANSWER);
    if (correct > 1) errors.push('Chỉ được một đáp án đúng');
  }
  return errors;
}

function buildOptions(
  texts: { text: string; starred: boolean }[],
  answerKey: string | null,
): ParsedOption[] {
  return texts.map((o, i) => ({
    key: KEYS[i] ?? String(i + 1),
    text: o.text,
    is_correct: answerKey ? KEYS[i] === answerKey : o.starred,
  }));
}

/**
 * Tách một dòng có nhiều phương án thành nhiều dòng:
 *   "Hỏi gì? A. x B. y C. z" → ["Hỏi gì?", "A. x", "B. y", "C. z"]
 * Chỉ tách khi các ký hiệu đi ĐÚNG THỨ TỰ (A rồi B rồi C…) và có ít nhất 2 ký hiệu,
 * để "Vitamin A. …" hay "Nhóm B." đơn lẻ không bị cắt nhầm.
 */
export function splitInlineOptions(line: string): string[] {
  const markers: { index: number; letter: string }[] = [];
  for (const m of line.matchAll(INLINE_MARKER)) {
    markers.push({ index: m.index! + m[1].length, letter: m[3].toUpperCase() });
  }
  if (markers.length < 2) return [line];

  // Chuỗi ký hiệu liên tiếp theo bảng chữ cái, bắt đầu từ ký hiệu đầu dòng (nếu có) hoặc từ "A".
  const startsWithMarker = markers[0].index === line.length - line.trimStart().length;
  let expected = startsWithMarker ? markers[0].letter : 'A';
  const chain: number[] = [];
  for (const mk of markers) {
    if (mk.letter === expected) {
      chain.push(mk.index);
      expected = KEYS[KEYS.indexOf(expected) + 1] ?? '';
    }
  }
  if (chain.length < 2) return [line];

  const parts: string[] = [];
  const head = line.slice(0, chain[0]).trim();
  if (head) parts.push(head);
  chain.forEach((start, i) => {
    parts.push(line.slice(start, chain[i + 1] ?? line.length).trim());
  });
  return parts;
}

export function detectSeparator(text: string): ConcreteSeparator {
  if (text.includes('\t')) return '\t';
  if (text.includes('|')) return '|';
  if (text.includes('//')) return '//';
  return ';';
}

/**
 * Tự nhận diện cách viết:
 *  - "Một dòng một câu" khi phần lớn (≥ 60%) dòng có từ 3 dấu phân cách trở lên
 *    (đủ cho: câu hỏi + 2 phương án + đáp án). Code thường chỉ có 0–2 dấu `;` hay `//`
 *    mỗi dòng nên không bị nhận nhầm.
 *  - Ngược lại là "dạng đề thi".
 */
export function chooseMode(text: string): { mode: 'line' | 'block'; separator: ConcreteSeparator | null } {
  const lines = text.split(/\r?\n/u).filter((l) => l.trim());
  if (lines.length === 0) return { mode: 'line', separator: null };
  for (const sep of ['\t', '|', '//', ';'] as ConcreteSeparator[]) {
    const rich = lines.filter((l) => l.split(sep).length - 1 >= 3).length;
    if (rich / lines.length >= 0.6) return { mode: 'line', separator: sep };
  }
  return { mode: 'block', separator: null };
}

// ─── Chế độ một dòng một câu ─────────────────────────────────────────────────

function parseLineMode(text: string, separator: ConcreteSeparator): ParsedQuestion[] {
  const result: ParsedQuestion[] = [];
  text.split(/\r?\n/u).forEach((rawLine, idx) => {
    if (!rawLine.trim()) return;
    const fields = rawLine.split(separator).map((f) => f.trim());
    while (fields.length > 1 && fields[fields.length - 1] === '') fields.pop();

    const content = fields[0].replace(QUESTION_PREFIX, '').trim();
    // Cột đáp án: chữ cái đơn lẻ, tìm từ cuối về để không nhầm với phương án tên "C".
    let answerIdx = -1;
    for (let i = fields.length - 1; i >= 1 + MIN_OPTIONS; i--) {
      if (ANSWER_FIELD.test(fields[i])) {
        answerIdx = i;
        break;
      }
    }

    let optionFields = fields.slice(1);
    let answerKey: string | null = null;
    let explanation = '';
    if (answerIdx > 0) {
      optionFields = fields.slice(1, answerIdx);
      answerKey = fields[answerIdx].match(ANSWER_FIELD)![1].toUpperCase();
      explanation = fields
        .slice(answerIdx + 1)
        .join(` ${separator === '\t' ? '' : separator} `)
        .replace(/\s+/gu, ' ')
        .trim();
    }

    const options = buildOptions(optionFields.map(cleanOption), answerKey);
    const q = { line: idx + 1, content, options, explanation };
    result.push({ ...q, errors: validate(q, answerKey) });
  });
  return result;
}

// ─── Dạng đề thi ─────────────────────────────────────────────────────────────

interface Draft {
  line: number;
  contentLines: string[];
  options: { text: string; starred: boolean }[];
  answerKey: string | null;
  explanationLines: string[];
  /** Phần đang ghi tiếp khi gặp dòng không có tiền tố. */
  section: 'content' | 'options' | 'explanation';
}

function parseBlockMode(text: string): ParsedQuestion[] {
  // Bước 1: tách các dòng có nhiều phương án, giữ số dòng gốc để báo lỗi.
  // Giữ nguyên thụt lề (chỉ cắt cuối dòng) để đoạn code trong câu hỏi không bị vỡ.
  const lines: { text: string; lineNo: number }[] = [];
  text.split(/\r?\n/u).forEach((raw, idx) => {
    const trimmedEnd = raw.replace(/\s+$/u, '');
    for (const part of splitInlineOptions(trimmedEnd)) {
      lines.push({ text: part, lineNo: idx + 1 });
    }
  });

  /** Dòng không rỗng kế tiếp có phải phương án "A." không (để nhận ra câu mới không đánh số). */
  const nextIsFirstOption = (from: number): boolean => {
    for (let j = from + 1; j < lines.length; j++) {
      const l = lines[j].text.trim();
      if (!l) continue;
      const m = l.match(OPTION_LINE);
      return Boolean(m && m[2].toUpperCase() === 'A');
    }
    return false;
  };

  const drafts: Draft[] = [];
  let cur: Draft | null = null;
  const start = (lineNo: number, firstLine: string): Draft => {
    const d: Draft = {
      line: lineNo,
      contentLines: [firstLine],
      options: [],
      answerKey: null,
      explanationLines: [],
      section: 'content',
    };
    drafts.push(d);
    return d;
  };

  lines.forEach(({ text: raw, lineNo }, idx) => {
    const line = raw.trim();
    if (!line) {
      // Giữ dòng trống bên trong nội dung (ví dụ giữa các đoạn code).
      if (cur && cur.section === 'content') cur.contentLines.push('');
      return;
    }

    // Bước 2: phân loại từng dòng.
    const answer = line.match(ANSWER_LINE);
    if (answer && cur) {
      cur.answerKey = answer[1].toUpperCase();
      // "Đáp án: B. Giải thích: …" trên cùng một dòng
      const rest = line.slice(answer[0].length).replace(/^[\s.,;:\-–]+/u, '');
      const exp = rest.match(EXPLAIN_LINE);
      if (exp) {
        cur.explanationLines.push(exp[1]);
        cur.section = 'explanation';
      }
      return;
    }
    const exp = line.match(EXPLAIN_LINE);
    if (exp && cur) {
      // "Giải thích: … Đáp án: B" — đáp án nằm cuối phần giải thích
      const tail = exp[1].match(/(?:đáp\s*án(?:\s*đúng)?|answer)\s*[:：=\-–]?\s*\(?([A-F])\b\)?\.?\s*$/iu);
      if (tail && !cur.answerKey) cur.answerKey = tail[1].toUpperCase();
      cur.explanationLines.push(tail ? exp[1].slice(0, tail.index).trim() : exp[1]);
      cur.section = 'explanation';
      return;
    }
    const opt = line.match(OPTION_LINE);
    if (opt && cur && cur.section !== 'explanation') {
      if (opt[2].toUpperCase() === KEYS[cur.options.length]) {
        cur.options.push({ text: opt[4].trim(), starred: Boolean(opt[1] || opt[3]) });
        cur.section = 'options';
        return;
      }
    }

    // Bước 3: dòng thường. Bắt đầu câu mới khi:
    //  - chưa có câu nào; hoặc
    //  - dòng có tiền tố "Câu n" / "n." và câu hiện tại đã có phương án hoặc giải thích; hoặc
    //  - câu hiện tại đã có phương án và dòng kế tiếp là "A." (câu mới không đánh số).
    // Ngược lại dòng được nối vào phần đang viết (nội dung / phương án / giải thích).
    const hasPrefix = /^\s*(?:câu|cau|question|q)\s*\d+/iu.test(line) || QUESTION_PREFIX.test(line);
    const curDone = cur !== null && (cur.options.length > 0 || cur.section === 'explanation');
    if (!cur || (hasPrefix && curDone) || (cur.options.length > 0 && nextIsFirstOption(idx))) {
      cur = start(lineNo, line.replace(QUESTION_PREFIX, '').trim());
      return;
    }
    if (cur.section === 'explanation') cur.explanationLines.push(line);
    else if (cur.section === 'options') cur.options[cur.options.length - 1].text += ` ${line}`;
    else cur.contentLines.push(raw); // giữ thụt lề cho code
  });

  return drafts.map((d) => {
    const q = {
      line: d.line,
      content: d.contentLines.join('\n').replace(/\n{3,}/gu, '\n\n').trim(),
      options: buildOptions(d.options, d.answerKey),
      explanation: d.explanationLines.join('\n').trim(),
    };
    return { ...q, errors: validate(q, d.answerKey) };
  });
}

// ─── API ─────────────────────────────────────────────────────────────────────

export function parseBulkQuestions(text: string, separator: BulkSeparator = 'auto'): BulkParseResult {
  if (!text.trim()) return { mode: 'line', separator: null, questions: [] };
  if (separator !== 'auto') {
    return { mode: 'line', separator, questions: parseLineMode(text, separator) };
  }
  const chosen = chooseMode(text);
  if (chosen.mode === 'line' && chosen.separator) {
    return { mode: 'line', separator: chosen.separator, questions: parseLineMode(text, chosen.separator) };
  }
  return { mode: 'block', separator: null, questions: parseBlockMode(text) };
}

/** Đặt (hoặc đổi) đáp án đúng cho một câu đã đọc — dùng khi người dùng bấm chọn ở bản xem trước. */
export function withAnswer(q: ParsedQuestion, key: string): ParsedQuestion {
  const options = q.options.map((o) => ({ ...o, is_correct: o.key === key }));
  const base = { line: q.line, content: q.content, options, explanation: q.explanation };
  return { ...base, errors: validate(base, key) };
}
