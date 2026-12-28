import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../../demo/context/AppContext';
import { AvatarWithFrame } from '../../../shared/components/AvatarWithFrame';
import { PostContent } from '../../feed/components/PostContent';
import { PostMediaGallery } from '../../feed/components/PostMediaGallery';
import { PostDocuments } from '../../feed/components/PostDocuments';
import { PostShareButton } from '../../feed/components/PostShareButton';
import { PostComposerCard } from '../../feed/components/PostComposerCard';
import {
  MediaLightbox,
  type LightboxItem,
} from '../../../shared/components/MediaLightbox';
import { ProfilePhotoEditor, type PhotoOption } from './ProfilePhotoEditor';
import { ProfilePhotoLibrary } from './ProfilePhotoLibrary';
import { ProfileBadges } from './ProfileBadges';
import { EditProfileModal } from './EditProfileModal';
import { formatPostTime } from '../../feed/postUtils';
import { getProfileRelationAction } from '../profileRelations';
import { useFeedPages } from '../../feed/useFeedPages';
import {
  Camera,
  Edit,
  Sparkles,
  MessageCircle,
  ShieldAlert,
  MoreHorizontal,
  Ban,
  Unlock,
  ThumbsUp,
  UserPlus,
  UserCheck,
  UserMinus,
  Check,
  X,
  GraduationCap,
  Users,
  Mail,
} from 'lucide-react';
import type { User } from '../../demo/types';
import { ProfileQuestionSets } from './ProfileQuestionSets';
import { PostListSkeleton } from '../../../shared/components/Skeleton';

