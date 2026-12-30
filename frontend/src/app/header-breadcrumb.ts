import type { RoleType } from '../shared/api/session';

/** One segment of the header breadcrumb; `to` is missing when there is no page to go to. */
export interface BreadcrumbSegment {
  label: string;
  to?: string;
}

/** The class when its page is open and it is loaded. */
export interface BreadcrumbClass {
  id: string;
  code: string;
}

const seg = (label: string, to?: string): BreadcrumbSegment => (to ? { label, to } : { label });

/** Breadcrumbs of the Admin pages of features 003 and 004 (/admin/...). */
function adminSegments(path: string): BreadcrumbSegment[] | null {
  const admin = seg('Administration');
  if (path.startsWith('/admin/courses/')) {
    return [admin, seg('Courses', '/admin/courses'), seg('Syllabus')];
  }
  if (path.startsWith('/admin/courses')) return [admin, seg('Courses', '/admin/courses')];
  if (path.startsWith('/admin/terms')) return [admin, seg('Terms', '/admin/terms')];
  if (path.startsWith('/admin/classes/')) {
    return [admin, seg('Classes', '/admin/classes'), seg('Lecturers')];
  }
  if (path.startsWith('/admin/classes')) return [admin, seg('Classes', '/admin/classes')];
  if (path.startsWith('/admin/question-banks')) {
    return [admin, seg('Question banks', '/admin/question-banks')];
  }
  if (path.startsWith('/admin/exam-windows')) {
    return [admin, seg('Exam windows', '/admin/exam-windows')];
  }
  if (path === '/admin/audit-log') return [admin, seg('Audit log', '/admin/audit-log')];
  if (path === '/admin/backups') return [admin, seg('Backups', '/admin/backups')];
  return null;
}

/**
 * The header breadcrumb for a path and role view: the labels of the old text, with the page each
 * one goes to. The class segment shows the class code once the class is known.
 */
export function headerBreadcrumb(
  pathname: string,
  roleView: RoleType | null,
  cls?: { id: string; code: string } | null,
): BreadcrumbSegment[] {
  const path = pathname;
  // The class id comes from the path (/classes/<id>/...); the code needs the loaded class.
  const pathClassId = /^\/classes\/([^/]+)/.exec(path)?.[1] ?? null;
  const isClassPath = pathClassId !== null;
  const classSegment =
    pathClassId && cls ? seg(cls.code, `/classes/${pathClassId}`) : seg('Class');
  const tab = (label: string, tabPath: string): BreadcrumbSegment =>
    seg(label, pathClassId ? `/classes/${pathClassId}/${tabPath}` : undefined);

  const isMaterialsRoute = path.includes('/materials');
  const isAnnouncementsRoute = path.includes('/announcements');
  const isParticipationRoute = path.includes('/participation');
  const isRosterRoute = path.includes('/roster') || isClassPath;
  const isAssessmentsRoute = path.startsWith('/my-assessments');
  const isProgressRoute = path.startsWith('/my-progress');
  const isNotificationsRoute = path.startsWith('/notifications');
  const isAccountsRoute = path.startsWith('/accounts') || path.startsWith('/admin/users');
  const isQuestionBankRoute = path.startsWith('/question-banks') || path.startsWith('/questions/');
  const isAssessmentRoute = path.includes('/assessments');
  const isExamApprovalRoute = path.startsWith('/exam-approvals');
  const isMyResultsRoute = path.startsWith('/my-results');
  // The tab "Results" and the pages inside it (feature 009): the assessment and an attempt.
  const isClassResultsRoute =
    isClassPath && (/\/results(\/|$)/.test(path) || /\/attempts\/[^/]+\/result$/.test(path));
  // The tab "Review requests" of the class page (feature 010). Checked before the Roster fallback,
  // which otherwise swallows any deeper class page.
  const isReviewRequestsRoute = isClassPath && /\/review-requests(\/|$)/.test(path);

  if (roleView === 'ADMIN') {
    if (isAccountsRoute) return [seg('Administration'), seg('Accounts', '/accounts')];
    if (isNotificationsRoute) {
      return [seg('Administration'), seg('Notifications', '/notifications')];
    }
    const admin = adminSegments(path);
    if (admin) return admin;
    if (isReviewRequestsRoute) {
      return [
        seg('Classes', '/admin/classes'),
        classSegment,
        tab('Review requests', 'review-requests'),
      ];
    }
    if (isRosterRoute) {
      return [seg('Classes', '/admin/classes'), classSegment, tab('Roster', 'roster')];
    }
    return [seg('Administration'), seg('Classes', '/admin/classes')];
  }

  const home = seg('Home', '/classes');
  const myClasses = seg('My classes', '/classes');
  if (isAssessmentsRoute) return [home, seg('Assessments', '/my-assessments')];
  if (isProgressRoute) return [home, seg('My progress', '/my-progress')];
  if (isNotificationsRoute) return [home, seg('Notifications', '/notifications')];
  if (isQuestionBankRoute) return [home, seg('Question banks', '/question-banks')];
  if (isExamApprovalRoute) return [home, seg('Exam approvals', '/exam-approvals')];
  if (isMyResultsRoute) return [home, seg('My results', '/my-results')];
  if (isClassResultsRoute) return [myClasses, classSegment, tab('Results', 'results')];
  if (isReviewRequestsRoute)
    return [myClasses, classSegment, tab('Review requests', 'review-requests')];
  if (isAssessmentRoute) return [myClasses, classSegment, tab('Assessments', 'assessments')];
  if (isAnnouncementsRoute) return [myClasses, classSegment, tab('Announcements', 'announcements')];
  if (isParticipationRoute) return [myClasses, classSegment, tab('Participation', 'participation')];
  if (isMaterialsRoute) return [myClasses, classSegment, tab('Materials', 'materials')];
  if (isRosterRoute) return [myClasses, classSegment, tab('Roster', 'roster')];
  return [home, myClasses];
}
