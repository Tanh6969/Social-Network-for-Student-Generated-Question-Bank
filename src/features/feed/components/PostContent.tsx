import { Fragment, useState, type ReactNode } from 'react';

const PREVIEW_LENGTH = 220;

/**
 * Render markdown inline tối giản cho nội dung bài viết:
 * **đậm**, *nghiêng*, `code` (không hỗ trợ _x_ để khỏi phá tên snake_case). Xuống dòng giữ nguyên nhờ whitespace-pre-wrap.
 * Không dùng dangerouslySetInnerHTML nên không có rủi ro XSS.
 */
const INLINE_PATTERN = /(\*\*[^*\n]+?\*\*|`[^`\n]+?`|\*[^*\s][^*\n]*?\*)/g;

function renderInline(text: string): ReactNode[] {
  return text.split(INLINE_PATTERN).map((part, index) => {
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={index} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={index}
          className="rounded bg-fb-input px-1 py-0.5 font-mono text-[0.9em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) {
      return <em key={index}>{part.slice(1, -1)}</em>;
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

function truncatePreview(content: string): string {
  const cut = content
    .slice(0, PREVIEW_LENGTH)
    .replace(/\s+\S*$/u, '')
    .trimEnd();
  // Cắt ngang một cặp ** thì bỏ dấu ** mở còn lẻ để không hiện ký tự thô.
  const markers = cut.match(/\*\*/g)?.length ?? 0;
  if (markers % 2 === 0) return cut;
  const last = cut.lastIndexOf('**');
  return cut.slice(0, last) + cut.slice(last + 2);
}

export function PostContent({
  content,
  compact = false,
}: {
  content: string;
  compact?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const isLong = compact && content.length > PREVIEW_LENGTH;
  const preview = isLong ? truncatePreview(content) : content;
  const showPreview = isLong && !expanded;

  return (
    <div className="text-body text-fb-text">
      <p className="whitespace-pre-wrap wrap-break-word">
        {renderInline(showPreview ? preview : content)}
        {showPreview && '… '}
        {isLong && (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            className={`font-semibold text-fb-text hover:underline cursor-pointer ${
              expanded ? 'block mt-1' : 'inline'
            }`}
          >
            {expanded ? 'Ẩn bớt' : 'Xem thêm'}
          </button>
        )}
      </p>
    </div>
  );
}
