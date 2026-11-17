import React from 'react';
import { RouteObject } from 'react-router-dom';
import { ClassTabRoute } from './api';
import { MyClassesPage } from './MyClassesPage';
import { RosterPage } from './RosterPage';

export const routes: RouteObject[] = [
  {
    path: 'classes',
    element: <MyClassesPage />,
  },
];

export const classRoutes: ClassTabRoute[] = [
  {
    path: 'roster',
    label: 'Roster',
    element: <RosterPage />,
    visible: () => true,
  },
];
