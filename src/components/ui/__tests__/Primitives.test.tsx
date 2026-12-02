import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { BookOpen } from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  LearningListItem,
  LoadingState,
  PageHeader,
  PrimaryAction,
  SectionHeader,
  SegmentedControl,
} from '../index';

vi.mock('@/context/LanguageContext', () => ({
  useLanguage: () => ({
    language: 'uz',
    setLanguage: vi.fn(),
    t: (key: string) => key,
  }),
  useSafeT: () => (key: string) => {
    const map: Record<string, string> = {
      'common.emptyTitle': "Hozircha ma'lumot yo'q",
      'common.loading': 'Yuklanmoqda...',
      'common.error': 'Xatolik yuz berdi',
      'common.retry': 'Qayta urinish',
      'common.back': 'Orqaga',
    };
    return map[key] ?? key;
  },
}));

describe('Canonical UI Primitives', () => {
  it('renders PageHeader with eyebrow, title, subtitle, back link, and badge', () => {
    render(
      <MemoryRouter>
        <PageHeader
          eyebrow="2-dekabr"
          title="Bugun"
          subtitle="Kunlik yapon tili rejasi"
          backTo="/dashboard"
          backLabel="Orqaga"
          badge={<span>JLPT N5</span>}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Bugun' })).toBeInTheDocument();
    expect(screen.getByText('2-dekabr')).toBeInTheDocument();
    expect(screen.getByText('Kunlik yapon tili rejasi')).toBeInTheDocument();
    expect(screen.getByText('JLPT N5')).toBeInTheDocument();
    const backLink = screen.getByRole('link', { name: 'Orqaga' });
    expect(backLink).toHaveAttribute('href', '/dashboard');
    expect(backLink.className).toContain('min-h-11');
  });

  it('gives PageHeader back-link a localized accessible name even when backLabel is omitted', () => {
    render(
      <MemoryRouter>
        <PageHeader title="Dars" backTo="/jlpt" />
      </MemoryRouter>,
    );

    const backLink = screen.getByRole('link', { name: 'Orqaga' });
    expect(backLink).toHaveAttribute('href', '/jlpt');
    expect(backLink).toHaveAccessibleName('Orqaga');
  });

  it('supports an h2 title when nested inside a page shell', () => {
    render(
      <MemoryRouter>
        <PageHeader title="Nested section" titleLevel={2} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Nested section' })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { level: 1, name: 'Nested section' }),
    ).not.toBeInTheDocument();
  });

  it('renders PrimaryAction as link or button with >= 44px touch target and loading state', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <PrimaryAction to="/jlpt">Darsni boshlash</PrimaryAction>
      </MemoryRouter>,
    );

    const link = screen.getByRole('link', { name: 'Darsni boshlash' });
    expect(link).toHaveAttribute('href', '/jlpt');
    expect(link.className).toContain('min-h-12');

    rerender(
      <MemoryRouter>
        <PrimaryAction onClick={onClick} loading>
          Saqlanmoqda
        </PrimaryAction>
      </MemoryRouter>,
    );

    const button = screen.getByRole('button', { name: 'Saqlanmoqda' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('renders SectionHeader with configurable heading level and action slot', () => {
    render(
      <SectionHeader
        id="plan-heading"
        headingLevel="h3"
        title="Bugungi reja"
        description="3 bosqich"
        action={<button type="button">Barchasi</button>}
      />,
    );

    const heading = screen.getByRole('heading', { level: 3, name: 'Bugungi reja' });
    expect(heading).toHaveAttribute('id', 'plan-heading');
    expect(screen.getByText('3 bosqich')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Barchasi' })).toBeInTheDocument();
  });

  it('supports radiogroup semantics and keyboard navigation in SegmentedControl', () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        ariaLabel="JLPT darajasi"
        value="N5"
        onChange={onChange}
        options={[
          { value: 'N5', label: 'N5' },
          { value: 'N4', label: 'N4' },
          { value: 'N3', label: 'N3', disabled: true },
          { value: 'N2', label: 'N2' },
        ]}
      />,
    );

    expect(screen.getByRole('radiogroup', { name: 'JLPT darajasi' })).toBeInTheDocument();
    const n5 = screen.getByRole('radio', { name: 'N5' });
    const n4 = screen.getByRole('radio', { name: 'N4' });
    expect(n5).toHaveAttribute('aria-checked', 'true');
    expect(n5.className).toContain('min-h-11');

    fireEvent.keyDown(n5, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith('N4');

    fireEvent.keyDown(n4, { key: 'End' });
    expect(onChange).toHaveBeenCalledWith('N2');
  });

  it('renders LearningListItem in link, button, and static modes with semantic status', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <LearningListItem
          to="/flashcards"
          leading={<BookOpen className="h-4 w-4" />}
          title="Takrorlash"
          description="12 ta karta tayyor"
          meta="01"
          status="active"
        />
      </MemoryRouter>,
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/flashcards');
    expect(link.className).toContain('min-h-14');
    expect(screen.getByText('Takrorlash').className).toContain('text-primary');

    rerender(
      <MemoryRouter>
        <LearningListItem title="Dars" onClick={onClick} status="completed" />
      </MemoryRouter>,
    );
    const btn = screen.getByRole('button', { name: /Dars/ });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Dars').className).toContain('text-success');
  });

  it('renders EmptyState, LoadingState, and ErrorState with i18n defaults and accessible roles', () => {
    const onRetry = vi.fn();
    render(
      <div>
        <EmptyState description="Yangi karta qo'shing" />
        <LoadingState variant="skeleton" lines={2} />
        <ErrorState description="Tarmoq uzildi" onRetry={onRetry} />
      </div>,
    );

    expect(screen.getByText("Hozircha ma'lumot yo'q")).toBeInTheDocument();
    expect(screen.getByText("Yangi karta qo'shing")).toBeInTheDocument();

    const loadingStatus = screen.getByRole('status', { name: 'Yuklanmoqda...' });
    expect(loadingStatus).toBeInTheDocument();

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Xatolik yuz berdi');
    expect(alert).toHaveTextContent('Tarmoq uzildi');

    const retryBtn = screen.getByRole('button', { name: 'Qayta urinish' });
    expect(retryBtn.className).toContain('min-h-11');
    fireEvent.click(retryBtn);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
