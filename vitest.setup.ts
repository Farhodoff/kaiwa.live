import '@testing-library/jest-dom';
import { vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const nativeFetch = globalThis.fetch.bind(globalThis);

// Vite serves public files from the site root. Reproduce that behavior in jsdom
// so data loaders are exercised without requiring a running development server.
globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const requestUrl =
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (requestUrl.startsWith('/data/')) {
    const relativePath = requestUrl.slice(1).split(/[?#]/, 1)[0];
    const filePath = path.resolve(process.cwd(), 'public', relativePath);
    const publicRoot = `${path.resolve(process.cwd(), 'public')}${path.sep}`;
    if (!filePath.startsWith(publicRoot)) return new Response(null, { status: 403 });

    try {
      return new Response(await readFile(filePath), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  }
  return nativeFetch(input, init);
};

// Mock localStorage globally
const localStorageMock = (function () {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value.toString();
    }),
    removeItem: vi.fn((key: string) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    }),
    key: vi.fn((index: number) => Object.keys(store)[index] || null),
    get length() {
      return Object.keys(store).length;
    },
  };
})();

Object.defineProperty(window, 'localStorage', { value: localStorageMock });

// Mock matchMedia for jsdom (used by some UI libs or checks)
window.matchMedia =
  window.matchMedia ||
  function () {
    return {
      matches: false,
      addListener: function () {},
      removeListener: function () {},
    };
  };

// Mock IntersectionObserver for jsdom & framer-motion useInView
class MockIntersectionObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

Object.defineProperty(window, 'IntersectionObserver', {
  writable: true,
  configurable: true,
  value: MockIntersectionObserver,
});

Object.defineProperty(global, 'IntersectionObserver', {
  writable: true,
  configurable: true,
  value: MockIntersectionObserver,
});

// Mock scrollIntoView (not implemented in jsdom)
window.HTMLElement.prototype.scrollIntoView = vi.fn();

// Mock HTMLMediaElement methods (play, pause, load) for jsdom
if (typeof window !== 'undefined' && window.HTMLMediaElement) {
  window.HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
  window.HTMLMediaElement.prototype.pause = vi.fn();
  window.HTMLMediaElement.prototype.load = vi.fn();
}
