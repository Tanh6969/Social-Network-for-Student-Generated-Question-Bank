import React from 'react';
import type { User } from '../../features/demo/types';
import { UserHoverCard } from './UserHoverCard';

interface UserNameProps {
  user: User;
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
}

export const UserName: React.FC<UserNameProps> = ({
  user,
  onClick,
  className = '',
  disabled = false,
}) => (
  <UserHoverCard
    user={user}
    disabled={disabled || Boolean(user.isSystemAccount)}
  >
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || Boolean(user.isSystemAccount)}
      className={className}
    >
      {user.name}
    </button>
  </UserHoverCard>
);
