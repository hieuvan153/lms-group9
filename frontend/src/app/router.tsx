import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from './AppLayout';
import { MyClassesPage } from '../features/classes/MyClassesPage';
import { ClassLayout } from '../features/classes/ClassLayout';
import { RosterPage } from '../features/classes/RosterPage';
import { classRoutes as classRoutesClasses } from '../features/classes/routes';
import { classRoutes as classRoutesMaterials } from '../features/materials/routes';

const classRoutes = [...classRoutesClasses, ...classRoutesMaterials];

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
        children: classRoutes.map((r) => ({
          path: r.path,
          element: r.element,
        })),
      },
      {
        path: '*',
        element: <Navigate to="/classes" replace />,
      },
    ],
  },
]);
