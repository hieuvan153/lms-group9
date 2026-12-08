import React from 'react';
import type { RouteObject } from 'react-router-dom';
import { RequireRole } from '../../app/RequireRole';
import type { ClassTabRoute } from '../classes/api';
import { AnnouncementsTab } from './AnnouncementsTab';
import { MyProgressPage } from './MyProgressPage';
import { NotificationsPage } from './NotificationsPage';
import { ParticipationTab } from './ParticipationTab';

/** Top-level pages of feature 011, mounted inside AppLayout. */
export const notificationRoutes: RouteObject[] = [
  {
    path: 'notifications',
    element: <NotificationsPage />,
  },
  {
    path: 'my-progress',
    element: (
      <RequireRole role="STUDENT">
        <MyProgressPage />
      </RequireRole>
    ),
  },
];

/** Class tabs of feature 011 (plan D9, T030 & T045). */
export const classRoutes: ClassTabRoute[] = [
  {
    path: 'announcements',
    label: 'Announcements',
    element: <AnnouncementsTab />,
    visible: (classDetail) => classDetail.myRole !== null,
  },
  {
    path: 'participation',
    label: 'Participation',
    element: <ParticipationTab />,
    visible: (classDetail) =>
      classDetail.myRole === 'responsible' || classDetail.myRole === 'supporting',
  },
];
