import React from 'react';
import type { ClassTabRoute } from '../classes/api';
import { ClassMaterialsTab } from './ClassMaterialsTab';

export const classRoutes: ClassTabRoute[] = [
  {
    path: 'materials',
    label: 'Materials',
    element: <ClassMaterialsTab />,
    visible: () => true,
  },
];
