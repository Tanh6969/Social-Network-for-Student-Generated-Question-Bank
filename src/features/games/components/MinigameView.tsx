import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Award, Crown, Flame, Gamepad2, History, Trophy } from 'lucide-react';
import { useApp } from '../../demo/context/AppContext';
import { AvatarWithFrame } from '../../../shared/components/AvatarWithFrame';
import { errorMessage, isApiSession } from '../../../api';
import type {
  CheckInStatusResponse,
  GamePredictionResponse,
  LeaderboardEntryDto,
  MyRankDto,
  UserBadgeResponseDto,
} from '../../../api/games';
import { LecturerGameHub } from '../../lecturer/components/games/LecturerGameHub';
import { demoProfileIdForUser } from '../demoGameStore';
import { gamesGateway } from '../gamesGateway';
import { LeaderboardPanel } from './LeaderboardPanel';
import { PredictionHistory } from './PredictionHistory';
import { StudentGameCenter } from './StudentGameCenter';
import {
  CardListSkeleton,
  SkeletonRows,
} from '../../../shared/components/Skeleton';

type StudentMenu = 'CENTER' | 'LEADERBOARD' | 'BADGES' | 'HISTORY';

const MENU: { id: StudentMenu; label: string; icon: React.ElementType }[] = [
  { id: 'CENTER', label: 'Trung tâm trò chơi', icon: Gamepad2 },
  { id: 'LEADERBOARD', label: 'Bảng xếp hạng', icon: Trophy },
  { id: 'BADGES', label: 'Huy hiệu của tôi', icon: Award },
  { id: 'HISTORY', label: 'Lịch sử dự đoán', icon: History },
];

