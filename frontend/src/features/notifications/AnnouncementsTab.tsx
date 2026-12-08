import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import type { ClassDetail } from '../classes/api';
import { ErrorBanner } from '../../shared/ui/FormField';
import { formatDateTime, getErrorMessage } from '../../shared/ui/format';
import { useAnnouncements } from './api';
import { ListPager } from './ListPager';
import { PostAnnouncementDialog } from './PostAnnouncementDialog';

export const AnnouncementsTab: React.FC = () => {
  const classDetail = useOutletContext<ClassDetail>();
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: result, isLoading, error } = useAnnouncements(classDetail.id, page);
  const announcements = result?.data ?? [];

  const isLecturer =
    classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting';
  const canPost = isLecturer && !classDetail.readOnly;

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p className="text-xs text-gray-600 m-0">
          Class announcements are sent as notifications to every active enrolled student.
        </p>
        {canPost && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => setDialogOpen(true)}
          >
            Post announcement
          </button>
        )}
      </div>

      <ErrorBanner
        message={error ? getErrorMessage(error, 'Unable to load announcements.') : null}
      />

      {error && !result ? null : isLoading ? (
        <div className="bg-white rounded-2xl border border-[#EBE8E3] p-8 text-center text-xs text-gray-600 shadow-xs">
          Loading announcements...
        </div>
      ) : announcements.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#EBE8E3] p-8 text-center text-xs text-gray-600 shadow-xs">
          No announcements yet.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#EBE8E3] shadow-xs overflow-hidden">
          <div className="divide-y divide-[#F0EDE9]">
            {announcements.map((announcement) => (
              <article key={announcement.id} className="p-5 sm:p-6">
                <h2 className="text-base font-bold text-gray-900 m-0 mb-2">
                  {announcement.title}
                </h2>
                <p className="text-xs sm:text-sm text-gray-800 whitespace-pre-wrap m-0 mb-3">
                  {announcement.body}
                </p>
                <div className="text-xs text-gray-600">
                  Posted by <span className="font-semibold text-gray-800">{announcement.author.fullName}</span> ·{' '}
                  {formatDateTime(announcement.publishedAt)}
                </div>
              </article>
            ))}
          </div>
          <ListPager
            meta={result?.meta}
            shown={announcements.length}
            noun="announcements"
            onPageChange={setPage}
          />
        </div>
      )}

      <PostAnnouncementDialog
        open={dialogOpen}
        classId={classDetail.id}
        onClose={() => setDialogOpen(false)}
      />
    </div>
  );
};
