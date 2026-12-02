import React from 'react';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import * as LanguageContextModule from '../../context/LanguageContext';
import { en } from '../../i18n/en';
import { useSafeT } from '../useSafeT';

describe('Canonical useSafeT hook', () => {
  it('removes duplicate useSafeT export from LanguageContext', () => {
    expect('useSafeT' in LanguageContextModule).toBe(false);
  });

  it('supports interpolation and English -> Uzbek fallback with LanguageProvider', () => {
    const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
      <LanguageContextModule.LanguageProvider>{children}</LanguageContextModule.LanguageProvider>
    );
    const { result } = renderHook(() => useSafeT(), { wrapper });

    expect(result.current('dashboard.title')).toBe('Bugun');
    expect(result.current('dashboard.dueHeadline', { count: 4 })).toBe('4 ta kartani takrorlang');
    // Key present in en but missing in uz falls back to English
    expect(result.current('dashboard.dueHeadlineOne')).toBe(en.dashboard.dueHeadlineOne);
  });

  it('works cleanly when LanguageContext is partially mocked with only useLanguage', () => {
    const spy = vi.spyOn(LanguageContextModule, 'useLanguage').mockReturnValue({
      language: 'en',
      setLanguage: vi.fn(),
      t: undefined as unknown as (key: string) => string,
    });

    const { result } = renderHook(() => useSafeT());
    expect(result.current('dashboard.title')).toBe('Today');
    expect(result.current('dashboard.dueHeadline', { count: 3 })).toBe('Review 3 due cards');
    spy.mockRestore();
  });
});
