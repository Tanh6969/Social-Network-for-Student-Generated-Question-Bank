import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Bot, Flag, Trophy } from 'lucide-react';
import { LeaderboardPanel } from '../../../games/components/LeaderboardPanel';
import { ErrorReviewPanel } from './ErrorReviewPanel';
import {
  GAME_TILES,
  type GameId,
} from '../../../games/components/GameSelectorBar';

/** Vai trò của giảng viên trong từng trò chơi, đúng theo những gì Swagger cung cấp. */
const GAME_GUIDE = [
  {
    game: 'Game 1',
    name: 'Số sinh viên nộp câu hỏi ngày mai',
    play: 'Sinh viên đoán theo lớp học phần, chốt 22:00 mỗi ngày',
    score: 'Hệ thống tự đối chiếu số người nộp thực tế',
  },
  {
    game: 'Game 2',
    name: 'Số câu được chọn vào ngân hàng',
    play: 'Tác giả đoán cho bộ của mình (tách câu AI / tự làm)',
    score: 'Tự tính từ các câu giảng viên chọn khi xem xét bộ câu hỏi',
  },
  {
    game: 'Game 3',
    name: 'Mức tự tin của tác giả',
    play: 'Tác giả khai báo mức tự tin khi đăng câu hỏi',
    score: 'Hệ thống tự tổng kết',
  },
  {
    game: 'Game 4',
    name: 'Quy mô ngân hàng cuối kỳ',
    play: 'Sinh viên đoán một lần cho mỗi môn',
    score: 'Tổng kết Top 3 khi Quản trị viên chốt sổ học kỳ',
  },
  {
    game: 'Game 5',
    name: 'Báo lỗi câu hỏi',
    play: 'Sinh viên báo lỗi khi luyện tập',
    score: 'Giảng viên xác nhận hoặc bác bỏ từng phiếu ở mục Game 5',
  },
  {
    game: 'Game 6',
    name: 'Nhận diện câu do AI tạo',
    play: 'Phiên Thứ 7 hằng tuần, 7 câu',
    score: 'Hệ thống đối chiếu với nguồn gốc tác giả đã khai báo',
  },
];

/** Trò chơi không cần giảng viên thao tác: hiện cách chơi và cách hệ thống chấm. */
function GameInfoPanel({ id }: { id: GameId }) {
  const tile = GAME_TILES.find((g) => g.id === id)!;
  const guide = GAME_GUIDE[id - 1];
  return (
    <section className="space-y-3 rounded-lg bg-fb-card p-5 shadow-fb-card">
      <h2 className="flex items-center gap-2 text-lg font-bold text-fb-text">
        <tile.icon className="h-5 w-5 text-fb-blue" />
        Game {id} · {guide.name}
      </h2>
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-lg bg-fb-input p-3">
          <dt className="font-semibold text-fb-text">Sinh viên chơi thế nào</dt>
          <dd className="mt-1 text-fb-text-2">{guide.play}</dd>
        </div>
        <div className="rounded-lg bg-fb-input p-3">
          <dt className="font-semibold text-fb-text">Chấm điểm</dt>
          <dd className="mt-1 text-fb-text-2">{guide.score}</dd>
        </div>
      </dl>
      <p className="flex items-start gap-2 rounded-lg border border-fb-blue/30 bg-fb-blue-soft p-3 text-sm text-fb-blue">
        <Bot className="mt-0.5 h-4 w-4 shrink-0" />
        Trò chơi này do hệ thống tự chấm, giảng viên không cần thao tác. Kết quả
        của sinh viên được cộng vào bảng xếp hạng.
      </p>
    </section>
  );
}

type HubView = GameId | 'LEADERBOARD';

/**
 * Trò chơi phía giảng viên. Bố cục giống các trang Bạn bè / Ngân hàng đề:
 * panel trắng bên trái liệt kê 6 game + bảng xếp hạng, nội dung bên phải.
 * Theo Swagger, giảng viên chỉ trực tiếp thẩm định Game 5; các game khác do hệ thống tự chấm.
 */