function BadgesPanel({
  badges,
  error,
}: {
  badges: UserBadgeResponseDto[] | null;
  error: string | null;
}) {
  return (
    <div className="space-y-3">
      <h2 className="flex items-center gap-2 font-bold text-fb-text">
        <Award className="h-5 w-5 text-fb-warning" /> Huy hiệu của tôi
      </h2>
      {error && <p className="text-sm text-fb-danger">{error}</p>}
      {!badges && !error && (
        <SkeletonRows count={3} label="Đang tải huy hiệu…" />
      )}
      {badges?.length === 0 && (
        <p className="rounded-lg bg-fb-card p-8 text-center text-sm text-fb-text-2 shadow-fb-card">
          Bạn chưa có huy hiệu nào.
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {badges?.map((b) => (
          <article
            key={b.badge_id}
            className="flex items-start gap-3 rounded-lg bg-fb-card p-4 shadow-fb-card"
          >
            {b.icon_url ? (
              <img
                src={b.icon_url}
                alt=""
                className="h-10 w-10 rounded-lg object-cover"
              />
            ) : (
              <span className="rounded-lg bg-fb-warning-soft p-2.5 text-fb-warning">
                <Award className="h-5 w-5" />
              </span>
            )}
            <div>
              <h3 className="font-semibold text-fb-text">
                {b.name}
                {b.badge_tier && (
                  <span className="ml-2 text-xs text-fb-text-3">
                    {b.badge_tier}
                  </span>
                )}
              </h3>
              <p className="text-sm text-fb-text-2">{b.description}</p>
              {b.earned_at && (
                <p className="text-xs text-fb-text-3">
                  Đạt ngày {new Date(b.earned_at).toLocaleDateString('vi-VN')}
                </p>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/**
 * Trò chơi học tập. Sinh viên: điểm danh, Game 1/2/4/6, hướng dẫn Game 3/5,
 * bảng xếp hạng, huy hiệu, lịch sử. Giảng viên: LecturerGameHub.
 */
export const MinigameView: React.FC = () => {
  const { role, currentUser, setViewingUserId, setActiveTab, showToast } =
    useApp();
  const [searchParams] = useSearchParams();
  const subtabParam = searchParams.get('subtab') || searchParams.get('tab');
  const [menu, setMenu] = useState<StudentMenu>(
    subtabParam?.toLowerCase() === 'leaderboard' ? 'LEADERBOARD' : 'CENTER',
  );

  useEffect(() => {
    const sub = searchParams.get('subtab') || searchParams.get('tab');
    if (sub?.toLowerCase() === 'leaderboard') {
      setMenu('LEADERBOARD');
    }
  }, [searchParams]);
  const [predictions, setPredictions] = useState<
    GamePredictionResponse[] | null
  >(null);
  const [predictionsError, setPredictionsError] = useState<string | null>(null);
  const [badges, setBadges] = useState<UserBadgeResponseDto[] | null>(null);
  const [badgesError, setBadgesError] = useState<string | null>(null);
  const [myRank, setMyRank] = useState<MyRankDto | null>(null);
  const [checkIn, setCheckIn] = useState<CheckInStatusResponse | null>(null);
  const isStudent = role !== 'LECTURER';

  const loadPredictions = useCallback(() => {
    gamesGateway
      .getMyPredictions()
      .then((list) => {
        setPredictions(list);
        setPredictionsError(null);
      })
      .catch((err: unknown) => {
        setPredictions([]);
        setPredictionsError(
          errorMessage(err, 'Không tải được lịch sử dự đoán.'),
        );
      });
  }, []);

  useEffect(() => {
    if (!isStudent) return;
    loadPredictions();
    gamesGateway
      .getMyBadges()
      .then(setBadges)
      .catch((err: unknown) =>
        setBadgesError(errorMessage(err, 'Không tải được huy hiệu.')),
      );
    gamesGateway
      .getLeaderboard({ period: 'SEMESTER', limit: 1 })
      .then((res) => setMyRank(res.my_rank ?? null))
      .catch(() => setMyRank(null));
    gamesGateway
      .getCheckInStatus()
      .then(setCheckIn)
      .catch(() => setCheckIn(null));
  }, [isStudent, loadPredictions]);

  if (!isStudent) {
    return <LecturerGameHub />;
  }

  // Mở hồ sơ từ bảng xếp hạng: demo ánh xạ sang người dùng mẫu; phiên thật chỉ
  // mở được hồ sơ của chính mình (chưa có dữ liệu hồ sơ người khác trên giao diện).
  const canOpenEntry = (e: LeaderboardEntryDto) =>
    Boolean(e.is_current_user) ||
    (!isApiSession() && demoProfileIdForUser(e.user_id) !== null);
  const openEntry = (e: LeaderboardEntryDto) => {
    setViewingUserId(
      e.is_current_user ? null : demoProfileIdForUser(e.user_id),
    );
    setActiveTab('profile');
  };

  return (
    <div className="w-full flex flex-col lg:flex-row items-start">
      {/* Cột trái cùng kiểu trang Bạn bè / Đề xuất: panel trắng sát mép, cao hết màn hình */}
      <aside className="scrollbar-hover w-full lg:w-[320px] xl:w-[360px] shrink-0 select-none bg-fb-card shadow-fb-card lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] lg:overflow-y-auto p-3 lg:p-2">
        <h1 className="hidden lg:block px-2 pt-2 pb-3 text-2xl font-bold text-fb-text">
          Trò chơi
        </h1>

        {/* Tóm tắt cá nhân */}
        <div className="lg:mx-2 mb-2 rounded-lg bg-fb-input p-3">
          <div className="flex items-center gap-3">
            <AvatarWithFrame user={currentUser} size="md" />
            <div className="min-w-0">
              <p className="truncate text-body font-semibold text-fb-text">
                {currentUser.name}
              </p>
              <p className="flex items-center gap-1.5 text-[13px] text-fb-text-2">
                <Crown className="h-3.5 w-3.5 text-fb-blue" />
                {myRank?.rank ? `Hạng #${myRank.rank} học kỳ` : 'Chưa có hạng'}
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div>
              <span className="block text-lg font-bold text-fb-blue">
                {myRank?.total_points ?? 0}
              </span>
              <span className="text-xs text-fb-text-2">Điểm</span>
            </div>
            <div>
              <span className="flex items-center justify-center gap-1 text-lg font-bold text-fb-warning">
                <Flame className="h-4 w-4" />
                {checkIn?.current_streak ?? 0}
              </span>
              <span className="text-xs text-fb-text-2">Ngày liên tiếp</span>
            </div>
            <div>
              <span className="block text-lg font-bold text-fb-text">
                {badges?.length ?? 0}
              </span>
              <span className="text-xs text-fb-text-2">Huy hiệu</span>
            </div>
          </div>
        </div>

        <nav
          aria-label="Mục trò chơi"
          className="flex lg:flex-col gap-1.5 lg:gap-0.5 overflow-x-auto [scrollbar-width:none]"
        >
          {MENU.map(({ id, label, icon: Icon }) => {
            const isActive = menu === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMenu(id)}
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
                <span className="lg:flex-1 text-sm lg:text-body font-semibold text-fb-text whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="w-full min-w-0 flex-1 max-w-[1560px] px-3 sm:px-6 lg:px-8 py-4">
        {menu === 'CENTER' &&
          (predictions === null ? (
            <CardListSkeleton count={3} withAction={false} />
          ) : (
            <StudentGameCenter
              predictions={predictions}
              onPredicted={loadPredictions}
              showToast={showToast}
              onCheckInChanged={setCheckIn}
              onOpenPropose={() => setActiveTab('propose')}
              onOpenMyQuestionSets={() => {
                setViewingUserId(null);
                setActiveTab('bank');
              }}
            />
          ))}
        {menu === 'LEADERBOARD' && (
          <LeaderboardPanel
            onOpenEntry={openEntry}
            canOpenEntry={canOpenEntry}
          />
        )}
        {menu === 'BADGES' && (
          <BadgesPanel badges={badges} error={badgesError} />
        )}
        {menu === 'HISTORY' && (
          <PredictionHistory
            predictions={predictions}
            error={predictionsError}
          />
        )}
      </main>
    </div>
  );
};
