/**
 * Router-aware navigation bridge.
 * `shared/api/http.ts` runs outside the React tree, so it cannot call `useNavigate`.
 * A component rendered inside the router registers the real `navigate` here
 * (see `app/NavigationBridge.tsx`).
 */
export interface NavigateOptions {
  replace?: boolean;
}

type NavigateFn = (to: string, options?: NavigateOptions) => void;

let navigateFn: NavigateFn | null = null;

export function registerNavigator(fn: NavigateFn): void {
  navigateFn = fn;
}

export function navigateTo(to: string, options?: NavigateOptions): void {
  if (navigateFn) {
    navigateFn(to, options);
    return;
  }
  // Only reached before the router is mounted.
  if (typeof window !== 'undefined') {
    window.location.assign(to);
  }
}
