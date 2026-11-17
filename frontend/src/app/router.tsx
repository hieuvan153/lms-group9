import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from './AppLayout';
import { MyClassesPage } from '../features/classes/MyClassesPage';
import { ClassLayout } from '../features/classes/ClassLayout';
import { RosterPage } from '../features/classes/RosterPage';
import { classRoutes } from '../features/classes/routes';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: <Navigate to="/classes" replace />,
      },
      {
        path: 'classes',
        element: <MyClassesPage />,
      },
      {
        path: 'classes/:classId',
        element: <ClassLayout tabs={classRoutes} />,
        children: [
          {
            index: true,
            element: <RosterPage />,
          },
          {
            path: 'roster',
            element: <RosterPage />,
          },
        ],
      },
      {
        path: '*',
        element: <Navigate to="/classes" replace />,
      },
    ],
  },
]);
