import React from 'react';
import { Link } from 'react-router-dom';
import { useUnreadCount } from './api';

/**
 * Header notification bell (feature 011, T012).
 * Displays no badge when unread count is 0 or missing, exact count for 1–99, and "99+" above 99.
 */
export const NotificationBell: React.FC = () => {
  const { data } = useUnreadCount();
  const rawCount = data?.count;
  const count =
    typeof rawCount === 'number' && Number.isFinite(rawCount) && rawCount > 0
      ? Math.floor(rawCount)
      : 0;
  const badgeText = count > 99 ? '99+' : count > 0 ? String(count) : null;
  const ariaLabel = badgeText ? `Notifications (${badgeText} unread)` : 'Notifications';

  return (
    <Link
      to="/notifications"
      aria-label={ariaLabel}
      className="relative inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white border border-gray-200 text-gray-600 hover:text-[#79152E] hover:border-[#F4D9DF] shadow-xs transition-colors focus:outline-none focus:ring-2 focus:ring-[#79152E]/20"
    >
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
        />
      </svg>
      {badgeText !== null && (
        <span
          aria-hidden="true"
          className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#79152E] text-white text-[11px] font-bold flex items-center justify-center leading-none"
        >
          {badgeText}
        </span>
      )}
    </Link>
  );
};
