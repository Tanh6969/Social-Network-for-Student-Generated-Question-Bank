import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  X,
} from 'lucide-react';
import {
  ERR_NO_ANSWER,
  parseBulkQuestions,
  withAnswer,
  type BulkSeparator,
  type ParsedQuestion,
} from '../bulkQuestionParser';

export interface BulkImportOptions {
  replace: boolean;
  llmGenerated: boolean;
}

interface BulkImportModalProps {
  onClose: () => void;
  onImport: (questions: ParsedQuestion[], options: BulkImportOptions) => void;
}

const SEPARATORS: { value: BulkSeparator; label: string }[] = [
  { value: 'auto', label: 'Tự nhận diện' },
  { value: '|', label: 'Dấu |' },
  { value: '//', label: 'Dấu //' },
  { value: ';', label: 'Dấu ;' },
  { value: '\t', label: 'Tab (dán từ Excel)' },
];

const LINE_EXAMPLE = [
  'Cờ nào khởi tạo bắt tay 3 bước trong TCP? | SYN | ACK | FIN | RST | A | Bên khởi tạo gửi SYN = 1',
  'HTTP mặc định dùng cổng nào? | 21 | 80 | 443 | 8080 | B',
  'Thủ đô của Pháp? | Lyon | *Paris | Nice',
].join('\n');

const BLOCK_EXAMPLE = [
  'Câu 1: Giao thức nào hoạt động ở tầng Giao vận?',
  'A. IP',
  'B. TCP',
  'C. HTTP',
  'D. ARP',
  'Đáp án: B',
  'Giải thích: TCP và UDP thuộc tầng Giao vận.',
].join('\n');

const SEP_NAME: Record<string, string> = {
  '|': 'dấu |',
  '//': 'dấu //',
  ';': 'dấu ;',
  '\t': 'Tab',
};

