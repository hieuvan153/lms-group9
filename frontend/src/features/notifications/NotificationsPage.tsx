import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ErrorBanner } from '../../shared/ui/FormField';
import { PageHeader } from '../../shared/ui/PageHeader';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import { type Notification, useMarkRead, useNotifications } from './api';
import { ListPager } from './ListPager';
import { describe } from './notification-text';

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const {
    data: result,
    isLoading,
    isPlaceholderData,
    error,
  } = useNotifications(page, unreadOnly);
  const markRead = useMarkRead();

  const notifications = result?.data ?? [];
  const meta = result?.meta;

  useEffect(() => {
    // Wait for the requested page: while it loads, the previous page's rows are only placeholder data.
    if (
      !isLoading &&
      !isPlaceholderData &&
      !error &&
      notifications.length === 0 &&
      meta &&
      meta.total > 0 &&
      page > 1
    ) {
      const lastPage = Math.max(1, Math.ceil(meta.total / Math.max(meta.limit || 20, 1)));
      setPage(Math.min(page - 1, lastPage));
    }
  }, [isLoading, isPlaceholderData, error, notifications.length, meta, page]);

  const handleToggleUnread = (checked: boolean) => {
    setUnreadOnly(checked);
    setPage(1);
  };

  const handleMarkRead = async (notification: Notification) => {
    setActionError(null);
    try {
      await markRead.mutateAsync(notification.id);
    } catch (err) {
      setActionError(getErrorMessage(err, 'Unable to mark notification as read.'));
    }
  };

  const handleOpenTarget = async (notification: Notification, target: string | null) => {
    setActionError(null);
    if (notification.readAt === null) {
      try {
        await markRead.mutateAsync(notification.id);
      } catch (err) {
        setActionError(getErrorMessage(err, 'Unable to mark notification as read.'));
        return;
      }
    }
    if (target) {
      navigate(target);
    }
  };

  return (
    <div className="w-full">
      <div className="bg-[#FAEDEF] border border-[#F4D9DF] rounded-2xl p-6 mb-6 shadow-xs">
        <PageHeader
          breadcrumb={<span className="text-xs font-semibold text-[#79152E]">Workspace · Notifications</span>}
          title={
            <span className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
              Notifications
            </span>
          }
          actions={
            <label className="inline-flex items-center gap-2 bg-white border border-[#F4D9DF] rounded-xl px-3.5 py-2 text-xs font-semibold text-gray-800 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => handleToggleUnread(e.target.checked)}
                className="accent-[#79152E]"
              />
              <span>Unread only</span>
            </label>
          }
        />
        <p className="text-xs text-gray-600 m-0">
          Announcements, material updates, assessments, results, and deadline reminders.
        </p>
      </div>

      <ErrorBanner message={error ? getErrorMessage(error, 'Unable to load notifications.') : actionError} />

      {error ? null : (
        <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-gray-600">Loading notifications...</div>
          ) : notifications.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-600">No notifications.</div>
          ) : (
            <>
              <ul className="divide-y divide-[#F0EDE9] m-0 p-0 list-none">
                {notifications.map((notification) => {
                  const { text, to } = describe(notification);
                  const isUnread = notification.readAt === null;
                  const isInteractive = isUnread || to !== null;

                  return (
                    <li
                      key={notification.id}
                      className={`px-5 py-4 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                        isUnread ? 'bg-[#FDF6F7]/80' : 'hover:bg-[#FAF9F7]'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!isInteractive}
                        onClick={() => void handleOpenTarget(notification, to)}
                        className={`text-left flex-1 min-w-[200px] bg-transparent border-0 p-0 ${
                          isInteractive ? 'cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {isUnread && (
                            <span
                              className="w-2 h-2 rounded-full bg-[#79152E] shrink-0"
                              aria-label="Unread"
                            />
                          )}
                          <span
                            className={`text-xs sm:text-sm ${
                              isUnread ? 'font-bold text-gray-900' : 'font-normal text-gray-700'
                            }`}
                          >
                            {text}
                          </span>
                        </div>
                        <div className="text-xs text-gray-600 mt-1">
                          {notification.classCode ? `${notification.classCode} · ` : ''}
                          {formatDateTime(notification.createdAt)}
                        </div>
                      </button>

                      {isUnread ? (
                        <button
                          type="button"
                          disabled={markRead.isPending}
                          onClick={() => void handleMarkRead(notification)}
                          className="btn-secondary !py-1.5 !px-3 !text-xs"
                        >
                          Mark as read
                        </button>
                      ) : (
                        <span className="text-xs text-gray-500">Read</span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <ListPager
                meta={meta}
                shown={notifications.length}
                noun="notifications"
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
};
