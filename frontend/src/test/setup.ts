import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup, configure } from '@testing-library/react';

// Give findBy*/waitFor headroom under heavy parallel suite load (Sprint 3 bug B7)
// without slowing down tests that settle quickly.
configure({ asyncUtilTimeout: 3000 });

// Ensure React component trees are unmounted between tests so that pending
// queries and effects from one test cannot leak into the next.
afterEach(() => {
  cleanup();
});
