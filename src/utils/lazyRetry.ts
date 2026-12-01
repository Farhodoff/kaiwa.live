import React, { lazy, ComponentType, LazyExoticComponent } from 'react';

/**
 * Enhanced React.lazy wrapper that handles chunk mismatch errors after new deployments.
 * If a dynamically imported chunk fails (HTTP 404 / network mismatch), it triggers a
 * one-time clean page reload to fetch the latest index.html and assets.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T } | T>,
): LazyExoticComponent<T> {
  return lazy(async () => {
    const hasRefreshed = sessionStorage.getItem('chunk_retry_refreshed') === 'true';

    try {
      const module = await factory();
      if (!module || (typeof module !== 'object' && typeof module !== 'function')) {
        throw new Error('Dynamically imported module is not an object or function');
      }

      let component: any = null;
      if (typeof module === 'function') {
        component = module;
      } else if ('default' in module && module.default) {
        component = module.default;
      } else {
        const candidate = Object.values(module).find((v) => typeof v === 'function');
        if (candidate) {
          component = candidate;
        }
      }

      if (!component || (typeof component !== 'function' && typeof component !== 'object')) {
        throw new Error('Dynamically imported module is not an object or function');
      }

      sessionStorage.removeItem('chunk_retry_refreshed');
      return { default: component as T };
    } catch (error: any) {
      console.error('[lazyWithRetry] Dynamic import failed:', error);

      const errorMsg = String(error?.message || error || '');
      const isChunkError =
        errorMsg.includes('Failed to fetch dynamically imported module') ||
        errorMsg.includes('Importing a module script failed') ||
        errorMsg.includes('not an object') ||
        errorMsg.includes('not an Object') ||
        errorMsg.includes('loading chunk') ||
        error?.name === 'ChunkLoadError';

      if (isChunkError && !hasRefreshed) {
        sessionStorage.setItem('chunk_retry_refreshed', 'true');
        console.warn('[lazyWithRetry] Reloading page to fetch latest deployment bundle...');
        window.location.reload();
        // Return a temporary empty component while reloading
        return { default: (() => null) as unknown as T };
      }

      // If already refreshed or cannot reload, avoid an unhandled fatal crash:
      // Return a safe inline recovery component instead of throwing unhandled error
      const FallbackComponent = (() =>
        React.createElement(
          'div',
          {
            className: 'flex min-h-[300px] flex-col items-center justify-center p-8 text-center',
          },
          React.createElement(
            'p',
            { className: 'text-sm text-muted-foreground mb-4' },
            'Sahifa yangilangan bo‘lishi mumkin. Davom etish uchun iltimos sahifani yangilang.',
          ),
          React.createElement(
            'button',
            {
              type: 'button',
              onClick: () => {
                sessionStorage.removeItem('chunk_retry_refreshed');
                window.location.reload();
              },
              className:
                'rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90',
            },
            'Sahifani yangilash',
          ),
        )) as unknown as T;

      return { default: FallbackComponent };
    }
  });
}