export const ProfileView: React.FC = () => {
  const {
    currentUser,
    role,
    viewingUserId,
    setViewingUserId,
    getUserById,
    getFriendsOfUser,
    posts,
    friendStatuses,
    followingIds,
    sendFriendRequest,
    cancelFriendRequest,
    acceptFriendRequest,
    declineFriendRequest,
    unfriendUser,
    toggleFollowUser,
    openPostComposer,
    deletePost,
    setActivePostDetail,
    openPostMedia,
    toggleLikePost,
    filterVisibleComments,
    blockUser,
    unblockUser,
    isBlockedByMe,
    isBlockingMe,
    isBlockedEitherWay,
    setActiveTab,
    openChatDock,
    showToast,
    openReportModal,
    saveProfileChanges,
    sessionKind,
    profilePhotoHistory,
    saveProfilePhoto,
    loadProfilePosts,
    viewedProfileError,
  } = useApp();

  const [activeTab, setActiveTabLocal] = useState<
    'POSTS' | 'ABOUT' | 'PHOTOS' | 'FRIENDS' | 'QUESTION_SETS' | 'BADGES'
  >('POSTS');
  const [activeMenuPostId, setActiveMenuPostId] = useState<string | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileMedia, setProfileMedia] = useState<'avatar' | 'cover' | null>(
    null,
  );
  const [editorKind, setEditorKind] = useState<'avatar' | 'cover' | null>(null);
  const [galleryPreview, setGalleryPreview] = useState<{
    items: LightboxItem[];
    index: number;
  } | null>(null);
  const profilePostsSentinelRef = useRef<HTMLDivElement>(null);
  const loadProfilePostsRef = useRef(loadProfilePosts);
  useEffect(() => { loadProfilePostsRef.current = loadProfilePosts; }, [loadProfilePosts]);
  const [profileAfter, setProfileAfter] = useState<number | undefined>();
  const [profileHasMore, setProfileHasMore] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileLoadingMore, setProfileLoadingMore] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const targetUser: User = viewingUserId
    ? getUserById(viewingUserId)
    : currentUser;

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [targetUser.id]);

  const isMe = targetUser.id === currentUser.id;
  useEffect(() => {
    if (
      activeTab === 'QUESTION_SETS' &&
      (!isMe || targetUser.role !== 'STUDENT')
    ) {
      setActiveTabLocal('POSTS');
    }
  }, [activeTab, isMe, targetUser.role]);

  useEffect(() => {
    if (sessionKind !== 'api') return;
    let cancelled = false;
    setProfileLoading(true);
    setProfileError(null);
    setProfileHasMore(false);
    setProfileAfter(undefined);
    void loadProfilePostsRef.current(targetUser.id).then((page) => {
      if (cancelled) return;
      setProfileHasMore(page.hasNext);
      setProfileAfter(page.after);
    }).catch(() => {
      if (!cancelled) setProfileError('Không tải được bài viết của tài khoản này.');
    }).finally(() => { if (!cancelled) setProfileLoading(false); });
    return () => { cancelled = true; };
    // Chỉ tải lại khi đổi tài khoản/trang cá nhân.
  }, [sessionKind, targetUser.id]);
  const profileFriends = getFriendsOfUser(targetUser.id);
  const relationAction = getProfileRelationAction(
    role,
    targetUser.role,
    friendStatuses[targetUser.id] ?? 'NONE',
    targetUser.roleVerified,
  );
  const isFollowing = followingIds.includes(targetUser.id);

  const openFriendProfile = (userId: string) => {
    setViewingUserId(userId);
    setActiveTab('profile');
  };

  const userPosts = posts
    .filter(
      (post) =>
        post.author.id === targetUser.id &&
        (isMe ||
          post.privacy === 'PUBLIC' ||
          (post.privacy === 'FRIENDS' &&
            friendStatuses[targetUser.id] === 'FRIEND')),
    )
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const profilePostPages = useFeedPages(
    userPosts,
    profilePostsSentinelRef,
    targetUser.id,
  );
  const loadProfileMore = useCallback(async () => {
    if (!profileHasMore || profileAfter == null || profileLoadingMore) return;
    setProfileLoadingMore(true);
    setProfileError(null);
    try {
      const page = await loadProfilePostsRef.current(targetUser.id, profileAfter);
      setProfileHasMore(page.hasNext);
      setProfileAfter(page.after);
    } catch {
      setProfileError('Không tải thêm được bài viết.');
    } finally {
      setProfileLoadingMore(false);
    }
  }, [profileHasMore, profileAfter, profileLoadingMore, targetUser.id]);
  useEffect(() => {
    if (sessionKind !== 'api' || activeTab !== 'POSTS' || profilePostPages.hasMore ||
      !profileHasMore || profileLoadingMore) return;
    const onScroll = () => {
      if (window.scrollY <= 0) return;
      const sentinel = profilePostsSentinelRef.current;
      if (sentinel && sentinel.getBoundingClientRect().top <= window.innerHeight + 100)
        void loadProfileMore();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [sessionKind, activeTab, profilePostPages.hasMore, profileHasMore, profileLoadingMore, loadProfileMore]);
  const photoHistory = sessionKind === 'demo'
    ? profilePhotoHistory.filter((photo) => photo.userId === targetUser.id)
    : [];
  const avatarPhotos = [
    {
      id: 'avatar-current',
      url: targetUser.avatar,
      alt: 'Ảnh đại diện hiện tại',
      crop: targetUser.avatarCrop,
    },
    ...photoHistory
      .filter((photo) => photo.kind === 'avatar')
      .map((photo) => ({
        id: photo.id,
        url: photo.url,
        alt: 'Ảnh đại diện cũ',
        crop: photo.crop,
      })),
  ];
  const coverPhotos = [
    {
      id: 'cover-current',
      url: targetUser.coverImage,
      alt: 'Ảnh bìa hiện tại',
      crop: targetUser.coverCrop,
    },
    ...photoHistory
      .filter((photo) => photo.kind === 'cover')
      .map((photo) => ({
        id: photo.id,
        url: photo.url,
        alt: 'Ảnh bìa cũ',
        crop: photo.crop,
      })),
  ];
  const postPhotos = userPosts
    .filter((post) => post.type !== 'VIDEO')
    .flatMap((post) =>
      (post.mediaUrls ?? []).map((url, index) => ({
        id: `${post.id}-${index}`,
        url,
        alt: `Ảnh từ bài viết của ${targetUser.name}`,
        post,
        index,
      })),
    );
  const photoOptions: PhotoOption[] = [
    ...postPhotos,
    ...avatarPhotos,
    ...coverPhotos,
  ];

  const openPhotoGroup = (photos: PhotoOption[], index: number) => {
    setGalleryPreview({
      items: photos.map((photo) => ({
        src: photo.url,
        kind: 'image',
        alt: photo.alt,
      })),
      index,
    });
  };

  const blockedByMe = !isMe && isBlockedByMe(targetUser.id);
  const blockedByOther = !isMe && isBlockingMe(targetUser.id);
  const blockedEitherWay = !isMe && isBlockedEitherWay(targetUser.id);

  if (!isMe && (blockedEitherWay || viewedProfileError))
    return (
      <div className="mx-auto max-w-[760px] py-10 px-4">
        <div
          role="alert"
          className="rounded-xl bg-fb-card p-8 text-center text-sm text-fb-text shadow-fb-card border border-fb-divider space-y-4"
        >
          <div className="w-14 h-14 mx-auto rounded-full bg-fb-danger-soft text-fb-danger flex items-center justify-center">
            <Ban className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-fb-text">
              {blockedByMe
                ? `Bạn đã chặn ${targetUser.name}`
                : blockedByOther
                  ? `${targetUser.name} đã chặn bạn`
                  : 'Trang cá nhân hiện không khả dụng'}
            </h2>
            <p className="text-xs text-fb-text-2 max-w-md mx-auto leading-relaxed">
              {blockedByMe
                ? `Theo quy định bảo mật, khi chặn ${targetUser.name}, hai người không còn là bạn bè, không thể nhắn tin và không thể xem trang cá nhân của nhau.`
                : blockedByOther
                  ? 'Bạn hiện không thể xem trang cá nhân hoặc trao đổi tin nhắn với người dùng này.'
                  : viewedProfileError}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {blockedByMe && (
              <button
                type="button"
                onClick={() => unblockUser(targetUser.id)}
                className="px-4 py-2 bg-fb-blue hover:bg-fb-blue-hover text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Unlock className="w-4 h-4" />
                <span>Bỏ chặn {targetUser.name}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setViewingUserId(null);
                setActiveTab('feed');
              }}
              className="px-4 py-2 bg-fb-input hover:bg-fb-btn-hover text-fb-text rounded-lg text-xs font-semibold transition"
            >
              Về bảng tin
            </button>
          </div>
        </div>
      </div>
    );

  return (
    <div className="max-w-[1000px] mx-auto pb-10">
      {/* ================= HEADER BÌA + AVATAR (Facebook Style) ================= */}
      <div className="bg-fb-card rounded-b-2xl shadow-xs border-b border-fb-divider">
        {/* Cover Photo */}
        <div className="relative h-64 sm:h-80 w-full bg-fb-btn rounded-b-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setProfileMedia('cover')}
            aria-label="Xem ảnh bìa"
            className="h-full w-full"
          >
            <img
              src={targetUser.coverImage}
              alt="Ảnh bìa"
              className="h-full w-full object-cover object-center"
              style={{
                objectPosition: `${targetUser.coverCrop?.x ?? 50}% ${targetUser.coverCrop?.y ?? 50}%`,
                transform: `scale(${targetUser.coverCrop?.zoom ?? 1})`,
              }}
            />
          </button>
          {isMe && (
            <button
              type="button"
              onClick={() => setEditorKind('cover')}
              className="absolute bottom-4 right-4 bg-fb-card/90 hover:bg-fb-card text-fb-text px-3 py-1.5 rounded-lg text-xs font-semibold shadow-md flex items-center gap-1.5 transition"
            >
              <Camera className="w-4 h-4" />
              <span>Chỉnh sửa ảnh bìa</span>
            </button>
          )}
        </div>

        {/* Profile Info Row */}
        <div className="relative px-6 pb-4 pt-20 sm:pt-8">
          <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1/2 sm:left-6 sm:-top-4 sm:translate-x-0">
            <button
              type="button"
              onClick={() => setProfileMedia('avatar')}
              aria-label="Xem ảnh đại diện"
            >
              <AvatarWithFrame
                user={targetUser}
                size="2xl"
                className="ring-4 ring-fb-card"
              />
            </button>
            {isMe && (
              <button
                type="button"
                onClick={() => setEditorKind('avatar')}
                aria-label="Đổi ảnh đại diện"
                className="absolute bottom-0 right-0 rounded-full bg-fb-card p-2 text-fb-text shadow-md hover:bg-fb-input"
              >
                <Camera className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-col items-center justify-between gap-4 text-center sm:ml-28 sm:flex-row sm:items-end sm:text-left">
            <div>
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-fb-text">
                  {targetUser.name}
                </h1>
              </div>

              <p className="text-xs sm:text-sm text-fb-text-2 font-medium">
                {targetUser.classOrTitle ||
                  (targetUser.role === 'LECTURER' ? 'Giảng viên' : 'Sinh viên')}
                {targetUser.faculty && ` · ${targetUser.faculty}`}
              </p>

              <div className="flex items-center justify-center sm:justify-start gap-x-4 gap-y-1 flex-wrap text-xs text-fb-text-2 mt-1">
                <span>
                  <strong>{targetUser.friendsCount}</strong> bạn bè
                </span>
                {typeof targetUser.followersCount === 'number' && (
                  <span>
                    <strong>{targetUser.followersCount}</strong> người theo dõi
                  </span>
                )}
                <span>
                  <strong>{targetUser.approvedQuestionsCount}</strong> câu hỏi
                  được duyệt
                </span>
                <span className="text-fb-warning font-bold">
                  {targetUser.points} điểm cống hiến
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
              {isMe ? (
                <>
                  <button
                    onClick={() => setActiveTab('cosmetics')}
                    className="px-4 py-2 bg-fb-blue-soft text-fb-blue rounded-lg text-xs font-bold hover:bg-fb-blue/20 transition flex items-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Kho vật phẩm</span>
                  </button>

                  <button
                    onClick={() => setIsEditingProfile(true)}
                    className="px-4 py-2 bg-fb-input text-fb-text rounded-lg text-xs font-bold hover:bg-fb-btn-hover transition flex items-center gap-1.5"
                  >
                    <Edit className="w-4 h-4" />
                    <span>Chỉnh sửa trang cá nhân</span>
                  </button>
                </>
              ) : (
                <>
                  {relationAction === 'FOLLOW' && (
                    <button
                      type="button"
                      onClick={() => toggleFollowUser(targetUser.id)}
                      aria-pressed={isFollowing}
                      className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                        isFollowing
                          ? 'bg-fb-blue-soft text-fb-blue hover:bg-fb-blue/20'
                          : 'bg-fb-blue hover:bg-fb-blue-hover text-white'
                      }`}
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>
                        {isFollowing ? 'Đang theo dõi' : 'Theo dõi giảng viên'}
                      </span>
                    </button>
                  )}

                  {relationAction === 'SEND_REQUEST' && (
                    <button
                      type="button"
                      onClick={() => sendFriendRequest(targetUser.id)}
                      className="px-4 py-2 bg-fb-blue hover:bg-fb-blue-hover text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Thêm bạn bè</span>
                    </button>
                  )}

                  {relationAction === 'CANCEL_REQUEST' && (
                    <button
                      type="button"
                      onClick={() => cancelFriendRequest(targetUser.id)}
                      className="px-4 py-2 bg-fb-input text-fb-text rounded-lg text-xs font-bold transition flex items-center gap-1.5"
                    >
                      <UserMinus className="w-4 h-4" />
                      <span>Hủy lời mời</span>
                    </button>
                  )}

                  {relationAction === 'RESPOND_TO_REQUEST' && (
                    <>
                      <button
                        type="button"
                        onClick={() => acceptFriendRequest(targetUser.id)}
                        className="px-4 py-2 bg-fb-blue hover:bg-fb-blue-hover text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5"
                      >
                        <Check className="w-4 h-4" />
                        <span>Xác nhận lời mời</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => declineFriendRequest(targetUser.id)}
                        className="px-4 py-2 bg-fb-input text-fb-text rounded-lg text-xs font-bold transition flex items-center gap-1.5"
                      >
                        <X className="w-4 h-4" />
                        <span>Từ chối</span>
                      </button>
                    </>
                  )}

                  {relationAction === 'ALREADY_FRIENDS' && (
                    <button
                      type="button"
                      onClick={() => unfriendUser(targetUser.id)}
                      className="px-4 py-2 bg-fb-input hover:bg-fb-danger-soft text-fb-text hover:text-fb-danger border border-fb-divider hover:border-fb-danger/30 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                      title="Hủy kết bạn"
                    >
                      <UserMinus className="w-4 h-4 text-fb-danger" />
                      <span>Hủy kết bạn</span>
                    </button>
                  )}

                  <button
                    onClick={() => openChatDock(targetUser.id)}
                    className="px-5 py-2 bg-fb-blue hover:bg-fb-blue-hover text-white rounded-lg text-xs font-bold shadow-md transition flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Nhắn tin</span>
                  </button>

                  <button
                    onClick={() =>
                      openReportModal(
                        'NGƯỜI DÙNG',
                        targetUser.id,
                        targetUser.name,
                      )
                    }
                    className="p-2 text-fb-text-2 hover:text-fb-danger border border-fb-divider rounded-lg transition"
                    title="Báo cáo người dùng"
                  >
                    <ShieldAlert className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      blockUser(
                        targetUser.id,
                        'Chặn trực tiếp từ trang cá nhân',
                      )
                    }
                    className="px-3 py-2 text-fb-danger hover:bg-fb-danger-soft border border-fb-danger/30 rounded-lg text-xs font-bold transition flex items-center gap-1.5"
                    title={`Chặn ${targetUser.name}`}
                  >
                    <Ban className="w-4 h-4" />
                    <span>Chặn</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Sticky Tab Bar */}
          <div
            role="tablist"
            aria-label="Mục hồ sơ"
            className="flex overflow-x-auto border-t border-fb-divider mt-4 text-xs font-bold text-fb-text-2"
          >
            {[
              { id: 'POSTS', label: 'Bài viết' },
              { id: 'ABOUT', label: 'Giới thiệu' },
              { id: 'PHOTOS', label: 'Ảnh' },
              { id: 'BADGES', label: 'Huy hiệu' },
              { id: 'FRIENDS', label: `Bạn bè (${targetUser.friendsCount})` },
              // Bộ câu hỏi chỉ hiển thị trên hồ sơ cá nhân của sinh viên.
              ...(isMe && targetUser.role === 'STUDENT'
                ? [{ id: 'QUESTION_SETS', label: 'Bộ câu hỏi' }]
                : []),
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTabLocal(tab.id as typeof activeTab)}
                className={`shrink-0 py-3 px-4 border-b-2 transition ${
                  activeTab === tab.id
                    ? 'border-fb-blue text-fb-blue font-bold'
                    : 'border-transparent hover:bg-fb-hover'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {activeTab === 'PHOTOS' && (
        <><ProfilePhotoLibrary
          avatarPhotos={avatarPhotos}
          coverPhotos={coverPhotos}
          postPhotos={postPhotos}
          canAdd={isMe}
          onAdd={() => openPostComposer()}
          onOpenProfilePhoto={(kind, index) =>
            openPhotoGroup(
              kind === 'avatar' ? avatarPhotos : coverPhotos,
              index,
            )
          }
          onOpenPostPhoto={(post, index) => openPostMedia(post, index)}
        />
        {sessionKind === 'api' && profileHasMore &&
          <button type="button" disabled={profileLoadingMore} onClick={() => void loadProfileMore()}
            className="mx-auto mt-4 block rounded-lg bg-fb-card px-4 py-2 text-sm font-semibold text-fb-blue disabled:opacity-50">
            {profileLoadingMore ? 'Đang tải…' : 'Xem thêm ảnh từ bài viết'}
          </button>}
        </>
      )}

      {activeTab === 'BADGES' && <ProfileBadges userId={targetUser.id} isMe={isMe} />}

      {/* ================= 2 CỘT DƯỚI ================= */}
      {activeTab === 'QUESTION_SETS' &&
        isMe &&
        targetUser.role === 'STUDENT' && (
          <ProfileQuestionSets
            owner={targetUser}
            currentUserId={currentUser.id}
            isMe={isMe}
            showToast={showToast}
          />
        )}

      {activeTab !== 'PHOTOS' && activeTab !== 'QUESTION_SETS' && activeTab !== 'BADGES' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mt-4 px-2 sm:px-0">
          {/* CỘT TRÁI (360px): Giới thiệu & Bạn bè (5 cols) */}
          <div className="md:col-span-5 space-y-4 md:sticky md:top-18 md:self-start">
            {/* Bio card */}
            <div className="bg-fb-card rounded-lg shadow-fb-card p-4 space-y-3">
              <h3 className="font-bold text-sm text-fb-text">Giới thiệu</h3>

              <p className="text-center text-xs leading-relaxed text-fb-text">
                {targetUser.bio || 'Chưa cập nhật tiểu sử.'}
              </p>

              <div className="pt-2 border-t border-fb-divider space-y-2 text-xs text-fb-text-2">
                {targetUser.role === 'LECTURER' ? (
                  <>
                    {targetUser.faculty && (
                      <p className="flex items-center gap-2">
                        <GraduationCap className="w-4 h-4 shrink-0" />
                        <span>Công tác tại:</span>{' '}
                        <strong>{targetUser.faculty}</strong>
                      </p>
                    )}
                    {targetUser.major && (
                      <p className="flex items-center gap-2">
                        <GraduationCap className="w-4 h-4 shrink-0" />
                        <span>Chuyên môn:</span>{' '}
                        <strong>{targetUser.major}</strong>
                      </p>
                    )}
                    <p className="flex items-center gap-2">
                      <Users className="w-4 h-4 shrink-0" />
                      <span>Vai trò:</span> <strong>Giảng viên</strong>
                    </p>
                  </>
                ) : (
                  <>
                    <p className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 shrink-0" />
                      <span>Đang học tại:</span>{' '}
                      <strong>{targetUser.faculty || 'Chưa cập nhật'}</strong>
                    </p>
                    <p className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 shrink-0" />
                      <span>Chuyên ngành:</span>{' '}
                      <strong>{targetUser.major || 'Chưa cập nhật'}</strong>
                    </p>
                    <p className="flex items-center gap-2">
                      <Users className="w-4 h-4 shrink-0" />
                      <span>Lớp sinh hoạt:</span>{' '}
                      <strong>
                        {targetUser.classOrTitle || 'Chưa cập nhật'}
                      </strong>
                    </p>
                    <p className="flex items-center gap-2">
                      <Mail className="w-4 h-4 shrink-0" />
                      <span>Email trường:</span>{' '}
                      <strong>
                        {targetUser.email ||
                          (isMe
                            ? 'Chưa cập nhật'
                            : 'Chỉ hiển thị với chủ tài khoản')}
                      </strong>
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* 9 Friends grid */}
            <div className="bg-fb-card rounded-lg shadow-fb-card p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-fb-text">Bạn bè</h3>
                <span className="text-xs text-fb-text-2">
                  {targetUser.friendsCount} người bạn
                </span>
              </div>

              {profileFriends.length > 0 ? (
                <div className="grid grid-cols-3 gap-2 pt-2">
                  {profileFriends.slice(0, 9).map((friend) => (
                    <button
                      key={friend.id}
                      type="button"
                      onClick={() => openFriendProfile(friend.id)}
                      aria-label={`Mở trang cá nhân của ${friend.name}`}
                      className="group min-w-0 text-left"
                    >
                      <img
                        src={friend.avatar}
                        alt={friend.name}
                        className="h-20 w-full rounded-lg object-cover transition group-hover:opacity-90"
                      />
                      <span className="mt-1 block truncate text-xs font-bold text-fb-text">
                        {friend.name}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="pt-2 text-xs text-fb-text-2">
                  {isMe
                    ? 'Bạn chưa có bạn bè nào.'
                    : 'Người này chưa có bạn bè hiển thị.'}
                </p>
              )}
              {profileFriends.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTabLocal('FRIENDS')}
                  className="text-xs font-semibold text-fb-blue hover:underline"
                >
                  Xem tất cả bạn bè
                </button>
              )}
            </div>

            <section className="rounded-lg bg-fb-card p-4 shadow-fb-card">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-fb-text">Ảnh</h3>
                <button
                  type="button"
                  onClick={() => setActiveTabLocal('PHOTOS')}
                  className="rounded-md px-2 py-1 text-xs font-semibold text-fb-blue hover:bg-fb-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  Xem tất cả
                </button>
              </div>
              {postPhotos.length + avatarPhotos.length + coverPhotos.length >
              0 ? (
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    ...postPhotos.map((photo) => ({
                      id: photo.id,
                      url: photo.url,
                      alt: photo.alt,
                      open: () => openPostMedia(photo.post, photo.index),
                    })),
                    ...avatarPhotos.map((photo, index) => ({
                      id: photo.id,
                      url: photo.url,
                      alt: photo.alt,
                      open: () => openPhotoGroup(avatarPhotos, index),
                    })),
                    ...coverPhotos.map((photo, index) => ({
                      id: photo.id,
                      url: photo.url,
                      alt: photo.alt,
                      open: () => openPhotoGroup(coverPhotos, index),
                    })),
                  ]
                    .slice(0, 9)
                    .map((photo) => (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={photo.open}
                        aria-label={`Xem ${photo.alt}`}
                        className="aspect-square overflow-hidden rounded-md bg-fb-input focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                      >
                        <img
                          src={photo.url}
                          alt={photo.alt}
                          loading="lazy"
                          className="h-full w-full object-cover transition hover:scale-105"
                        />
                      </button>
                    ))}
                </div>
              ) : (
                <p className="rounded-lg bg-fb-inset p-4 text-center text-xs text-fb-text-2">
                  Chưa có ảnh.
                </p>
              )}
            </section>
          </div>

          {/* CỘT PHẢI: Dòng thời gian bài viết & câu hỏi (7 cols) */}
          <div className="md:col-span-7 space-y-4">
            {activeTab === 'FRIENDS' && (
              <section className="space-y-3">
                <h2 className="text-lg font-bold text-fb-text">
                  Bạn bè của {isMe ? 'bạn' : targetUser.name}
                </h2>
                {profileFriends.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {profileFriends.map((friend) => (
                      <button
                        key={friend.id}
                        type="button"
                        onClick={() => openFriendProfile(friend.id)}
                        className="flex items-center gap-3 rounded-lg border border-fb-divider bg-fb-card p-3 text-left shadow-xs transition hover:bg-fb-hover"
                      >
                        <AvatarWithFrame user={friend} size="md" />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold text-fb-text">
                            {friend.name}
                          </span>
                          <span className="block truncate text-xs text-fb-text-2">
                            {friend.classOrTitle}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-fb-divider bg-fb-card p-8 text-center text-sm text-fb-text-2">
                    {isMe
                      ? 'Bạn chưa có bạn bè nào.'
                      : 'Người này chưa có bạn bè hiển thị.'}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'POSTS' && (
              <>
                {isMe && <PostComposerCard />}
                {profileError && <p role="alert" className="rounded-lg bg-fb-card p-4 text-sm text-fb-danger">{profileError}</p>}
                {profileLoading && userPosts.length === 0 && <PostListSkeleton count={2} />}
                {profilePostPages.visiblePosts.map((post) => (
                  <article
                    key={post.id}
                    className="bg-fb-card rounded-lg shadow-fb-card overflow-hidden"
                  >
                    <div className="p-4 flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <AvatarWithFrame user={post.author} size="md" />
                        <div>
                          <h4 className="font-bold text-sm text-fb-text">
                            {post.author.name}
                          </h4>
                          <span className="text-xs text-fb-text-2">
                            {formatPostTime(post.createdAt)}
                          </span>
                        </div>
                      </div>
                      <div className="relative">
                        <button
                          type="button"
                          aria-label="Tùy chọn bài viết"
                          aria-expanded={activeMenuPostId === post.id}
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
                          <div className="absolute right-0 top-8 bg-fb-card shadow-xl border border-fb-divider rounded-lg py-1 w-48 z-30 text-xs">
                            {isMe ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    openPostComposer(post.id);
                                    setActiveMenuPostId(null);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-fb-hover"
                                >
                                  Sửa bài viết
                                </button>
                                <button
                                  type="button"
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
                                  type="button"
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
                                  type="button"
                                  onClick={() => {
                                    blockUser(
                                      post.author.id,
                                      'Chặn từ menu bài viết trên trang cá nhân',
                                    );
                                    setActiveMenuPostId(null);
                                  }}
                                  className="w-full px-3 py-2 text-left text-fb-danger hover:bg-fb-danger-soft flex items-center gap-1.5 border-t border-fb-divider"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                  <span>
                                    Chặn{' '}
                                    {post.author.name.split(' ').slice(-1)[0]}
                                  </span>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {post.content.trim() && (
                      <div className="px-4 pb-3">
                        <PostContent
                          key={post.id}
                          content={post.content}
                          compact
                        />
                      </div>
                    )}
                    {post.mediaUrls?.length ? (
                      <PostMediaGallery
                        urls={post.mediaUrls}
                        isVideo={post.type === 'VIDEO'}
                        onOpen={(index) => openPostMedia(post, index)}
                      />
                    ) : null}
                    {post.documents && post.documents.length > 0 && (
                      <div className="px-4 pb-3">
                        <PostDocuments documents={post.documents} />
                      </div>
                    )}
                    {(() => {
                      const visibleComments = filterVisibleComments(
                        post.comments,
                      );
                      // Bình luận chưa tải (phiên thật) thì dùng số đếm từ máy chủ.
                      const visibleCommentsCount = post.comments
                        ? visibleComments.reduce(
                            (sum, comment) =>
                              sum + 1 + (comment.replies?.length ?? 0),
                            0,
                          )
                        : post.commentsCount;
                      const canInteract =
                        sessionKind !== 'api' || post.apiTarget !== undefined;
                      return (
                        <>
                          {(post.likesCount > 0 ||
                            (canInteract && visibleCommentsCount > 0)) && (
                            <div className="flex items-center justify-between border-b border-fb-divider px-4 py-2 text-xs text-fb-text-2">
                              <div className="flex items-center gap-1.5">
                                {post.likesCount > 0 && (
                                  <>
                                    <span className="rounded-full bg-fb-blue p-1 text-white">
                                      <ThumbsUp className="h-2.5 w-2.5" />
                                    </span>
                                    <span>{post.likesCount} lượt thích</span>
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
                          {canInteract && (
                            <div className="px-2 py-1 flex items-center justify-between text-xs sm:text-sm font-semibold text-fb-text-2">
                              <button
                                type="button"
                                onClick={() => toggleLikePost(post.id)}
                                className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-fb-hover transition ${
                                  post.isLiked ? 'text-fb-blue font-bold' : ''
                                }`}
                              >
                                <ThumbsUp
                                  className={`w-4 h-4 ${post.isLiked ? 'fill-blue-600 dark:fill-blue-400' : ''}`}
                                />
                                <span>Thích</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setActivePostDetail(post, true)
                                }
                                className="flex-1 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-fb-hover transition"
                              >
                                <MessageCircle className="w-4 h-4" />
                                <span>Bình luận</span>
                              </button>
                              <PostShareButton
                                postId={post.id}
                                showToast={showToast}
                              />
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </article>
                ))}
                <div
                  ref={profilePostsSentinelRef}
                  className="py-3 text-center text-xs text-fb-text-2"
                >
                  {(profilePostPages.isLoadingMore || profileLoadingMore) && (
                    <PostListSkeleton count={1} />
                  )}
                  {(profilePostPages.hasMore || (sessionKind === 'api' && profileHasMore)) &&
                    !profilePostPages.isLoadingMore && !profileLoadingMore && (
                      <button
                        type="button"
                        onClick={() => {
                          if (profilePostPages.hasMore) profilePostPages.loadMore();
                          else void loadProfileMore();
                        }}
                        className="font-semibold text-fb-blue hover:underline"
                      >
                        Xem thêm bài viết
                      </button>
                    )}
                  {!profilePostPages.hasMore && !(sessionKind === 'api' && profileHasMore) &&
                    profilePostPages.visiblePosts.length > 0 && (
                      <span>Đã xem hết bài viết.</span>
                    )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {editorKind && (
        <ProfilePhotoEditor
          key={`${targetUser.id}-${editorKind}`}
          kind={editorKind}
          initialUrl={
            editorKind === 'avatar' ? targetUser.avatar : targetUser.coverImage
          }
          initialCrop={
            editorKind === 'avatar'
              ? targetUser.avatarCrop
              : targetUser.coverCrop
          }
          options={photoOptions.filter(
            (photo) =>
              photo.url !==
              (editorKind === 'avatar'
                ? targetUser.avatar
                : targetUser.coverImage),
          )}
          persistToApi={sessionKind === 'api'}
          onSave={async (url, crop, file) => {
            const saved = await saveProfilePhoto(editorKind, url, crop, file);
            if (saved) setEditorKind(null);
            return saved;
          }}
          onClose={() => setEditorKind(null)}
        />
      )}
      {isEditingProfile && isMe && (
        <EditProfileModal
          user={currentUser}
          persistToApi={sessionKind === 'api'}
          onClose={() => setIsEditingProfile(false)}
          onSave={async (updates) => {
            const saved = await saveProfileChanges(updates);
            if (saved) setIsEditingProfile(false);
            return saved;
          }}
        />
      )}
      {profileMedia && (
        <MediaLightbox
          items={[
            {
              src:
                profileMedia === 'avatar'
                  ? targetUser.avatar
                  : targetUser.coverImage,
              kind: 'image',
              alt: profileMedia === 'avatar' ? 'Ảnh đại diện' : 'Ảnh bìa',
            },
          ]}
          onClose={() => setProfileMedia(null)}
        />
      )}
      {galleryPreview && (
        <MediaLightbox
          items={galleryPreview.items}
          initialIndex={galleryPreview.index}
          onClose={() => setGalleryPreview(null)}
        />
      )}
    </div>
  );
};
