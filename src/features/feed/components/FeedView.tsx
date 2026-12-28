import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useApp } from '../../demo/context/AppContext';
import { AvatarWithFrame } from '../../../shared/components/AvatarWithFrame';
import { UserName } from '../../../shared/components/UserName';
import { PostContent } from './PostContent';
import { PostMediaGallery } from './PostMediaGallery';
import { PostDocuments } from './PostDocuments';
import { PostShareButton } from './PostShareButton';
import { PostComposerCard } from './PostComposerCard';
import { StudentSidebarSections } from './StudentSidebarSections';
import { LecturerSidebarSections } from './LecturerSidebarSections';
import {
  formatPostTime,
  isPostVisibleToViewer,
  sortFeedPosts,
} from '../postUtils';
import { useFeedPages } from '../useFeedPages';
import {
  Gamepad2,
  Trophy,
  FileCode,
  ThumbsUp,
  MessageCircle,
  MoreHorizontal,
  Bookmark,
  Award,
  Clock,
  CheckCircle,
  Send,
  Ban,
} from 'lucide-react';
import { PostListSkeleton } from '../../../shared/components/Skeleton';
import { gamesApi, type Game6ActiveSessionResponse, type LeaderboardResponse } from '../../../api/games';

export const FeedView: React.FC = () => {
  const {
    currentUser,
    sessionKind,
    role,
    posts,
    activePostDetail,
    toggleLikePost,
    deletePost,
    allUsers,
    friendsList,
    friendStatuses,
    getMutualFriendsCount,
    acceptFriendRequest,
    declineFriendRequest,
    blockUser,
    isBlockedEitherWay,
    filterVisibleComments,
    openPostComposer,
    setActiveTab,
    setActivePostDetail,
    openPostMedia,
    minigames,
    leaderboard,
    setViewingUserId,
    showToast,
    openReportModal,
    isFeedLoading,
    feedError,
    newFeedCount,
    reloadFeed,
    apiFeedHasMore,
    isFeedLoadingMore,
    loadMoreFeed,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const unavailablePost =
    new URLSearchParams(location.search).has('post') && !activePostDetail;

  const [activeMenuPostId, setActiveMenuPostId] = useState<string | null>(null);
  const [apiLeaderboard, setApiLeaderboard] = useState<LeaderboardResponse | null>(null);
  const [apiActiveGame, setApiActiveGame] = useState<Game6ActiveSessionResponse | null>(null);
  const feedSentinelRef = useRef<HTMLDivElement>(null);

  const friendIds = new Set(friendsList.map((f) => f.id));
  useEffect(() => {
    if (sessionKind !== 'api') return;
    let cancelled = false;
    void gamesApi.getLeaderboard({ period: 'SEMESTER', limit: 3 })
      .then((result) => { if (!cancelled) setApiLeaderboard(result); })
      .catch(() => { if (!cancelled) setApiLeaderboard(null); });
    void gamesApi.getGame6ActiveSession()
      .then((result) => { if (!cancelled) setApiActiveGame(result); })
      .catch(() => { if (!cancelled) setApiActiveGame(null); });
    return () => { cancelled = true; };
  }, [sessionKind]);
  const incomingRequests = allUsers.filter(
    (u) =>
      friendStatuses[u.id] === 'REQUEST_RECEIVED' && !isBlockedEitherWay(u.id),
  );
  const visiblePosts = posts.filter(
    (post) =>
      !isBlockedEitherWay(post.author.id) &&
      isPostVisibleToViewer(post, currentUser.id, friendIds),
  );
  const orderedPosts = sortFeedPosts(visiblePosts, currentUser.id, friendIds);
  const feedPages = useFeedPages(orderedPosts, feedSentinelRef);
  useEffect(() => {
    if (sessionKind !== 'api' || feedPages.hasMore || !apiFeedHasMore || isFeedLoadingMore) return;
    const onScroll = () => {
      if (window.scrollY <= 0) return;
      const sentinel = feedSentinelRef.current;
      if (sentinel && sentinel.getBoundingClientRect().top <= window.innerHeight + 100)
        void loadMoreFeed();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [sessionKind, feedPages.hasMore, apiFeedHasMore, isFeedLoadingMore, loadMoreFeed]);
  const myRank = sessionKind === 'api'
    ? apiLeaderboard?.my_rank?.rank
    : leaderboard.find((l) => l.user.id === currentUser.id)?.rank;

  return (
    <div className="w-full max-w-[1920px] mx-auto px-2 sm:px-4 lg:px-6 xl:px-8 py-4 flex justify-between items-start gap-4 xl:gap-6">
      {/* ================= CỘT TRÁI (sticky sát lề trái) ================= */}
      <aside className="scrollbar-hover hidden lg:block w-[280px] xl:w-[300px] 2xl:w-[320px] shrink-0 sticky top-18 h-[calc(100vh-5rem)] overflow-y-auto space-y-2 pr-2 select-none">
        {/* User Quick Info */}
        <div
          onClick={() => {
            setViewingUserId(currentUser.id);
            setActiveTab('profile');
          }}
          className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-fb-btn-hover/60 cursor-pointer transition text-fb-text"
        >
          <AvatarWithFrame user={currentUser} size="md" />
          <div className="min-w-0">
            <h3 className="font-semibold text-[15px] text-fb-text truncate">
              {currentUser.name}
            </h3>
            <p className="text-[13px] text-fb-text-2 truncate">
              {currentUser.classOrTitle}
            </p>
            {role !== 'LECTURER' && (
              <p className="flex items-center gap-1 text-[13px] font-semibold text-fb-warning truncate">
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                {currentUser.points.toLocaleString('vi-VN')} điểm
                {myRank != null && myRank > 0 && <> · Hạng #{myRank}</>}
              </p>
            )}
          </div>
        </div>

        {/* Shortcuts list - Tối giản & đồng bộ màu sắc */}
        <div className="space-y-0.5 text-[15px] font-medium text-fb-text">
          {role === 'LECTURER' ? (
            // Giảng viên: các trang chức năng đã có trên header, sidebar chỉ hiện dữ liệu cá nhân
            <LecturerSidebarSections />
          ) : (
            // Sinh viên: chỉ hiện nội dung cá nhân, không lặp lại các trang đã có trên header
            <StudentSidebarSections />
          )}
        </div>

      </aside>

      {/* ================= CỘT GIỮA (cuộn nội dung, có khoảng trống 2 bên) ================= */}
      <main className="flex-1 min-w-0 max-w-[760px] mx-auto space-y-4">
        <PostComposerCard />

        {newFeedCount > 0 && (
          <button type="button" onClick={reloadFeed}
            className="w-full rounded-full bg-fb-card px-4 py-2.5 text-center text-sm font-semibold text-fb-blue shadow-fb-card hover:bg-fb-hover">
            Có {newFeedCount} cập nhật mới · Xem ngay
          </button>
        )}

        {/* Feed Posts */}
        {unavailablePost && (
          <div className="rounded-lg border border-fb-divider bg-fb-card p-4 text-sm text-fb-text">
            Bài viết này không tồn tại hoặc bạn không có quyền xem.
            <button
              type="button"
              onClick={() => navigate('/feed', { replace: true })}
              className="ml-2 font-semibold text-fb-blue hover:underline"
            >
              Về bảng tin
            </button>
          </div>
        )}
        {feedError && (
          <div
            role="alert"
            className="rounded-lg border border-fb-danger/40 bg-fb-card p-4 text-sm text-fb-text"
          >
            {feedError}
            <button
              type="button"
              onClick={reloadFeed}
              className="ml-2 font-semibold text-fb-blue hover:underline"
            >
              Thử lại
            </button>
          </div>
        )}
        {isFeedLoading && feedPages.visiblePosts.length === 0 && (
          <PostListSkeleton count={3} />
        )}
        {!isFeedLoading &&
          !feedError &&
          feedPages.visiblePosts.length === 0 && (
            <div className="rounded-lg bg-fb-card p-6 text-center text-sm text-fb-text-2 shadow-fb-card">
              Chưa có bài viết nào. Hãy là người đầu tiên chia sẻ!
            </div>
          )}
        {feedPages.visiblePosts.map((post) => {
          const visibleComments = filterVisibleComments(post.comments);
          const isSystemPost =
            Boolean(post.author.isSystemAccount) ||
            post.author.name.trim().toLocaleLowerCase('vi') === 'hệ thống';
          // Bình luận chưa tải (phiên thật) thì dùng số đếm từ máy chủ.
          const visibleCommentsCount = post.comments
            ? visibleComments.reduce(
                (sum, c) => sum + 1 + (c.replies?.length ?? 0),
                0,
              )
            : post.commentsCount;
          const canInteract =
            sessionKind !== 'api' || post.apiTarget !== undefined;

          return (
            <article
              key={post.id}
              className="bg-fb-card rounded-lg shadow-fb-card overflow-hidden"
            >
              {/* Header */}
              <div className="p-4 flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <AvatarWithFrame
                    user={post.author}
                    size="md"
                    hoverCard
                    onClick={
                      isSystemPost
                        ? undefined
                        : () => {
                            setViewingUserId(post.author.id);
                            setActiveTab('profile');
                          }
                    }
                  />
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <UserName
                        user={post.author}
                        disabled={isSystemPost}
                        hoverCard
                        onClick={() => {
                          setViewingUserId(post.author.id);
                          setActiveTab('profile');
                        }}
                        className={`font-semibold text-[15px] leading-5 text-fb-text ${
                          isSystemPost ? 'cursor-default' : 'hover:underline cursor-pointer'
                        }`}
                      />
                    </div>
                    <div className="flex items-center gap-1.5 text-[13px] text-fb-text-2">
                      <span>{formatPostTime(post.createdAt)}</span>
                    </div>
                  </div>
                </div>

                {!isSystemPost && (
                  <div className="relative">
                    <button
                      onClick={() =>
                        setActiveMenuPostId(
                          activeMenuPostId === post.id ? null : post.id,
                        )
                      }
                      className="p-1.5 rounded-full hover:bg-fb-hover text-fb-text-2"
                    >
                      <MoreHorizontal className="w-5 h-5" />
                    </button>

                    {activeMenuPostId === post.id && (
                      <div className="absolute right-0 top-8 bg-fb-card shadow-xl border border-fb-divider rounded-lg py-1 w-48 z-30 text-[15px]">
                        {post.author.id === currentUser.id ? (
                          <>
                            <button
                              onClick={() => {
                                openPostComposer(post.id);
                                setActiveMenuPostId(null);
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-fb-hover"
                            >
                              Sửa bài viết
                            </button>
                            <button
                              onClick={() => {
                                if (window.confirm('Xóa bài viết này?'))
                                  deletePost(post.id);
                                setActiveMenuPostId(null);
                              }}
                              className="w-full px-3 py-2 text-left text-fb-danger hover:bg-fb-danger-soft"
                            >
                              Xóa bài viết
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => {
                                openReportModal(
                                  'BÀI VIẾT',
                                  post.id,
                                  post.content.slice(0, 40),
                                );
                                setActiveMenuPostId(null);
                              }}
                              className="w-full px-3 py-2 text-left text-fb-text hover:bg-fb-hover"
                            >
                              Báo cáo bài viết
                            </button>
                            <button
                              onClick={() => {
                                blockUser(
                                  post.author.id,
                                  'Chặn từ menu bài viết trên Bảng tin',
                                );
                                setActiveMenuPostId(null);
                              }}
                              className="w-full px-3 py-2 text-left text-fb-danger hover:bg-fb-danger-soft flex items-center gap-1.5 border-t border-fb-divider"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>
                                Chặn {post.author.name.split(' ').slice(-1)[0]}
                              </span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Content text */}
              {post.content.trim() && (
                <div className="px-4 pb-3">
                  <PostContent key={post.id} content={post.content} compact />
                </div>
              )}

              {/* Media images grid */}
              {post.mediaUrls && post.mediaUrls.length > 0 && (
                <PostMediaGallery
                  urls={post.mediaUrls}
                  isVideo={post.type === 'VIDEO'}
                  onOpen={(index) => openPostMedia(post, index)}
                />
              )}
              {post.documents && post.documents.length > 0 && (
                <div className="px-4 pb-3">
                  <PostDocuments documents={post.documents} />
                </div>
              )}

              {/* Stats Bar */}
              {!isSystemPost &&
                (post.likesCount > 0 ||
                  (canInteract && visibleCommentsCount > 0)) && (
                <div className="flex items-center justify-between border-b border-fb-divider px-4 py-2.5 text-[15px] text-fb-text-2">
                  <div className="flex items-center gap-1.5">
                    {post.likesCount > 0 && (
                      <>
                        <span className="rounded-full bg-fb-blue p-1 text-white">
                          <ThumbsUp className="h-2.5 w-2.5 fill-white" />
                        </span>
                        <span>{post.likesCount}</span>
                      </>
                    )}
                  </div>
                  {canInteract && visibleCommentsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setActivePostDetail(post)}
                      className="hover:underline"
                    >
                      {visibleCommentsCount} bình luận
                    </button>
                  )}
                </div>
              )}

              {/* Action Buttons: Thích | Bình luận | Chia sẻ */}
              {canInteract && !isSystemPost && (
                <div className="px-2 py-1 flex items-center justify-between text-[15px] font-semibold text-fb-text-2">
                  <button
                    onClick={() => toggleLikePost(post.id)}
                    className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-fb-hover transition ${
                      post.isLiked ? 'text-fb-blue' : ''
                    }`}
                  >
                    <ThumbsUp
                      className={`w-5 h-5 ${post.isLiked ? 'fill-fb-blue' : ''}`}
                    />
                    <span>Thích</span>
                  </button>

                  <button
                    onClick={() => setActivePostDetail(post, true)}
                    className="flex-1 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-fb-hover transition"
                  >
                    <MessageCircle className="w-5 h-5" />
                    <span>Bình luận</span>
                  </button>

                  <PostShareButton
                    postId={post.id}
                    isApiPost={Boolean(post.apiTarget?.type === 'POST')}
                    showToast={showToast}
                  />
                </div>
              )}
            </article>
          );
        })}
        <div
          ref={feedSentinelRef}
          className="py-3 text-center text-xs text-fb-text-2"
        >
          {(feedPages.isLoadingMore || isFeedLoadingMore) && (
            <PostListSkeleton count={1} />
          )}
          {(feedPages.hasMore || (sessionKind === 'api' && apiFeedHasMore)) &&
            !feedPages.isLoadingMore && !isFeedLoadingMore && (
            <button
              type="button"
              onClick={() => {
                if (feedPages.hasMore) feedPages.loadMore();
                else void loadMoreFeed();
              }}
              className="font-semibold text-fb-blue hover:underline"
            >
              Xem thêm bài viết
            </button>
          )}
          {!feedPages.hasMore && !(sessionKind === 'api' && apiFeedHasMore) &&
            feedPages.visiblePosts.length > 0 && (
            <span>Đã xem hết bài viết.</span>
          )}
        </div>
      </main>

      {/* ================= CỘT PHẢI (sticky sát lề phải) ================= */}
      <aside className="scrollbar-hover hidden xl:block w-[300px] xl:w-[320px] 2xl:w-[340px] shrink-0 sticky top-18 h-[calc(100vh-5rem)] overflow-y-auto space-y-4 select-none pl-1">
        {/* Minigame Widget */}
        {sessionKind === 'api' && apiActiveGame && (
          <div className="rounded-lg bg-fb-card p-4 shadow-fb-card">
            <span className="flex items-center gap-1.5 text-[15px] font-semibold text-fb-text">
              <Gamepad2 className="h-4 w-4 text-fb-blue" /> Minigame tuần
            </span>
            <p className="mt-2 text-[13px] text-fb-text-2">
              Thử thách tuần {apiActiveGame.week_number ?? ''} đang diễn ra.
            </p>
            <button type="button" onClick={() => setActiveTab('game')}
              className="mt-3 w-full rounded-lg bg-fb-blue py-2 text-[13px] font-semibold text-white">
              Tham gia ngay
            </button>
          </div>
        )}
        {sessionKind === 'demo' && minigames.length > 0 && (
          <div className="bg-fb-card rounded-lg shadow-fb-card p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[15px] font-semibold text-fb-text flex items-center gap-1.5">
                <Gamepad2 className="w-4 h-4 text-fb-blue" />
                Minigame tuần
              </span>
              <span className="text-[13px] bg-fb-input text-fb-text-2 px-2 py-0.5 rounded-md font-medium">
                Còn {minigames[0].closesInHours} giờ
              </span>
            </div>

            <h4 className="font-semibold text-[15px] text-fb-text line-clamp-2 mb-1.5">
              {minigames[0].title}
            </h4>
            <p className="text-[13px] text-fb-text-2 mb-3">
              Thưởng ngay +{minigames[0].rewardPoints} điểm cống hiến cho dự
              đoán chính xác nhất!
            </p>

            <button
              onClick={() => setActiveTab('game')}
              className="w-full py-2 bg-fb-blue hover:bg-fb-blue-hover text-white font-medium text-[13px] rounded-lg shadow-xs transition"
            >
              {minigames[0].hasUserGuessed
                ? 'Xem dự đoán của bạn'
                : 'Tham gia dự đoán ngay'}
            </button>
          </div>
        )}

        {/* Top 3 Bảng xếp hạng tuần */}
        {sessionKind === 'api' && apiLeaderboard && (
          <div className="rounded-lg bg-fb-card p-4 shadow-fb-card">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[15px] font-semibold text-fb-text-2">
                <Trophy className="h-3.5 w-3.5" /> Top cống hiến học kỳ
              </span>
              <button type="button" onClick={() => navigate('/games?subtab=leaderboard')}
                className="text-[13px] font-medium text-fb-blue hover:underline">Bảng vàng</button>
            </div>
            {(apiLeaderboard.entries ?? []).slice(0, 3).map((entry) => (
              <button key={entry.user_id} type="button"
                onClick={() => { if (entry.user_id != null) {
                  setViewingUserId(String(entry.user_id)); setActiveTab('profile');
                } }}
                className="flex w-full items-center gap-2 rounded-lg p-1.5 text-left hover:bg-fb-hover">
                <span className="w-5 text-[13px] font-bold text-fb-blue">{entry.rank}</span>
                <img src={entry.avatar_url || '/default-avatar.svg'} alt=""
                  className="h-8 w-8 rounded-full object-cover" />
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-fb-text">
                  {entry.full_name || `Người dùng #${entry.user_id}`}</span>
                <span className="text-[13px] text-fb-text-2">{entry.total_points ?? 0} đ</span>
              </button>
            ))}
          </div>
        )}
        {sessionKind === 'demo' && <div className="bg-fb-card rounded-lg shadow-fb-card p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[15px] font-semibold text-fb-text-2 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-fb-text-3" />
              Top cống hiến tuần
            </span>
            <button
              onClick={() => navigate('/games?subtab=leaderboard')}
              className="text-[13px] text-fb-blue hover:underline font-medium"
            >
              Bảng vàng
            </button>
          </div>

          <div className="space-y-2">
            {leaderboard.slice(0, 3).map((lead) => (
              <div
                key={lead.user.id}
                onClick={() => {
                  setViewingUserId(lead.user.id);
                  setActiveTab('profile');
                }}
                className="flex items-center justify-between p-1.5 rounded-lg hover:bg-fb-hover cursor-pointer"
              >
                <div className="flex items-center gap-2 truncate">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[13px] font-bold shrink-0 ${
                      lead.rank === 1
                        ? 'bg-fb-blue text-white'
                        : lead.rank === 2
                          ? 'bg-fb-divider text-fb-text'
                          : 'bg-fb-btn text-fb-text-2'
                    }`}
                  >
                    {lead.rank}
                  </span>
                  <AvatarWithFrame user={lead.user} size="sm" />
                  <span className="font-medium text-[15px] text-fb-text truncate">
                    {lead.user.name}
                  </span>
                </div>
                <span className="text-[15px] font-semibold text-fb-text-2 shrink-0">
                  {lead.score} đ
                </span>
              </div>
            ))}
          </div>
        </div>}

        {/* Lời mời kết bạn thật */}
        <div className="bg-fb-card rounded-lg shadow-fb-card p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[15px] font-semibold text-fb-text-2">
              Lời mời kết bạn ({incomingRequests.length})
            </span>
            <button
              onClick={() => setActiveTab('friends')}
              className="text-[13px] text-fb-blue hover:underline font-medium"
            >
              Xem tất cả
            </button>
          </div>

          {incomingRequests.length === 0 ? (
            <p className="text-[13px] text-fb-text-3 py-2">
              Không có lời mời kết bạn mới.
            </p>
          ) : (
            <div className="space-y-3">
              {incomingRequests.slice(0, 2).map((req) => (
                <div key={req.id} className="flex items-center gap-3">
                  <img
                    src={req.avatar}
                    alt={req.name}
                    onClick={() => {
                      setViewingUserId(req.id);
                      setActiveTab('profile');
                    }}
                    className="w-11 h-11 rounded-full object-cover cursor-pointer"
                  />
                  <div className="flex-1 min-w-0">
                    <p
                      onClick={() => {
                        setViewingUserId(req.id);
                        setActiveTab('profile');
                      }}
                      className="font-semibold text-[15px] text-fb-text truncate hover:underline cursor-pointer"
                    >
                      {req.name}
                    </p>
                    <p className="text-[13px] text-fb-text-2">
                      {getMutualFriendsCount(req.id)} bạn chung
                    </p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <button
                        onClick={() => acceptFriendRequest(req.id)}
                        className="px-3 py-1 bg-fb-blue hover:bg-fb-blue-hover text-white rounded-md text-[13px] font-medium"
                      >
                        Xác nhận
                      </button>
                      <button
                        onClick={() => declineFriendRequest(req.id)}
                        className="px-3 py-1 bg-fb-input hover:bg-fb-btn-hover text-fb-text rounded-md text-[13px] font-medium"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
