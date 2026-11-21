import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Ensure React component trees are unmounted between tests so that pending
// queries and effects from one test cannot leak into the next.
afterEach(() => {
  cleanup();
});