export const BulkImportModal: React.FC<BulkImportModalProps> = ({
  onClose,
  onImport,
}) => {
  const [text, setText] = useState('');
  const [separator, setSeparator] = useState<BulkSeparator>('auto');
  const [replace, setReplace] = useState(false);
  const [llmGenerated, setLlmGenerated] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  /** Đáp án người dùng bấm chọn ở bản xem trước, theo "dòng + nội dung" để sửa chữ chỗ khác không mất. */
  const [picked, setPicked] = useState<Record<string, string>>({});

  const result = useMemo(
    () => parseBulkQuestions(text, separator),
    [text, separator],
  );
  const pickKey = (q: ParsedQuestion) => `${q.line}|${q.content}`;
  const questions = result.questions.map((q) =>
    picked[pickKey(q)] ? withAnswer(q, picked[pickKey(q)]) : q,
  );
  const valid = questions.filter((q) => q.errors.length === 0);
  const invalid = questions.length - valid.length;
  const missingAnswer = questions.filter((q) =>
    q.errors.includes(ERR_NO_ANSWER),
  ).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const modeLabel = !text.trim()
    ? null
    : result.mode === 'block'
      ? 'Đang đọc theo dạng khối (A. / B. / Đáp án:)'
      : `Đang đọc mỗi dòng một câu, ngăn bằng ${SEP_NAME[result.separator ?? '|']}`;

  return (
    <div
      className="fixed inset-0 z-[250] flex items-center justify-center p-3 sm:p-4 bg-black/60"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-import-title"
        className="bg-fb-card rounded-lg shadow-2xl w-full max-w-6xl max-h-[92vh] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-fb-divider flex items-center justify-between">
          <div>
            <h3
              id="bulk-import-title"
              className="text-xl font-bold text-fb-text"
            >
              Nhập nhanh nhiều câu hỏi
            </h3>
            <p className="text-sm text-fb-text-2">
              Dán hoặc gõ cả danh sách câu hỏi, xem trước rồi thêm vào phiên.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-9 h-9 rounded-full bg-fb-btn hover:bg-fb-btn-hover flex items-center justify-center text-fb-text-2 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 overflow-y-auto lg:overflow-hidden">
          {/* Cột trái: nhập liệu */}
          <div className="p-4 flex flex-col gap-3 lg:overflow-y-auto lg:border-r border-fb-divider">
            {/* Hướng dẫn */}
            <div className="rounded-lg border border-fb-divider">
              <button
                type="button"
                onClick={() => setShowGuide((v) => !v)}
                aria-expanded={showGuide}
                className="w-full flex items-center justify-between px-3 py-2 text-body font-semibold text-fb-text cursor-pointer"
              >
                Cách nhập
                <ChevronDown
                  className={`w-4 h-4 text-fb-text-2 transition-transform ${showGuide ? 'rotate-180' : ''}`}
                />
              </button>
              {showGuide && (
                <div className="px-3 pb-3 space-y-3 text-sm text-fb-text-2">
                  <div>
                    <p className="font-semibold text-fb-text">
                      Cách 1 · Mỗi dòng một câu
                    </p>
                    <code className="mt-1 block rounded-md bg-fb-input px-2 py-1.5 text-[13px] text-fb-text">
                      Câu hỏi | A | B | C | D | Đáp án | Giải thích
                    </code>
                    <ul className="mt-1.5 list-disc pl-5 space-y-0.5">
                      <li>
                        Ngăn bằng <b>|</b>, <b>//</b> hoặc <b>;</b>. Dán từ
                        Excel/Google Sheets (mỗi cột một phần) cũng được.
                      </li>
                      <li>
                        Đáp án là một chữ cái A–F. Giải thích có thể bỏ trống.
                      </li>
                      <li>
                        Hoặc bỏ cột đáp án và thêm <b>*</b> trước phương án
                        đúng, ví dụ <code>*Paris</code>.
                      </li>
                      <li>Có thể có 2–6 phương án.</li>
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-fb-text">
                      Cách 2 · Dán nguyên đề (từ Word, PDF…)
                    </p>
                    <pre className="mt-1 whitespace-pre-wrap rounded-md bg-fb-input px-2 py-1.5 text-[13px] text-fb-text font-sans">
                      {BLOCK_EXAMPLE}
                    </pre>
                    <ul className="mt-1.5 list-disc pl-5 space-y-0.5">
                      <li>
                        Phương án ghi <b>A.</b> hoặc <b>A)</b> — mỗi phương án
                        một dòng, hoặc nhiều phương án trên cùng một dòng đều
                        được.
                      </li>
                      <li>Câu hỏi có đoạn code nhiều dòng vẫn giữ nguyên.</li>
                      <li>
                        Dòng <b>Đáp án:</b> và <b>Giải thích:</b> là tùy chọn.
                        Thiếu đáp án thì bấm chọn ở phần xem trước.
                      </li>
                    </ul>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setText(LINE_EXAMPLE)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-fb-btn hover:bg-fb-btn-hover px-2.5 py-1.5 text-sm font-semibold text-fb-text cursor-pointer"
                    >
                      <ClipboardPaste className="w-4 h-4" /> Dùng mẫu cách 1
                    </button>
                    <button
                      type="button"
                      onClick={() => setText(BLOCK_EXAMPLE)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-fb-btn hover:bg-fb-btn-hover px-2.5 py-1.5 text-sm font-semibold text-fb-text cursor-pointer"
                    >
                      <ClipboardPaste className="w-4 h-4" /> Dùng mẫu cách 2
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="bulk-text"
                className="text-body font-semibold text-fb-text"
              >
                Danh sách câu hỏi
              </label>
              <label className="flex items-center gap-2 text-sm text-fb-text-2">
                Phân cách
                <select
                  value={separator}
                  onChange={(e) =>
                    setSeparator(e.target.value as BulkSeparator)
                  }
                  className="h-8 rounded-md border border-fb-divider bg-fb-card px-2 text-sm text-fb-text cursor-pointer"
                >
                  {SEPARATORS.map((s) => (
                    <option key={s.label} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <textarea
              id="bulk-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoFocus
              spellCheck={false}
              placeholder={`${LINE_EXAMPLE}\n\n— hoặc dán nguyên đề có A. / B. / Đáp án: —`}
              className="flex-1 min-h-[260px] w-full resize-y rounded-lg border border-fb-divider bg-fb-inset px-3 py-2 font-mono text-[13px] leading-5 text-fb-text placeholder:text-fb-text-3 focus:outline-hidden focus:ring-2 focus:ring-fb-blue"
            />
            {modeLabel && (
              <p className="text-[13px] text-fb-text-2">{modeLabel}</p>
            )}
          </div>

          {/* Cột phải: xem trước */}
          <div className="p-4 bg-fb-canvas lg:overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <span className="text-body font-semibold text-fb-text">
                Xem trước
              </span>
              {questions.length > 0 && (
                <span className="text-sm text-fb-text-2">
                  <span className="font-semibold text-fb-success">
                    {valid.length} hợp lệ
                  </span>
                  {invalid > 0 && (
                    <>
                      {' · '}
                      <span className="font-semibold text-fb-danger">
                        {invalid} cần sửa
                      </span>
                    </>
                  )}
                </span>
              )}
            </div>

            {missingAnswer > 0 && (
              <p className="mb-3 rounded-lg bg-fb-blue-soft px-3 py-2 text-sm text-fb-blue">
                {missingAnswer} câu chưa có đáp án —{' '}
                <b>bấm vào phương án đúng</b> để chọn.
              </p>
            )}
            {questions.length === 0 ? (
              <p className="rounded-lg bg-fb-card p-6 text-center text-sm text-fb-text-2 shadow-fb-card">
                Câu hỏi đọc được sẽ hiện ở đây ngay khi bạn gõ.
              </p>
            ) : (
              <ol className="space-y-2.5">
                {questions.map((q, i) => (
                  <PreviewCard
                    key={`${q.line}-${i}`}
                    q={q}
                    index={i}
                    onPick={(key) =>
                      setPicked((prev) => ({ ...prev, [pickKey(q)]: key }))
                    }
                  />
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-fb-divider flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col gap-1.5 text-sm text-fb-text">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={llmGenerated}
                onChange={(e) => setLlmGenerated(e.target.checked)}
                className="w-4 h-4 accent-fb-blue"
              />
              Các câu này do AI tạo (khai báo trung thực)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={replace}
                onChange={(e) => setReplace(e.target.checked)}
                className="w-4 h-4 accent-fb-blue"
              />
              Thay thế các câu đang soạn (thay vì thêm vào cuối)
            </label>
          </div>
          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-md bg-fb-btn hover:bg-fb-btn-hover text-body font-semibold text-fb-text cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={valid.length === 0}
              onClick={() => onImport(valid, { replace, llmGenerated })}
              className="h-9 px-4 rounded-md bg-fb-blue hover:bg-fb-blue-hover disabled:opacity-50 disabled:cursor-not-allowed text-body font-semibold text-white cursor-pointer"
            >
              {valid.length > 0
                ? `Thêm ${valid.length} câu${invalid > 0 ? ' hợp lệ' : ''}`
                : 'Thêm câu hỏi'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

function PreviewCard({
  q,
  index,
  onPick,
}: {
  q: ParsedQuestion;
  index: number;
  onPick: (key: string) => void;
}) {
  const ok = q.errors.length === 0;
  return (
    <li
      className={`rounded-lg bg-fb-card p-3 shadow-fb-card border-l-4 ${ok ? 'border-fb-success' : 'border-fb-danger'}`}
    >
      <div className="flex items-center justify-between gap-2 text-[13px] text-fb-text-2">
        <span className="font-semibold">
          Câu {index + 1} · dòng {q.line}
        </span>
        {ok ? (
          <CheckCircle2 className="w-4 h-4 text-fb-success" />
        ) : (
          <AlertCircle className="w-4 h-4 text-fb-danger" />
        )}
      </div>
      <p className="mt-1 whitespace-pre-wrap wrap-break-word text-body font-medium text-fb-text">
        {q.content || <span className="text-fb-text-3">(trống)</span>}
      </p>
      {q.options.length > 0 && (
        <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {q.options.map((o) => (
            <li key={o.key}>
              <button
                type="button"
                onClick={() => onPick(o.key)}
                aria-pressed={o.is_correct}
                title="Bấm để chọn làm đáp án đúng"
                className={`w-full h-full text-left rounded-md px-2.5 py-1.5 text-sm transition cursor-pointer ${
                  o.is_correct
                    ? 'bg-fb-success-soft text-fb-success font-semibold ring-1 ring-fb-success/40'
                    : 'bg-fb-input text-fb-text hover:bg-fb-btn-hover'
                }`}
              >
                {o.key}.{' '}
                {o.text || <span className="opacity-60">(trống)</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.explanation && (
        <p className="mt-2 whitespace-pre-wrap text-sm text-fb-text-2">
          <span className="font-semibold text-fb-text">Giải thích:</span>{' '}
          {q.explanation}
        </p>
      )}
      {!ok && (
        <p className="mt-2 text-sm text-fb-danger">{q.errors.join(' · ')}</p>
      )}
    </li>
  );
}
