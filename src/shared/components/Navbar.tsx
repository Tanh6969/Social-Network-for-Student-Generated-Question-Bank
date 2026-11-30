import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router';
import { useApp } from '../../features/demo/context/AppContext';
import { AvatarWithFrame } from './AvatarWithFrame';
import {
  Search,
  Home,
  BookOpen,
  Gamepad2,
  Users,
  CheckSquare,
  Grid,
  MessageCircle,
  Bell,
  Moon,
  Sun,
  User as UserIcon,
  Settings,
  Sparkles,
  HelpCircle,
  LogOut,
  X,
  FileCode,
  FilePlus,
  Database,
  FileText,
} from 'lucide-react';
import { MainTab } from '../../features/demo/types';
import { proposalGateway } from '../../features/proposals/proposalGateway';
import {
  countPendingReviewable,
  useReviewableSessions,
} from '../../features/proposals/reviewQuery';
import { useQueryClient } from '@tanstack/react-query';
import { isApiSession } from '../../api/session-mode';
import { prefetchBank } from '../../features/bank/bankQuery';
import { searchApi, type SearchResultItemDto } from '../../api/search';

interface SearchSuggestionItem {
  id: string;
  kind: 'USER' | 'GROUP' | 'SUBJECT' | 'SESSION' | 'POST' | 'QUESTION';
  title: string;
  subtitle: string;
  imageUrl?: string;
  onSelect: () => void;
}

