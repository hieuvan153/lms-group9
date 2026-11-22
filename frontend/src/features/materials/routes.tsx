import React from 'react';
import { RouteObject } from 'react-router-dom';
import type { ClassTabRoute } from '../classes/api';
import { ClassMaterialsTab } from './ClassMaterialsTab';
import { MaterialLinkPage } from './MaterialLinkPage';

export const routes: RouteObject[] = [];

export const classRoutes: ClassTabRoute[] = [
  {
    path: 'materials',
    label: 'Materials',
    element: <ClassMaterialsTab />,
    visible: () => true,
  },
  {
    // The address of one entry (T055); a route inside the class page, not a tab.
    path: 'materials/:publicationId',
    label: 'Material',
    element: <MaterialLinkPage />,
    visible: () => false,
  },
];
