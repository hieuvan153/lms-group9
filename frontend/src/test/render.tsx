import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { queryClient } from '../shared/api/query-client';

interface RenderOptions {
  route?: string;
  /** History state of the first entry, as `navigate(path, { state })` would set it. */
  state?: unknown;
}

/**
 * Renders a component with a fresh QueryClient (no retry) and a MemoryRouter.
 *
 * The global `queryClient` is also cleared before each render because several
 * modules mutate it directly (`signOut`, the 401 handler in `http.ts`,
 * `SignInPage`). Without clearing it, stale state from a previous test can leak
 * into the current one even though a fresh client is provided via context.
 */
export function renderWithProviders(
  ui: ReactElement,
  { route = '/', state }: RenderOptions = {},
): RenderResult {
  queryClient.clear();
  const testQueryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={testQueryClient}>
      <MemoryRouter initialEntries={[state === undefined ? route : { pathname: route, state }]}>
        {ui}
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