export const Navbar: React.FC = () => {
  const {
    currentUser,
    role,
    activeTab,
    setActiveTab,
    setViewingUserId,
    isDarkMode,
    toggleDarkMode,
    searchQuery,
    setSearchQuery,
    savedSearches,
    trendingSearches,
    removeSavedSearch,
    clearAllSavedSearches,
    triggerSearch,
    conversations,
    openChatDock,
    notifications,
    notificationsHasMore,
    loadMoreNotifications,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    unreadNotificationsCount,
    pendingFriendRequestsCount,
    openPostById,
    allUsers,
    posts,
    friendStatuses,
    isBlockedEitherWay,
    setActivePostDetail,
    setActiveQuizQuestion,
    sessions,
    questions,
    setIsTourGuideOpen,
    switchRole,
    logout
  } = useApp();
  const navigate = useNavigate();

  // Rê chuột / focus vào Ngân hàng đề thì tải trước dữ liệu (bỏ qua nếu cache còn mới).
  const queryClient = useQueryClient();
  const prefetchBankData = () => {
    if (isApiSession()) void prefetchBank(queryClient, currentUser.id);
  };
  const apiSession = isApiSession();
  const reviewableQuery = useReviewableSessions(
    currentUser.id,
    apiSession && role === 'LECTURER',
  );

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMessengerOpen, setIsMessengerOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isGridMenuOpen, setIsGridMenuOpen] = useState(false);
  const [apiSuggestionItems, setApiSuggestionItems] = useState<
    SearchResultItemDto[]
  >([]);
  const [isSuggestLoading, setIsSuggestLoading] = useState(false);

  const trimmedSearchQuery = searchQuery.trim();

  useEffect(() => {
    if (!apiSession || !trimmedSearchQuery) {
      setApiSuggestionItems([]);
      setIsSuggestLoading(false);
      return;
    }
    let cancelled = false;
    setIsSuggestLoading(true);
    const timer = window.setTimeout(() => {
      Promise.allSettled([
        searchApi.search({ query: trimmedSearchQuery, type: 'ALL', limit: 8 }),
        searchApi.search({ query: trimmedSearchQuery, type: 'USER', limit: 5 }),
      ])
        .then(([allRes, userRes]) => {
          if (cancelled) return;
          const allItems =
            allRes.status === 'fulfilled' ? allRes.value.items : [];
          const userItems =
            userRes.status === 'fulfilled' ? userRes.value.items : [];
          setApiSuggestionItems([...userItems, ...allItems]);
        })
        .catch(() => {
          if (!cancelled) setApiSuggestionItems([]);
        })
        .finally(() => {
          if (!cancelled) setIsSuggestLoading(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [apiSession, trimmedSearchQuery]);

  const liveSuggestions = useMemo<SearchSuggestionItem[]>(() => {
    const q = trimmedSearchQuery.toLowerCase();
    if (!q) return [];
    const results: SearchSuggestionItem[] = [];
    const seenKeys = new Set<string>();
    const pushItem = (item: SearchSuggestionItem) => {
      if (seenKeys.has(item.id) || results.length >= 9) return;
      seenKeys.add(item.id);
      results.push(item);
    };

    // 1. Kết quả trực tiếp từ API tìm kiếm (USER, SUBJECT, SESSION, POST, QUESTION)
    for (const dto of apiSuggestionItems) {
      if (dto.user?.user_id != null) {
        const uid = String(dto.user.user_id);
        if (isBlockedEitherWay(uid)) continue;
        const isFriend = friendStatuses[uid] === 'FRIEND';
        const roleLabel =
          dto.user.role === 'LECTURER' ? 'Giảng viên' : 'Sinh viên';
        const detailPart =
          dto.user.major ||
          dto.user.school_faculty ||
          dto.user.student_lecturer_code ||
          'UniSocial';
        pushItem({
          id: `user-${uid}`,
          kind: 'USER',
          title: dto.user.full_name || `Người dùng #${uid}`,
          subtitle: `${roleLabel} · ${detailPart}${isFriend ? ' · Bạn bè' : ''}`,
          imageUrl: dto.user.avatar_url || '/default-avatar.svg',
          onSelect: () => {
            setIsSearchOpen(false);
            setViewingUserId(uid === currentUser.id ? null : uid);
            setActiveTab('profile');
          },
        });
      } else if (dto.subject?.subject_id != null) {
        const sid = dto.subject.subject_id;
        pushItem({
          id: `subject-${sid}`,
          kind: 'SUBJECT',
          title: dto.subject.subject_name || `Môn học #${sid}`,
          subtitle: `Môn học${dto.subject.subject_code ? ` · ${dto.subject.subject_code}` : ''}`,
          onSelect: () => {
            setIsSearchOpen(false);
            navigate(`/bank?subject=${sid}`);
          },
        });
      } else if (dto.session?.session_id != null) {
        const sessId = dto.session.session_id;
        pushItem({
          id: `session-${sessId}`,
          kind: 'SESSION',
          title: dto.session.title || `Bộ câu hỏi #${sessId}`,
          subtitle: `Bộ câu hỏi · ${dto.session.subject_name || 'Ôn tập'}${
            dto.session.question_count != null
              ? ` · ${dto.session.question_count} câu hỏi`
              : ''
          }`,
          onSelect: () => {
            setIsSearchOpen(false);
            navigate(`/bank?session=${sessId}`);
          },
        });
      } else if (dto.post?.post_id != null) {
        const pid = dto.post.post_id;
        const snippet = (dto.post.content || 'Bài viết chia sẻ')
          .replace(/\s+/g, ' ')
          .trim();
        pushItem({
          id: `post-${pid}`,
          kind: 'POST',
          title: snippet,
          subtitle: `Bài viết · ${dto.post.author_name || 'Thành viên'}${
            dto.post.react_count
              ? ` · ${dto.post.react_count} lượt thích`
              : ''
          }`,
          imageUrl:
            dto.post.media_urls?.[0] ||
            dto.post.author_avatar_url ||
            '/default-avatar.svg',
          onSelect: () => {
            setIsSearchOpen(false);
            void openPostById(pid);
          },
        });
      } else if (dto.question?.question_id != null) {
        const qid = dto.question.question_id;
        const snippet = (dto.question.content || 'Câu hỏi trắc nghiệm')
          .replace(/\s+/g, ' ')
          .trim();
        pushItem({
          id: `question-${qid}`,
          kind: 'QUESTION',
          title: snippet,
          subtitle: `Câu hỏi · ${dto.question.subject_name || 'Ngân hàng đề'}`,
          onSelect: () => {
            setIsSearchOpen(false);
            if (dto.question?.session_id != null) {
              navigate(`/bank?session=${dto.question.session_id}`);
            } else {
              triggerSearch(trimmedSearchQuery);
            }
          },
        });
      }
    }

    // 2. Gợi ý tức thì từ danh sách người dùng đã biết trong bộ nhớ
    for (const u of allUsers) {
      if (isBlockedEitherWay(u.id)) continue;
      if (
        u.name.toLowerCase().includes(q) ||
        u.classOrTitle.toLowerCase().includes(q) ||
        u.faculty.toLowerCase().includes(q)
      ) {
        const isFriend = friendStatuses[u.id] === 'FRIEND';
        const roleLabel = u.role === 'LECTURER' ? 'Giảng viên' : 'Sinh viên';
        const meta =
          u.classOrTitle ||
          u.faculty ||
          (u.followersCount > 0
            ? `${u.followersCount} người theo dõi`
            : 'UniSocial');
        pushItem({
          id: `user-${u.id}`,
          kind: 'USER',
          title: u.name,
          subtitle: `${roleLabel} · ${meta}${isFriend ? ' · Bạn bè' : ''}`,
          imageUrl: u.avatar || '/default-avatar.svg',
          onSelect: () => {
            setIsSearchOpen(false);
            setViewingUserId(u.id === currentUser.id ? null : u.id);
            setActiveTab('profile');
          },
        });
      }
    }

    // 3. Gợi ý Nhóm chat (GROUP conversations)
    for (const conv of conversations) {
      if (
        conv.type === 'GROUP' &&
        conv.partner.name.toLowerCase().includes(q)
      ) {
        const memberCount = conv.memberCount ?? conv.members?.length ?? 3;
        pushItem({
          id: `group-${conv.id}`,
          kind: 'GROUP',
          title: conv.partner.name,
          subtitle: `Nhóm chat · ${memberCount} thành viên`,
          imageUrl: conv.partner.avatar || '/default-avatar.svg',
          onSelect: () => {
            setIsSearchOpen(false);
            setViewingUserId(null);
            setActiveTab('messenger');
          },
        });
      }
    }

    // 4. Gợi ý Bộ câu hỏi / Phiên ôn tập trong bộ nhớ
    for (const sess of sessions) {
      if (
        sess.title.toLowerCase().includes(q) ||
        sess.subject.toLowerCase().includes(q) ||
        sess.chapter.toLowerCase().includes(q)
      ) {
        pushItem({
          id: `session-${sess.id}`,
          kind: 'SESSION',
          title: sess.title,
          subtitle: `Bộ câu hỏi · ${sess.subject} · ${sess.questions.length} câu hỏi`,
          onSelect: () => {
            setIsSearchOpen(false);
            setViewingUserId(null);
            setActiveTab('bank');
          },
        });
      }
    }

    // 5. Gợi ý Bài viết trên bảng tin
    for (const post of posts) {
      if (isBlockedEitherWay(post.author.id)) continue;
      if (
        post.content.toLowerCase().includes(q) ||
        post.author.name.toLowerCase().includes(q) ||
        Boolean(post.subjectTag?.toLowerCase().includes(q))
      ) {
        const snippet =
          post.content.replace(/\s+/g, ' ').trim() ||
          `Bài viết của ${post.author.name}`;
        pushItem({
          id: `post-${post.id}`,
          kind: 'POST',
          title: snippet,
          subtitle: `Bài viết · ${post.author.name}${
            post.likesCount > 0 ? ` · ${post.likesCount} lượt thích` : ''
          }`,
          imageUrl:
            post.mediaUrls?.[0] || post.author.avatar || '/default-avatar.svg',
          onSelect: () => {
            setIsSearchOpen(false);
            setActivePostDetail(post);
          },
        });
      }
    }

    // 6. Gợi ý Câu hỏi trong ngân hàng
    for (const question of questions) {
      if (
        question.content.toLowerCase().includes(q) ||
        question.subject.toLowerCase().includes(q) ||
        question.chapter.toLowerCase().includes(q)
      ) {
        pushItem({
          id: `question-${question.id}`,
          kind: 'QUESTION',
          title: question.content.replace(/\s+/g, ' ').trim(),
          subtitle: `Câu hỏi · ${question.subject} · ${question.chapter}`,
          onSelect: () => {
            setIsSearchOpen(false);
            setActiveQuizQuestion(question);
          },
        });
      }
    }

    return results;
  }, [
    trimmedSearchQuery,
    apiSuggestionItems,
    allUsers,
    conversations,
    sessions,
    posts,
    questions,
    friendStatuses,
    isBlockedEitherWay,
    currentUser.id,
    setViewingUserId,
    setActiveTab,
    navigate,
    openPostById,
    setActivePostDetail,
    setActiveQuizQuestion,
    triggerSearch,
  ]);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const messengerRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const gridMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
      if (messengerRef.current && !messengerRef.current.contains(e.target as Node)) {
        setIsMessengerOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotificationsOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
      if (gridMenuRef.current && !gridMenuRef.current.contains(e.target as Node)) {
        setIsGridMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Phiên thật: đếm từ GET /lecturer/sessions/reviewable; phiên demo: đếm từ kho demo.
  const mockPendingCount = proposalGateway.countPendingSessions() ?? 0;
  const pendingSessionsCount = apiSession
    ? role === 'LECTURER'
      ? countPendingReviewable(reviewableQuery.data)
      : 0
    : Math.max(
        sessions.filter((s) => s.status === 'PENDING').length,
        mockPendingCount,
      );
  const needEditCount = questions.filter((q) => q.status === 'NEED_EDIT').length;
  const unreadMessagesCount = conversations.reduce((acc, c) => acc + c.unreadCount, 0);

  const closeAllDropdowns = () => {
    setIsSearchOpen(false);
    setIsMessengerOpen(false);
    setIsNotificationsOpen(false);
    setIsUserMenuOpen(false);
    setIsGridMenuOpen(false);
  };

  const toggleSearch = (open: boolean) => {
    if (open) {
      setIsMessengerOpen(false);
      setIsNotificationsOpen(false);
      setIsUserMenuOpen(false);
      setIsGridMenuOpen(false);
    }
    setIsSearchOpen(open);
  };

  const toggleGridMenu = () => {
    const next = !isGridMenuOpen;
    if (next) {
      setIsMessengerOpen(false);
      setIsNotificationsOpen(false);
      setIsUserMenuOpen(false);
      setIsSearchOpen(false);
    }
    setIsGridMenuOpen(next);
  };

  const toggleMessenger = () => {
    const next = !isMessengerOpen;
    if (next) {
      setIsGridMenuOpen(false);
      setIsNotificationsOpen(false);
      setIsUserMenuOpen(false);
      setIsSearchOpen(false);
    }
    setIsMessengerOpen(next);
  };

  const toggleNotifications = () => {
    const next = !isNotificationsOpen;
    if (next) {
      setIsGridMenuOpen(false);
      setIsMessengerOpen(false);
      setIsUserMenuOpen(false);
      setIsSearchOpen(false);
    }
    setIsNotificationsOpen(next);
  };

  const toggleUserMenu = () => {
    const next = !isUserMenuOpen;
    if (next) {
      setIsGridMenuOpen(false);
      setIsMessengerOpen(false);
      setIsNotificationsOpen(false);
      setIsSearchOpen(false);
    }
    setIsUserMenuOpen(next);
  };

  const handleTabClick = (tab: MainTab) => {
    closeAllDropdowns();
    setViewingUserId(null);
    setActiveTab(tab);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      triggerSearch(searchQuery);
      setIsSearchOpen(false);
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-[100] h-14 bg-fb-card border-b border-fb-divider px-4 flex items-center justify-between shadow-xs select-none">
      {/* LEFT: Logo & Search */}
      <div className="flex items-center gap-4 flex-1 basis-0 min-w-0">
        <div
          onClick={() => handleTabClick('feed')}
          className="flex items-center gap-2 cursor-pointer group"
        >
          <div className="w-10 h-10 shrink-0 rounded-xl bg-fb-blue flex items-center justify-center text-white">
            <span className="font-bold text-xl tracking-tighter">U</span>
          </div>
          <span className="hidden sm:inline font-bold text-lg text-fb-text tracking-tight">
            Uni<span className="text-fb-blue">Social</span>
          </span>
        </div>

        {/* Search bar with dropdown */}
        <div ref={searchContainerRef} className="relative flex-1 max-w-[260px]">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-fb-text-2 pointer-events-none" />
            <input
              type="text"
              placeholder="Tìm kiếm môn học, bài viết..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!isSearchOpen) toggleSearch(true);
              }}
              onFocus={() => toggleSearch(true)}
              className="w-full h-10 pl-9 pr-8 rounded-full bg-fb-input text-sm text-fb-text placeholder-fb-text-2 focus:outline-hidden focus:ring-2 focus:ring-fb-blue transition-shadow"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-fb-text-3 hover:text-fb-text-2"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>

          {/* Search Dropdown (SOC.14) */}
          {isSearchOpen && (
            <div className="absolute top-12 left-0 w-84 sm:w-92 bg-fb-card rounded-xl shadow-2xl border border-fb-divider p-2.5 z-[110] animate-in fade-in zoom-in-95 duration-150">
              {trimmedSearchQuery ? (
                <div className="space-y-1 max-h-[72vh] overflow-y-auto">
                  {liveSuggestions.map((item) => (
                    <div
                      key={item.id}
                      onClick={item.onSelect}
                      className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-fb-hover cursor-pointer transition group"
                    >
                      <div className="w-9 h-9 rounded-full bg-fb-btn group-hover:bg-fb-btn-hover flex items-center justify-center text-fb-text-2 shrink-0 transition">
                        <Search className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm text-fb-text line-clamp-2 leading-snug">
                          {item.title}
                        </p>
                        <p className="text-xs text-fb-text-2 truncate mt-0.5">
                          {item.subtitle}
                        </p>
                      </div>
                      <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-fb-divider/60 bg-fb-input flex items-center justify-center">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : item.kind === 'GROUP' ? (
                          <Users className="w-5 h-5 text-fb-blue" />
                        ) : item.kind === 'SUBJECT' ||
                          item.kind === 'SESSION' ? (
                          <BookOpen className="w-5 h-5 text-fb-blue" />
                        ) : (
                          <FileText className="w-5 h-5 text-fb-text-2" />
                        )}
                      </div>
                    </div>
                  ))}

                  {isSuggestLoading && liveSuggestions.length === 0 && (
                    <p className="text-xs text-fb-text-2 px-3 py-3 text-center">
                      Đang tìm gợi ý cho "{trimmedSearchQuery}"...
                    </p>
                  )}

                  <div
                    onClick={() => {
                      triggerSearch(trimmedSearchQuery);
                      setIsSearchOpen(false);
                    }}
                    className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-fb-hover cursor-pointer transition text-fb-blue"
                  >
                    <div className="w-9 h-9 rounded-full bg-fb-blue-soft flex items-center justify-center text-fb-blue shrink-0">
                      <Search className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-semibold truncate">
                      Tìm tất cả kết quả cho "{trimmedSearchQuery}"
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs text-fb-text-2 font-semibold px-2 mb-2">
                    <span>Tìm kiếm gần đây</span>
                    {savedSearches.length > 0 && (
                      <button
                        onClick={clearAllSavedSearches}
                        className="text-fb-blue hover:underline"
                      >
                        Xóa tất cả
                      </button>
                    )}
                  </div>

                  {savedSearches.length > 0 ? (
                    <div className="space-y-1 mb-3">
                      {savedSearches.map((term, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-fb-hover cursor-pointer text-sm text-fb-text"
                          onClick={() => {
                            triggerSearch(term);
                            setIsSearchOpen(false);
                          }}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <Search className="w-3.5 h-3.5 text-fb-text-3 shrink-0" />
                            <span className="truncate">{term}</span>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeSavedSearch(term);
                            }}
                            className="text-fb-text-3 hover:text-fb-text-2 p-1"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-fb-text-3 px-2 py-1">
                      Chưa có lịch sử tìm kiếm
                    </p>
                  )}

                  <div className="border-t border-fb-divider pt-2">
                    <span className="text-xs text-fb-text-2 font-semibold px-2 block mb-1.5">
                      Xu hướng ôn thi
                    </span>
                    <div className="flex flex-wrap gap-1.5 px-1">
                      {trendingSearches.map((trend) => (
                        <button
                          key={trend}
                          onClick={() => {
                            triggerSearch(trend);
                            setIsSearchOpen(false);
                          }}
                          className="text-xs px-2.5 py-1 bg-fb-input text-fb-text rounded-full hover:bg-fb-blue-soft hover:text-fb-blue transition"
                        >
                          {trend}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* CENTER: Big Tab Icons with Facebook Underline */}
      <nav className="hidden md:flex items-center justify-center w-full max-w-[600px] h-full">
        {/* Trang chủ */}
        <button
          onClick={() => handleTabClick('feed')}
          className={`relative flex items-center justify-center flex-1 transition-colors ${
            activeTab === 'feed'
              ? 'h-full text-fb-blue border-b-[3px] border-fb-blue'
              : 'h-12 my-1 rounded-lg text-fb-text-2 hover:bg-fb-hover'
          }`}
          title="Trang chủ"
        >
          <Home className={`w-6 h-6 ${activeTab === 'feed' ? 'stroke-[2.5]' : ''}`} />
        </button>

        {/* NẾU LÀ GIẢNG VIÊN: ĐƯA 2 TAB KIỂM DUYỆT CÂU HỎI & NGÂN HÀNG ĐỀ LÊN TRƯỚC */}
        {role === 'LECTURER' ? (
          <>
            {/* Kiểm duyệt câu hỏi */}
            <button
              onClick={() => handleTabClick('review')}
              className={`relative flex items-center justify-center flex-1 transition-colors ${
                activeTab === 'review'
                  ? 'h-full text-fb-blue border-b-[3px] border-fb-blue'
                  : 'h-12 my-1 rounded-lg text-fb-text-2 hover:bg-fb-hover'
              }`}
              title="Chọn câu vào ngân hàng đề"
            >
              <CheckSquare className={`w-6 h-6 ${activeTab === 'review' ? 'stroke-[2.5]' : ''}`} />
              {pendingSessionsCount > 0 && (
                <span className="absolute top-2 right-3 px-1.5 py-0.5 text-xs font-bold bg-fb-danger text-white rounded-full animate-pulse-subtle">
                  {pendingSessionsCount}
                </span>
              )}
            </button>

            {/* Quản lý đề thi & Xuất file */}
            <button
              onClick={() => handleTabClick('exams')}
              className={`relative flex items-center justify-center flex-1 transition-colors ${
                activeTab === 'exams'
                  ? 'h-full text-fb-blue border-b-[3px] border-fb-blue'
                  : 'h-12 my-1 rounded-lg text-fb-text-2 hover:bg-fb-hover'
              }`}
              title="Quản lý đề thi & Xuất file"
            >
              <Database className={`w-6 h-6 ${activeTab === 'exams' ? 'stroke-[2.5]' : ''}`} />
            </button>

            {/* Đề xuất câu hỏi */}
            <button
              onClick={() => handleTabClick('propose')}
              className={`relative flex items-center justify-center flex-1 transition-colors ${
                activeTab === 'propose'
                  ? 'h-full text-fb-blue border-b-[3px] border-fb-blue'
                  : 'h-12 my-1 rounded-lg text-fb-text-2 hover:bg-fb-hover'
              }`}
              title="Đề xuất phiên câu hỏi thi (Sessions)"
            >
              <FilePlus className={`w-6 h-6 ${activeTab === 'propose' ? 'stroke-[2.5]' : ''}`} />
            </button>

            {/* Ngân hàng đề chung & Làm thử */}
            <button
              onClick={() => handleTabClick('bank')}
              onMouseEnter={prefetchBankData}
              onFocus={prefetchBankData}
              className={`relative flex items-center justify-center flex-1 transition-colors ${
                activeTab === 'bank'
                  ? 'h-full text-fb-blue border-b-[3px] border-fb-blue'
                  : 'h-12 my-1 rounded-lg text-fb-text-2 hover:bg-fb-hover'
              }`}
              title="Ngân hàng đề chung & Làm thử"
            >
              <BookOpen className={`w-6 h-6 ${activeTab === 'bank' ? 'stroke-[2.5]' : ''}`} />
            </button>
          </>
        ) : (
          <>
            {/* Đề xuất câu hỏi */}
            <button
              onClick={() => handleTabClick('propose')}
              className={`relative flex items-center justify-center flex-1 transition-colors ${
                activeTab === 'propose'
                  ? 'h-full text-fb-blue border-b-[3px] border-fb-blue'
                  : 'h-12 my-1 rounded-lg text-fb-text-2 hover:bg-fb-hover'
              }`}
              title="Đề xuất phiên câu hỏi thi (Sessions)"
            >
              <FilePlus className={`w-6 h-6 ${activeTab === 'propose' ? 'stroke-[2.5]' : ''}`} />
            </button>

            {/* Ngân hàng đề */}
            <button
              onClick={() => handleTabClick('bank')}
              onMouseEnter={prefetchBankData}
              onFocus={prefetchBankData}
              className={`relative flex items-center justify-center flex-1 transition-colors ${
                activeTab === 'bank'
                  ? 'h-full text-fb-blue border-b-[3px] border-fb-blue'
                  : 'h-12 my-1 rounded-lg text-fb-text-2 hover:bg-fb-hover'
              }`}
              title="Ngân hàng đề & Làm thử"
            >
              <BookOpen className={`w-6 h-6 ${activeTab === 'bank' ? 'stroke-[2.5]' : ''}`} />
            </button>
          </>
        )}

        {/* Minigame */}
        <button
          onClick={() => handleTabClick('game')}
          className={`relative flex items-center justify-center flex-1 transition-colors ${
            activeTab === 'game'
              ? 'h-full text-fb-blue border-b-[3px] border-fb-blue'
              : 'h-12 my-1 rounded-lg text-fb-text-2 hover:bg-fb-hover'
          }`}
          title="Minigame dự đoán & Bảng xếp hạng"
        >
          <Gamepad2 className={`w-6 h-6 ${activeTab === 'game' ? 'stroke-[2.5]' : ''}`} />
        </button>

        {/* Bạn bè */}
        <button
          onClick={() => handleTabClick('friends')}
          className={`relative flex items-center justify-center flex-1 transition-colors ${
            activeTab === 'friends'
              ? 'h-full text-fb-blue border-b-[3px] border-fb-blue'
              : 'h-12 my-1 rounded-lg text-fb-text-2 hover:bg-fb-hover'
          }`}
          title="Bạn bè & Giảng viên"
        >
          <Users className={`w-6 h-6 ${activeTab === 'friends' ? 'stroke-[2.5]' : ''}`} />
          {pendingFriendRequestsCount > 0 && (
            <span className="absolute top-1.5 right-[calc(50%-18px)] bg-fb-danger text-white text-[11px] font-bold px-1 min-w-[18px] h-[18px] rounded-full flex items-center justify-center pointer-events-none shadow-xs">
              {pendingFriendRequestsCount > 99 ? '99+' : pendingFriendRequestsCount}
            </span>
          )}
        </button>
      </nav>

      {/* RIGHT: Action Round Buttons */}
      <div className="flex items-center justify-end gap-2 flex-1 basis-0">
        {/* Quick Dark/Light Toggle */}
        <button
          onClick={toggleDarkMode}
          className="w-10 h-10 rounded-full bg-fb-btn hover:bg-fb-btn-hover flex items-center justify-center text-fb-text transition cursor-pointer"
          title={isDarkMode ? 'Chuyển sang Chế độ sáng' : 'Chuyển sang Chế độ tối'}
        >
          {isDarkMode ? (
            <Sun className="w-5 h-5 text-fb-warning" />
          ) : (
            <Moon className="w-5 h-5 text-fb-text" />
          )}
        </button>

        {/* 9-dot Menu */}
        <div ref={gridMenuRef} className="relative">
          <button
            onClick={toggleGridMenu}
            className="w-10 h-10 rounded-full bg-fb-btn hover:bg-fb-btn-hover flex items-center justify-center text-fb-text transition cursor-pointer"
            title="Menu Chức năng"
          >
            <Grid className="w-5 h-5" />
          </button>

          {isGridMenuOpen && (
            <div className="fixed top-14 right-1 sm:right-2 w-[calc(100vw-0.5rem)] sm:w-80 max-w-xs sm:max-w-sm bg-fb-card rounded-lg shadow-2xl border border-fb-divider p-3 z-[120] animate-in fade-in slide-in-from-top-2 duration-150">
              <h3 className="font-bold text-fb-text px-2 mb-2 text-sm">
                Tính năng hệ thống
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {role === 'LECTURER' ? (
                  <>
                    <button
                      onClick={() => {
                        handleTabClick('review');
                        setIsGridMenuOpen(false);
                      }}
                      className="p-2.5 rounded-lg bg-fb-blue-soft hover:bg-fb-blue/20 text-left transition"
                    >
                      <CheckSquare className="w-5 h-5 text-fb-blue mb-1" />
                      <span className="font-semibold block text-fb-blue">Chọn câu vào ngân hàng đề</span>
                      <span className="text-xs text-fb-text-2">Thẩm định phiên</span>
                    </button>

                    <button
                      onClick={() => {
                        handleTabClick('exams');
                        setIsGridMenuOpen(false);
                      }}
                      className="p-2.5 rounded-lg bg-fb-blue-soft hover:bg-fb-blue/20 text-left transition"
                    >
                      <Database className="w-5 h-5 text-fb-blue mb-1" />
                      <span className="font-semibold block text-fb-blue">Quản lý đề thi</span>
                      <span className="text-xs text-fb-text-2">Tạo & xuất dữ liệu</span>
                    </button>

                    <button
                      onClick={() => {
                        handleTabClick('propose');
                        setIsGridMenuOpen(false);
                      }}
                      className="p-2.5 rounded-lg bg-fb-input hover:bg-fb-success-soft text-left transition"
                    >
                      <FilePlus className="w-5 h-5 text-fb-success mb-1" />
                      <span className="font-semibold block text-fb-text">Đề xuất câu hỏi</span>
                      <span className="text-xs text-fb-text-2">Biên soạn & duyệt</span>
                    </button>

                    <button
                      onClick={() => {
                        handleTabClick('bank');
                        setIsGridMenuOpen(false);
                      }}
                      className="p-2.5 rounded-lg bg-fb-input hover:bg-fb-blue-soft text-left transition"
                    >
                      <BookOpen className="w-5 h-5 text-fb-blue mb-1" />
                      <span className="font-semibold block text-fb-text">Ngân hàng đề</span>
                      <span className="text-xs text-fb-text-2">Đóng góp & ôn tập</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        handleTabClick('bank');
                        setIsGridMenuOpen(false);
                      }}
                      className="p-2.5 rounded-lg bg-fb-input hover:bg-fb-blue-soft text-left transition"
                    >
                      <BookOpen className="w-5 h-5 text-fb-blue mb-1" />
                      <span className="font-semibold block text-fb-text">Ngân hàng đề</span>
                      <span className="text-xs text-fb-text-2">Đóng góp & ôn tập</span>
                    </button>

                    <button
                      onClick={() => {
                        handleTabClick('propose');
                        setIsGridMenuOpen(false);
                      }}
                      className="p-2.5 rounded-lg bg-fb-input hover:bg-fb-success-soft text-left transition"
                    >
                      <FilePlus className="w-5 h-5 text-fb-success mb-1" />
                      <span className="font-semibold block text-fb-text">Đề xuất câu hỏi</span>
                      <span className="text-xs text-fb-text-2">Biên soạn & duyệt</span>
                    </button>

                    <button
                      onClick={() => {
                        handleTabClick('exams');
                        setIsGridMenuOpen(false);
                      }}
                      className="p-2.5 rounded-lg bg-fb-input hover:bg-fb-blue-soft text-left transition"
                    >
                      <Database className="w-5 h-5 text-fb-blue mb-1" />
                      <span className="font-semibold block text-fb-text">Quản lý đề thi</span>
                      <span className="text-xs text-fb-text-2">Tạo & xuất dữ liệu</span>
                    </button>
                  </>
                )}

                <button
                  onClick={() => {
                    handleTabClick('cosmetics');
                    setIsGridMenuOpen(false);
                  }}
                  className="p-2.5 rounded-lg bg-fb-input hover:bg-fb-warning-soft text-left transition"
                >
                  <Sparkles className="w-5 h-5 text-fb-warning mb-1" />
                  <span className="font-semibold block text-fb-text">Kho vật phẩm</span>
                  <span className="text-xs text-fb-text-2">Khung & hiệu ứng</span>
                </button>

                <button
                  onClick={() => {
                    handleTabClick('game');
                    setIsGridMenuOpen(false);
                  }}
                  className="p-2.5 rounded-lg bg-fb-input hover:bg-fb-success-soft text-left transition"
                >
                  <Gamepad2 className="w-5 h-5 text-fb-success mb-1" />
                  <span className="font-semibold block text-fb-text">Minigame tuần</span>
                  <span className="text-xs text-fb-text-2">Dự đoán & Bảng vàng</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Messenger Icon & Dropdown (MSG.01) */}
        <div ref={messengerRef} className="relative">
          <button
            onClick={toggleMessenger}
            className="relative w-10 h-10 rounded-full bg-fb-btn hover:bg-fb-btn-hover flex items-center justify-center text-fb-text transition cursor-pointer"
            title="Messenger"
          >
            <MessageCircle className="w-5 h-5" />
            {unreadMessagesCount > 0 && (
              <span className="absolute -top-1 -right-1 px-1.5 py-0.2 text-xs font-bold bg-fb-danger text-white rounded-full">
                {unreadMessagesCount}
              </span>
            )}
          </button>

          {isMessengerOpen && (
            <div className="fixed top-14 right-1 sm:right-2 w-[calc(100vw-0.5rem)] sm:w-96 max-w-sm sm:max-w-md bg-fb-card rounded-lg shadow-2xl border border-fb-divider p-3 z-[120] animate-in fade-in slide-in-from-top-2 duration-150 max-h-[calc(100vh-4.5rem)] flex flex-col">
              <div className="flex items-center justify-between px-2 mb-2 shrink-0">
                <h3 className="font-bold text-fb-text text-lg">Đoạn chat</h3>
                <button
                  onClick={() => {
                    handleTabClick('messenger');
                    setIsMessengerOpen(false);
                  }}
                  className="text-xs text-fb-blue hover:underline font-semibold"
                >
                  Xem tất cả trong Messenger
                </button>
              </div>

              <div className="divide-y divide-fb-divider overflow-y-auto max-h-[60vh] flex-1">
                {conversations.map((conv) => (
                  <div
                    key={conv.id}
                    onClick={() => {
                      openChatDock(conv.partner.id);
                      setIsMessengerOpen(false);
                    }}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-fb-hover cursor-pointer transition"
                  >
                    <AvatarWithFrame user={conv.partner} size="md" />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-baseline">
                        <p className="font-semibold text-sm text-fb-text truncate">
                          {conv.partner.name}
                        </p>
                        <span className="text-xs text-fb-text-3">{conv.lastMessageTime}</span>
                      </div>
                      <p className="text-xs text-fb-text-2 truncate">
                        {conv.lastMessage}
                      </p>
                    </div>
                    {conv.unreadCount > 0 && (
                      <span className="w-2.5 h-2.5 rounded-full bg-fb-blue shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Notifications Icon & Dropdown (NOTI.01) */}
        <div ref={notifRef} className="relative">
          <button
            onClick={toggleNotifications}
            className="relative w-10 h-10 rounded-full bg-fb-btn hover:bg-fb-btn-hover flex items-center justify-center text-fb-text transition cursor-pointer"
            title="Thông báo"
          >
            <Bell className="w-5 h-5" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -top-1 -right-1 px-1.5 py-0.2 text-xs font-bold bg-fb-danger text-white rounded-full">
                {unreadNotificationsCount}
              </span>
            )}
          </button>

          {isNotificationsOpen && (
            <div className="fixed top-14 right-1 sm:right-2 w-[calc(100vw-0.5rem)] sm:w-96 max-w-sm sm:max-w-md bg-fb-card rounded-lg shadow-2xl border border-fb-divider p-3 z-[120] animate-in fade-in slide-in-from-top-2 duration-150 max-h-[calc(100vh-4.5rem)] flex flex-col">
              <div className="flex items-center justify-between px-2 mb-2 shrink-0">
                <h3 className="font-bold text-fb-text text-lg">Thông báo</h3>
                {unreadNotificationsCount > 0 && (
                  <button
                    onClick={markAllNotificationsAsRead}
                    className="text-xs text-fb-blue hover:underline font-semibold"
                  >
                    Đọc tất cả
                  </button>
                )}
              </div>

              <div className="divide-y divide-fb-divider overflow-y-auto max-h-[60vh] flex-1">
                {notifications.map((notif) => (
                  <div
                    key={notif.id}
                    onClick={() => {
                      markNotificationAsRead(notif.id);
                      if (notif.targetType === 'POST' && notif.targetId) {
                        void openPostById(Number(notif.targetId));
                      } else if (notif.targetType === 'USER' && notif.targetId) {
                        setViewingUserId(notif.targetId);
                        setActiveTab('profile');
                      } else if (notif.targetType === 'CONVERSATION') {
                        handleTabClick('messenger');
                      } else if (notif.type === 'QUESTION_APPROVED') {
                        handleTabClick('bank');
                      } else if (notif.type === 'FRIEND_REQUEST') {
                        handleTabClick('friends');
                      } else if (notif.type === 'MINIGAME_WIN') {
                        handleTabClick('game');
                      } else if (notif.type === 'LECTURER_NOTE') {
                        handleTabClick('feed');
                      }
                      setIsNotificationsOpen(false);
                    }}
                    className={`flex items-start gap-3 p-2.5 rounded-lg cursor-pointer transition ${
                      notif.isRead
                        ? 'hover:bg-fb-hover/50 opacity-80'
                        : 'bg-fb-blue-soft/60 hover:bg-fb-blue/20 font-medium'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-fb-blue-soft text-fb-blue flex items-center justify-center shrink-0">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-fb-text">
                        {notif.title}
                      </p>
                      <p className="text-xs text-fb-text-2 line-clamp-2 mt-0.5">
                        {notif.message}
                      </p>
                      <span className="text-xs text-fb-text-3 mt-1 block">
                        {notif.timestamp}
                      </span>
                    </div>
                    {!notif.isRead && (
                      <span className="w-2.5 h-2.5 rounded-full bg-fb-blue shrink-0 mt-1" />
                    )}
                  </div>
                ))}
                {notificationsHasMore && (
                  <button type="button" onClick={loadMoreNotifications}
                    className="w-full p-3 text-center text-xs font-semibold text-fb-blue hover:bg-fb-hover">
                    Xem thêm thông báo
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Avatar & Menu (USER.06) */}
        <div ref={userMenuRef} className="relative">
          <AvatarWithFrame
            user={currentUser}
            size="md"
            onClick={toggleUserMenu}
          />

          {isUserMenuOpen && (
            <div className="fixed top-14 right-1 sm:right-2 w-[calc(100vw-0.5rem)] sm:w-80 max-w-xs sm:max-w-sm bg-fb-card rounded-lg shadow-2xl border border-fb-divider p-2 z-[120] animate-in fade-in slide-in-from-top-2 duration-150 max-h-[calc(100vh-4.5rem)] flex flex-col">
              {/* Profile Card */}
              <div
                onClick={() => {
                  setViewingUserId(currentUser.id);
                  setActiveTab('profile');
                  setIsUserMenuOpen(false);
                }}
                className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-fb-hover cursor-pointer transition border-b border-fb-divider pb-3 shrink-0"
              >
                <AvatarWithFrame user={currentUser} size="lg" />
                <div className="min-w-0">
                  <p className="font-bold text-sm text-fb-text truncate">
                    {currentUser.name}
                  </p>
                  <p className="text-xs text-fb-text-2 truncate">
                    {currentUser.classOrTitle}
                  </p>
                  <span className="text-xs text-fb-blue font-semibold">
                    Xem hồ sơ của bạn
                  </span>
                </div>
              </div>

              <div className="py-2 space-y-1 text-sm text-fb-text overflow-y-auto max-h-[60vh] flex-1">
                <button
                  onClick={() => {
                    handleTabClick('cosmetics');
                    setIsUserMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-fb-hover transition text-left"
                >
                  <Sparkles className="w-4 h-4 text-fb-warning" />
                  <span>Kho vật phẩm & Khung avatar</span>
                </button>

                <button
                  onClick={() => {
                    handleTabClick('settings');
                    setIsUserMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-fb-hover transition text-left"
                >
                  <Settings className="w-4 h-4 text-fb-text-2" />
                  <span>Cài đặt & Quyền riêng tư</span>
                </button>

                <button
                  onClick={toggleDarkMode}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-fb-hover transition text-left"
                >
                  <div className="flex items-center gap-3">
                    {isDarkMode ? (
                      <Sun className="w-4 h-4 text-fb-warning" />
                    ) : (
                      <Moon className="w-4 h-4 text-fb-text-2" />
                    )}
                    <span>Chế độ tối (Dark mode)</span>
                  </div>
                  <span className="text-xs font-semibold text-fb-text-3">
                    {isDarkMode ? 'Bật' : 'Tắt'}
                  </span>
                </button>

                <button
                  onClick={() => {
                    setIsTourGuideOpen(true);
                    setIsUserMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-fb-hover transition text-left"
                >
                  <HelpCircle className="w-4 h-4 text-fb-blue" />
                  <span>Hướng dẫn sử dụng (Tour)</span>
                </button>

                {role === 'LECTURER' && (
                  <button
                    onClick={() => {
                      handleTabClick('exams');
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-fb-blue-soft text-fb-blue font-bold transition text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <Database className="w-4 h-4 text-fb-blue" />
                      <span>Quản lý đề thi & Xuất file</span>
                    </div>
                  </button>
                )}

                <div className="border-t border-fb-divider pt-1">
                  <button
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-fb-danger-soft text-fb-danger transition text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
