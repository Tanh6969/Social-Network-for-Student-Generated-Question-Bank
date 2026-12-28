import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BadgeCheck, GraduationCap, MapPin, Users } from 'lucide-react';
import type { User } from '../../features/demo/types';
import { useApp } from '../../features/demo/context/AppContext';

interface UserHoverCardProps {
  user: User;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export const UserHoverCard: React.FC<UserHoverCardProps> = ({
  user,
  children,
  disabled = false,
  className = '',
}) => {
  const { setViewingUserId, setActiveTab, currentUser } = useApp();
  const triggerRef = useRef<HTMLSpanElement>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });

  const clearTimers = () => {
    if (openTimer.current != null) window.clearTimeout(openTimer.current);
    if (closeTimer.current != null) window.clearTimeout(closeTimer.current);
  };

  useEffect(() => () => clearTimers(), []);

  const show = () => {
    if (disabled || user.isSystemAccount) return;
    if (closeTimer.current != null) window.clearTimeout(closeTimer.current);
    openTimer.current = window.setTimeout(() => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = 360;
      const estimatedHeight = 285;
      const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left));
      const below = rect.bottom + 8;
      const top =
        below + estimatedHeight <= window.innerHeight
          ? below
          : Math.max(8, rect.top - estimatedHeight - 8);
      setPosition({ left, top });
      setOpen(true);
    }, 350);
  };

  const hide = () => {
    if (openTimer.current != null) window.clearTimeout(openTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 150);
  };

  const openProfile = () => {
    setOpen(false);
    setViewingUserId(user.id === currentUser.id ? null : user.id);
    setActiveTab('profile');
  };

  return (
    <span
      ref={triggerRef}
      className={`inline-flex ${className}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {open &&
        createPortal(
          <div
            role="dialog"
            aria-label={`Thông tin ${user.name}`}
            onMouseEnter={() => {
              if (closeTimer.current != null) window.clearTimeout(closeTimer.current);
            }}
            onMouseLeave={hide}
            className="fixed z-[500] w-[360px] max-w-[calc(100vw-16px)] overflow-hidden rounded-xl border border-fb-divider bg-fb-card shadow-2xl"
            style={{ left: position.left, top: position.top }}
          >
            {user.coverImage && (
              <img
                src={user.coverImage}
                alt=""
                className="h-24 w-full object-cover"
              />
            )}
            <div className="-mt-10 px-4 pb-4">
              <img
                src={user.avatar}
                alt=""
                className="h-20 w-20 rounded-full border-4 border-fb-card object-cover"
              />
              <div className="mt-2">
                <div className="flex items-center gap-1">
                  <h3 className="text-lg font-bold text-fb-text">{user.name}</h3>
                  {user.role === 'LECTURER' && (
                    <BadgeCheck className="h-4 w-4 text-blue-600" aria-label="Giảng viên đã xác thực" />
                  )}
                </div>
                {(user.classOrTitle || user.role === 'LECTURER') && (
                  <p className="mt-0.5 flex items-center gap-1 text-sm text-fb-text-2">
                    <GraduationCap className="h-4 w-4" />
                    {user.classOrTitle ||
                      (user.role === 'LECTURER' ? 'Giảng viên' : '')}
                  </p>
                )}
                {user.faculty && (
                  <p className="mt-1 flex items-center gap-1 text-sm text-fb-text-2">
                    <MapPin className="h-4 w-4" />
                    {user.faculty}
                  </p>
                )}
                <p className="mt-2 line-clamp-2 text-sm text-fb-text-2">
                  {user.bio || 'Chưa có tiểu sử.'}
                </p>
                <p className="mt-3 flex items-center gap-1 text-sm text-fb-text-2">
                  <Users className="h-4 w-4" />
                  <strong className="text-fb-text">{user.friendsCount ?? 0}</strong> bạn bè
                </p>
              </div>
              <button
                type="button"
                onClick={openProfile}
                className="mt-4 h-10 w-full rounded-lg bg-fb-blue font-semibold text-white hover:bg-fb-blue-hover"
              >
                Xem trang cá nhân
              </button>
            </div>
          </div>,
          document.body,
        )}
    </span>
  );
};
