import React from 'react';
import { RouteObject } from 'react-router-dom';
import type { ClassTabRoute } from '../classes/api';
import { ClassMaterialsTab } from './ClassMaterialsTab';

export const routes: RouteObject[] = [];

export const classRoutes: ClassTabRoute[] = [
  {
    path: 'materials',
    label: 'Materials',
    element: <ClassMaterialsTab />,
    visible: () => true,
  },
];
