import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiMeta, ApiResult, http } from '../../shared/api/http';

export type NotificationKind = 'event' | 'announcement';

export interface Notification {
  id: string;
  kind: NotificationKind;
  eventType: string | null;
  title: string;
  classId: string | null;
  classCode: string | null;
  entityType: string | null;
  entityId: string | null;
  payload: Record<string, unknown>;
  createdAt: string;
  readAt: string | null;
}

export interface UnreadCount {
  count: number;
}

export interface Announcement {
  id: string;
  classId: string;
  title: string;
  body: string;
  author: {
    id: string;
    fullName: string;
  };
  publishedAt: string;
}

export interface PostAnnouncementBody {
  title: string;
  body: string;
}

export type AssessmentProgressState = 'submitted' | 'in_progress' | 'missing' | 'upcoming';

export interface AssessmentProgress {
  id: string;
  title: string;
  kind: 'practice' | 'assessed';
  purpose: string;
  openAt: string;
  closeAt: string;
  state: AssessmentProgressState;
  open: boolean;
  publishedScore: {
    marks: number;
    maxTotal: number;
  } | null;
}

export interface ClassProgress {
  class: {
    id: string;
    classCode: string;
    course: {
      code: string;
      title: string;
    };
  };
  publishedAssessments: number;
  submittedAssessments: number;
  assessments: AssessmentProgress[];
}

export interface AssessmentParticipation {
  assessment: {
    id: string;
    title: string;
    kind: 'practice' | 'assessed';
    openAt: string;
    closeAt: string;
  };
  activeStudents: number;
  submitted: number;
  inProgress: number;
  notSubmitted: number;
}

export interface NotSubmittedStudent {
  enrollmentId: string;
  studentCode: string;
  fullName: string;
  state: 'in_progress' | 'not_started';
}

export interface PaginatedResult<T> {
  data: T[];
  meta?: ApiMeta;
}

const DEFAULT_PAGE_LIMIT = 20;

export const notificationKeys = {
  all: ['notifications'] as const,
  list: (page: number, unreadOnly: boolean) =>
    ['notifications', 'list', { page, unreadOnly }] as const,
  unreadCount: () => ['notifications', 'unread-count'] as const,
  announcements: (classId: string) => ['announcements', classId] as const,
  announcementsPage: (classId: string, page: number) =>
    ['announcements', classId, { page }] as const,
  myProgress: () => ['progress', 'me'] as const,
  participation: (classId: string) => ['participation', classId] as const,
  notSubmitted: (assessmentId: string, page: number) =>
    ['participation', 'not-submitted', assessmentId, { page }] as const,
};

export function useNotifications(page: number, unreadOnly: boolean) {
  return useQuery<ApiResult<Notification[]>>({
    queryKey: notificationKeys.list(page, unreadOnly),
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(DEFAULT_PAGE_LIMIT),
      });
      if (unreadOnly) {
        params.set('unread', 'true');
      }
      return http.get<Notification[]>(`/notifications?${params.toString()}`);
    },
    placeholderData: keepPreviousData,
  });
}

export function useUnreadCount() {
  return useQuery<UnreadCount>({
    queryKey: notificationKeys.unreadCount(),
    queryFn: async () => {
      const res = await http.get<UnreadCount>('/notifications/unread-count');
      return res.data;
    },
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation<Notification, Error, string>({
    mutationFn: async (notificationId: string) => {
      const res = await http.post<Notification>(`/notifications/${notificationId}/read`);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useAnnouncements(classId: string | undefined, page: number) {
  return useQuery<ApiResult<Announcement[]>>({
    queryKey: notificationKeys.announcementsPage(classId ?? '', page),
    enabled: Boolean(classId),
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(DEFAULT_PAGE_LIMIT),
      });
      return http.get<Announcement[]>(`/classes/${classId}/announcements?${params.toString()}`);
    },
    placeholderData: keepPreviousData,
  });
}

export function usePostAnnouncement(classId: string) {
  const queryClient = useQueryClient();
  return useMutation<Announcement, Error, PostAnnouncementBody>({
    mutationFn: async (body: PostAnnouncementBody) => {
      const res = await http.post<Announcement>(`/classes/${classId}/announcements`, body);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.announcements(classId) });
    },
  });
}

export function useMyProgress() {
  return useQuery<ClassProgress[]>({
    queryKey: notificationKeys.myProgress(),
    queryFn: async () => {
      const res = await http.get<ClassProgress[]>('/me/progress');
      return res.data;
    },
  });
}

export function useParticipation(classId: string | undefined) {
  return useQuery<AssessmentParticipation[]>({
    queryKey: notificationKeys.participation(classId ?? ''),
    enabled: Boolean(classId),
    queryFn: async () => {
      const res = await http.get<AssessmentParticipation[]>(`/classes/${classId}/participation`);
      return res.data;
    },
  });
}

export function useNotSubmitted(assessmentId: string | null, page: number) {
  return useQuery<ApiResult<NotSubmittedStudent[]>>({
    queryKey: notificationKeys.notSubmitted(assessmentId ?? '', page),
    enabled: Boolean(assessmentId),
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(DEFAULT_PAGE_LIMIT),
      });
      return http.get<NotSubmittedStudent[]>(
        `/assessments/${assessmentId}/participation/not-submitted?${params.toString()}`,
      );
    },
    placeholderData: (previousData, previousQuery) => {
      const prevKey = previousQuery?.queryKey;
      if (Array.isArray(prevKey) && prevKey[2] === (assessmentId ?? '')) {
        return previousData;
      }
      return undefined;
    },
  });
}