export const LecturerGameHub: React.FC = () => {
  const [searchParams] = useSearchParams();
  // Mở từ thông báo: /games?game=5&question=<id>
  const linkedGame = Number(searchParams.get('game'));
  const linkedQuestion = Number(searchParams.get('question')) || null;
  const [view, setView] = useState<HubView>(
    linkedGame >= 1 && linkedGame <= 6 ? (linkedGame as GameId) : 5,
  );
  useEffect(() => {
    if (linkedQuestion) setView(5);
  }, [linkedQuestion]);

  const items: {
    id: HubView;
    icon: React.ElementType;
    title: string;
    sub: string;
    tag?: string;
  }[] = [
    ...GAME_TILES.map((g) => ({
      id: g.id as HubView,
      icon: g.icon,
      title: g.title,
      sub: `Game ${g.id} · ${g.id === 5 ? 'Giảng viên thẩm định' : 'Hệ thống tự chấm'}`,
      tag: g.id === 5 ? 'Cần bạn' : undefined,
    })),
    {
      id: 'LEADERBOARD',
      icon: Trophy,
      title: 'Bảng xếp hạng',
      sub: 'Điểm cống hiến của sinh viên',
    },
  ];

  return (
    <div className="w-full flex flex-col lg:flex-row items-start">
      <aside className="scrollbar-hover w-full lg:w-[320px] xl:w-[360px] shrink-0 select-none bg-fb-card shadow-fb-card lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] lg:overflow-y-auto p-3 lg:p-2">
        <div className="hidden lg:block mx-2 pt-2 pb-3 mb-2 border-b border-fb-divider">
          <h1 className="text-2xl font-bold text-fb-text">Trò chơi</h1>
          <p className="text-sm text-fb-text-2 mt-1 leading-relaxed">
            Bạn thẩm định báo lỗi ở Game 5; các trò chơi khác do hệ thống tự
            chấm.
          </p>
        </div>

        <nav
          aria-label="Danh sách trò chơi"
          className="flex lg:flex-col gap-1.5 lg:gap-0.5 overflow-x-auto [scrollbar-width:none]"
        >
          {items.map(({ id, icon: Icon, title, sub, tag }) => {
            const isActive = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`shrink-0 lg:w-full flex items-center gap-2 lg:gap-3 p-1.5 pr-3 lg:p-2 rounded-full lg:rounded-lg text-left transition ${
                  isActive
                    ? 'bg-fb-blue-soft lg:bg-fb-hover'
                    : 'hover:bg-fb-hover'
                }`}
              >
                <span
                  className={`w-7 h-7 lg:w-9 lg:h-9 rounded-full flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-fb-blue text-white'
                      : 'bg-fb-btn text-fb-text'
                  }`}
                >
                  <Icon className="w-4 h-4 lg:w-5 lg:h-5" />
                </span>
                <span className="lg:flex-1 min-w-0">
                  <span className="block text-sm lg:text-body font-semibold text-fb-text whitespace-nowrap lg:truncate">
                    {title}
                  </span>
                  <span className="hidden lg:block text-[13px] text-fb-text-2 truncate">
                    {sub}
                  </span>
                </span>
                {tag && (
                  <span className="hidden lg:inline-flex shrink-0 rounded-full bg-fb-blue-soft px-2 py-0.5 text-xs font-semibold text-fb-blue">
                    {tag}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="flex-1 min-w-0 w-full max-w-[1200px] px-3 sm:px-6 lg:px-8 py-4 space-y-4">
        {view === 'LEADERBOARD' ? (
          <LeaderboardPanel />
        ) : view === 5 ? (
          <>
            <div>
              <h2 className="flex items-center gap-2 text-xl font-bold text-fb-text">
                <Flag className="h-5 w-5 text-fb-danger" /> Săn lỗi câu hỏi
              </h2>
              <p className="text-sm text-fb-text-2 mt-0.5">
                Game 5 · Thẩm định các báo lỗi sinh viên gửi khi luyện tập
              </p>
            </div>
            <ErrorReviewPanel initialQuestionId={linkedQuestion} />
          </>
        ) : (
          <GameInfoPanel id={view} />
        )}
      </main>
    </div>
  );
};
