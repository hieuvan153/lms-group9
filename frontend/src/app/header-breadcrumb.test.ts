import { describe, expect, it } from 'vitest';
import { headerBreadcrumb } from './header-breadcrumb';

const cls = { id: 'c1', code: 'CS101-01' };

describe('headerBreadcrumb', () => {
  describe('Lecturer and Student views', () => {
    it('AC-2.1 /classes: Home and My classes both go to /classes', () => {
      expect(headerBreadcrumb('/classes', 'LECTURER')).toEqual([
        { label: 'Home', to: '/classes' },
        { label: 'My classes', to: '/classes' },
      ]);
    });

    it('AC-2.1 student assessment list: Assessments goes to /my-assessments', () => {
      expect(headerBreadcrumb('/my-assessments', 'STUDENT')).toEqual([
        { label: 'Home', to: '/classes' },
        { label: 'Assessments', to: '/my-assessments' },
      ]);
    });

    it('AC-011-US4-01 student progress page: My progress goes to /my-progress', () => {
      expect(headerBreadcrumb('/my-progress', 'STUDENT')).toEqual([
        { label: 'Home', to: '/classes' },
        { label: 'My progress', to: '/my-progress' },
      ]);
    });

    it('AC-011-US1-01 workspace notifications page: Notifications goes to /notifications', () => {
      expect(headerBreadcrumb('/notifications', 'STUDENT')).toEqual([
        { label: 'Home', to: '/classes' },
        { label: 'Notifications', to: '/notifications' },
      ]);
    });

    it('AC-011-US3-02 AC-011-US5-01 class Announcements and Participation tabs', () => {
      expect(headerBreadcrumb('/classes/c1/announcements', 'STUDENT', cls)).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Announcements', to: '/classes/c1/announcements' },
      ]);
      expect(headerBreadcrumb('/classes/c1/participation', 'LECTURER', cls)).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Participation', to: '/classes/c1/participation' },
      ]);
    });

    it.each(['/question-banks', '/question-banks/qb1', '/questions/q1/edit'])(
      'AC-2.1 lecturer %s: Question banks goes to /question-banks',
      (path) => {
        expect(headerBreadcrumb(path, 'LECTURER')).toEqual([
          { label: 'Home', to: '/classes' },
          { label: 'Question banks', to: '/question-banks' },
        ]);
      },
    );

    it('AC-2.1 exam approvals: goes to /exam-approvals', () => {
      expect(headerBreadcrumb('/exam-approvals', 'LECTURER')).toEqual([
        { label: 'Home', to: '/classes' },
        { label: 'Exam approvals', to: '/exam-approvals' },
      ]);
    });

    it('AC-2.1 class Materials tab with the class known: class code to /classes/<id>, tab to its own path', () => {
      expect(headerBreadcrumb('/classes/c1/materials', 'LECTURER', cls)).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Materials', to: '/classes/c1/materials' },
      ]);
    });

    it('AC-2.1 class Roster tab with the class known', () => {
      expect(headerBreadcrumb('/classes/c1/roster', 'LECTURER', cls)).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Roster', to: '/classes/c1/roster' },
      ]);
    });

    it('AC-2.1 class Assessments tab with the class known', () => {
      expect(headerBreadcrumb('/classes/c1/assessments', 'LECTURER', cls)).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Assessments', to: '/classes/c1/assessments' },
      ]);
    });

    it('AC-2.1 Student view of the Materials tab uses the same segments', () => {
      expect(headerBreadcrumb('/classes/c1/materials', 'STUDENT', cls)).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Materials', to: '/classes/c1/materials' },
      ]);
    });

    it('R2-2 class page while the class is not loaded: "Class" has no target, the tab already targets its path', () => {
      const expected = [
        { label: 'My classes', to: '/classes' },
        { label: 'Class' },
        { label: 'Materials', to: '/classes/c1/materials' },
      ];
      expect(headerBreadcrumb('/classes/c1/materials', 'LECTURER')).toEqual(expected);
      expect(headerBreadcrumb('/classes/c1/materials', 'LECTURER', null)).toEqual(expected);
    });

    it('R2-2 Roster and Assessments tabs target their path before the class is loaded', () => {
      expect(headerBreadcrumb('/classes/c1/roster', 'LECTURER')).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'Class' },
        { label: 'Roster', to: '/classes/c1/roster' },
      ]);
      expect(headerBreadcrumb('/classes/c1/assessments', 'STUDENT')).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'Class' },
        { label: 'Assessments', to: '/classes/c1/assessments' },
      ]);
    });

    it('R2-1 a class page without a tab is the Roster branch (as the old chain)', () => {
      expect(headerBreadcrumb('/classes/c1', 'LECTURER', cls)).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Roster', to: '/classes/c1/roster' },
      ]);
      expect(headerBreadcrumb('/classes/c1', 'LECTURER')).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'Class' },
        { label: 'Roster', to: '/classes/c1/roster' },
      ]);
    });

    it('R2-1 a deeper class page that matches no earlier branch is also Roster', () => {
      expect(headerBreadcrumb('/classes/c1/something', 'STUDENT', cls)).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Roster', to: '/classes/c1/roster' },
      ]);
    });

    it('R3-2 the class link and the tab use the id of the path; cls only gives the code', () => {
      expect(
        headerBreadcrumb('/classes/c2/materials', 'LECTURER', { id: 'c1', code: 'X' }),
      ).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'X', to: '/classes/c2' },
        { label: 'Materials', to: '/classes/c2/materials' },
      ]);
    });

    it('R2-2 a page deeper than the tab keeps the tab target', () => {
      expect(headerBreadcrumb('/classes/c1/materials/p1', 'LECTURER', cls)).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Materials', to: '/classes/c1/materials' },
      ]);
    });

    it.each([
      '/classes/c1/results',
      '/classes/c1/results/as3',
      '/classes/c1/attempts/att-1/result',
    ])('AC-009-US1-01 class result page %s: My classes / <code> / Results', (path) => {
      expect(headerBreadcrumb(path, 'LECTURER', cls)).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Results', to: '/classes/c1/results' },
      ]);
    });

    it.each([
      '/classes/c1/results',
      '/classes/c1/results/as3',
      '/classes/c1/attempts/att-1/result',
    ])(
      'AC-009-US1-01 class result page %s while the class is not loaded: "Class" has no target',
      (path) => {
        expect(headerBreadcrumb(path, 'LECTURER')).toEqual([
          { label: 'My classes', to: '/classes' },
          { label: 'Class' },
          { label: 'Results', to: '/classes/c1/results' },
        ]);
      },
    );

    it.each(['/my-results', '/my-results/att-1'])(
      'AC-009-US3-01 student %s: Home / My results goes to /my-results',
      (path) => {
        expect(headerBreadcrumb(path, 'STUDENT')).toEqual([
          { label: 'Home', to: '/classes' },
          { label: 'My results', to: '/my-results' },
        ]);
      },
    );

    it('AC-010-US2-01 class Review requests tab: My classes / <code> / Review requests', () => {
      expect(headerBreadcrumb('/classes/c1/review-requests', 'LECTURER', cls)).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Review requests', to: '/classes/c1/review-requests' },
      ]);
    });

    it('AC-010-US2-01 class Review requests tab while the class is not loaded: "Class" has no target', () => {
      expect(headerBreadcrumb('/classes/c1/review-requests', 'LECTURER')).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'Class' },
        { label: 'Review requests', to: '/classes/c1/review-requests' },
      ]);
    });

    it('AC-2.1 assessment editor path has no class id: "Class" and the tab have no target', () => {
      expect(headerBreadcrumb('/assessments/x/edit', 'LECTURER')).toEqual([
        { label: 'My classes', to: '/classes' },
        { label: 'Class' },
        { label: 'Assessments' },
      ]);
    });

    it('AC-2.1 role view not resolved (null) is treated like Lecturer/Student', () => {
      expect(headerBreadcrumb('/classes', null)).toEqual([
        { label: 'Home', to: '/classes' },
        { label: 'My classes', to: '/classes' },
      ]);
      expect(headerBreadcrumb('/my-assessments', null)).toEqual([
        { label: 'Home', to: '/classes' },
        { label: 'Assessments', to: '/my-assessments' },
      ]);
    });
  });

  describe('Admin view', () => {
    it.each(['/accounts', '/admin/users'])(
      'AC-2.1 %s: Administration has no target, Accounts goes to /accounts',
      (path) => {
        expect(headerBreadcrumb(path, 'ADMIN')).toEqual([
          { label: 'Administration' },
          { label: 'Accounts', to: '/accounts' },
        ]);
      },
    );

    it('AC-2.1 /admin/courses: Courses goes to /admin/courses', () => {
      expect(headerBreadcrumb('/admin/courses', 'ADMIN')).toEqual([
        { label: 'Administration' },
        { label: 'Courses', to: '/admin/courses' },
      ]);
    });

    it('AC-2.1 /admin/courses/:id: Courses links back, Syllabus has no target', () => {
      expect(headerBreadcrumb('/admin/courses/course-1', 'ADMIN')).toEqual([
        { label: 'Administration' },
        { label: 'Courses', to: '/admin/courses' },
        { label: 'Syllabus' },
      ]);
    });

    it('AC-2.1 /admin/terms: Terms goes to /admin/terms', () => {
      expect(headerBreadcrumb('/admin/terms', 'ADMIN')).toEqual([
        { label: 'Administration' },
        { label: 'Terms', to: '/admin/terms' },
      ]);
    });

    it('AC-2.1 /admin/classes: Classes goes to /admin/classes', () => {
      expect(headerBreadcrumb('/admin/classes', 'ADMIN')).toEqual([
        { label: 'Administration' },
        { label: 'Classes', to: '/admin/classes' },
      ]);
    });

    it('AC-2.1 /admin/classes/:id: Classes links back, Lecturers has no target', () => {
      expect(headerBreadcrumb('/admin/classes/c1', 'ADMIN')).toEqual([
        { label: 'Administration' },
        { label: 'Classes', to: '/admin/classes' },
        { label: 'Lecturers' },
      ]);
    });

    it('AC-2.1 /admin/question-banks: Question banks goes to /admin/question-banks', () => {
      expect(headerBreadcrumb('/admin/question-banks', 'ADMIN')).toEqual([
        { label: 'Administration' },
        { label: 'Question banks', to: '/admin/question-banks' },
      ]);
    });

    it('AC-2.1 /admin/exam-windows: Exam windows goes to /admin/exam-windows', () => {
      expect(headerBreadcrumb('/admin/exam-windows', 'ADMIN')).toEqual([
        { label: 'Administration' },
        { label: 'Exam windows', to: '/admin/exam-windows' },
      ]);
    });

    it('AC-011-US1-01 Admin on /notifications: Administration / Notifications', () => {
      expect(headerBreadcrumb('/notifications', 'ADMIN')).toEqual([
        { label: 'Administration' },
        { label: 'Notifications', to: '/notifications' },
      ]);
    });

    it('AC-2.1 Admin fallback (any other path) is Administration / Classes', () => {
      expect(headerBreadcrumb('/classes', 'ADMIN')).toEqual([
        { label: 'Administration' },
        { label: 'Classes', to: '/admin/classes' },
      ]);
    });

    it('AC-2.1 Admin roster with the class known: Classes, class code, Roster', () => {
      expect(headerBreadcrumb('/classes/c1/roster', 'ADMIN', cls)).toEqual([
        { label: 'Classes', to: '/admin/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Roster', to: '/classes/c1/roster' },
      ]);
    });

    it('AC-010-US2-01 Admin Review requests tab: Classes / <code> / Review requests', () => {
      expect(headerBreadcrumb('/classes/c1/review-requests', 'ADMIN', cls)).toEqual([
        { label: 'Classes', to: '/admin/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Review requests', to: '/classes/c1/review-requests' },
      ]);
      expect(headerBreadcrumb('/classes/c1/review-requests', 'ADMIN')).toEqual([
        { label: 'Classes', to: '/admin/classes' },
        { label: 'Class' },
        { label: 'Review requests', to: '/classes/c1/review-requests' },
      ]);
    });

    it('R2-2 Admin roster while the class is not loaded: "Class" has no target, Roster targets its path', () => {
      expect(headerBreadcrumb('/classes/c1/roster', 'ADMIN')).toEqual([
        { label: 'Classes', to: '/admin/classes' },
        { label: 'Class' },
        { label: 'Roster', to: '/classes/c1/roster' },
      ]);
    });

    it('R2-1 Admin on /classes/c1/assessments: Classes / <code> / Roster', () => {
      expect(headerBreadcrumb('/classes/c1/assessments', 'ADMIN', cls)).toEqual([
        { label: 'Classes', to: '/admin/classes' },
        { label: 'CS101-01', to: '/classes/c1' },
        { label: 'Roster', to: '/classes/c1/roster' },
      ]);
      expect(headerBreadcrumb('/classes/c1/assessments', 'ADMIN')).toEqual([
        { label: 'Classes', to: '/admin/classes' },
        { label: 'Class' },
        { label: 'Roster', to: '/classes/c1/roster' },
      ]);
    });

    it('R2-1 Admin on /classes/c1/materials and /classes/c1 is also Classes / <code> / Roster', () => {
      for (const path of ['/classes/c1/materials', '/classes/c1']) {
        expect(headerBreadcrumb(path, 'ADMIN', cls)).toEqual([
          { label: 'Classes', to: '/admin/classes' },
          { label: 'CS101-01', to: '/classes/c1' },
          { label: 'Roster', to: '/classes/c1/roster' },
        ]);
      }
    });
  });
});
