// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-design-system/src/web/display.test.tsx
// Responsibility:   Implements display.test.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Badge, CountBadge } from './badge.js';
import { Chip } from './chip.js';
import { EmptyState } from './empty-state.js';
import { Logo, type LogoMark, viewBoxRatio } from './logo.js';
import { Skeleton, SkeletonList } from './skeleton.js';

afterEach(cleanup);

describe('Badge', () => {
  it('applies the tone class', () => {
    render(<Badge tone="danger">Odrzucono</Badge>);
    expect(screen.getByText('Odrzucono').className).toContain('nm-badge-danger');
  });

  it('CountBadge speaks the full count and shows a capped number', () => {
    render(<CountBadge count={240} label="nieprzeczytanych" />);
    expect(screen.getByText('99+').getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('240 nieprzeczytanych')).toBeTruthy();
  });

  it('CountBadge shows small counts as they are and hides zero', () => {
    const { container, rerender } = render(<CountBadge count={3} label="nowe" />);
    expect(screen.getByText('3')).toBeTruthy();
    rerender(<CountBadge count={0} label="nowe" />);
    expect(container.textContent).toBe('');
  });
});

describe('Chip', () => {
  it('toggles and reports the next state', () => {
    const onSelectedChange = vi.fn();
    render(
      <Chip selected={false} onSelectedChange={onSelectedChange}>
        Nieprzeczytane
      </Chip>,
    );
    const chip = screen.getByRole('button', { name: 'Nieprzeczytane' });
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(chip);
    expect(onSelectedChange).toHaveBeenCalledWith(true);
  });

  it('is a plain action chip without a selected prop', () => {
    const onClick = vi.fn();
    const onSelectedChange = vi.fn();
    render(
      <Chip onClick={onClick} onSelectedChange={onSelectedChange}>
        Szukaj
      </Chip>,
    );
    const chip = screen.getByRole('button', { name: 'Szukaj' });
    expect(chip.hasAttribute('aria-pressed')).toBe(false);
    fireEvent.click(chip);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onSelectedChange).not.toHaveBeenCalled();
  });

  it('removes through its own button', () => {
    const onRemove = vi.fn();
    render(
      <Chip removeLabel="Usuń etykietę Faktury" onRemove={onRemove}>
        Faktury
      </Chip>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Usuń etykietę Faktury' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('has no remove button without both a label and a handler', () => {
    render(<Chip removeLabel="Usuń">Faktury</Chip>);
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});

describe('EmptyState', () => {
  it('shows title, description, icon and action', () => {
    render(
      <EmptyState
        title="Brak wiadomości"
        description="Wróć później."
        icon="✉"
        action={<button>Odśwież</button>}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Brak wiadomości' })).toBeTruthy();
    expect(screen.getByText('Wróć później.')).toBeTruthy();
    // The icon's own container is hidden from assistive technology; `getByText` returns that container.
    expect(screen.getByText('✉').getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByRole('button', { name: 'Odśwież' })).toBeTruthy();
  });

  it('omits the optional parts', () => {
    render(<EmptyState title="Pusto" />);
    expect(document.querySelector('.nm-empty-description')).toBeNull();
    expect(document.querySelector('.nm-empty-action')).toBeNull();
    expect(document.querySelector('.nm-empty-icon')).toBeNull();
  });
});

describe('Skeleton', () => {
  it('is hidden from assistive technology and takes explicit sizes', () => {
    render(<Skeleton shape="block" width={120} height="2rem" />);
    const element = document.querySelector('.nm-skeleton') as HTMLElement;
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(element.style.width).toBe('120px');
    expect(element.style.height).toBe('2rem');
    expect(element.className).toContain('nm-skeleton-block');
  });

  it('SkeletonList announces loading once', () => {
    render(<SkeletonList label="Wczytywanie" rows={4} />);
    expect(screen.getByRole('status', { name: 'Wczytywanie' }).getAttribute('aria-busy')).toBe('true');
    expect(document.querySelectorAll('.nm-skeleton-row')).toHaveLength(4);
  });
});

describe('Logo', () => {
  const mark: LogoMark = {
    name: 'Nexus Mail',
    signet: {
      viewBox: '0 0 84 84',
      light: '<defs><linearGradient id="{uid}-g"/></defs><rect width="84" height="84" fill="url(#{uid}-g)"/>',
      dark: '<rect id="{uid}-d" width="84" height="84"/>',
    },
    horizontal: {
      viewBox: '0 0 432 84',
      light: '<rect width="432" height="84"/>',
      dark: '<rect width="432" height="84"/>',
    },
  };

  it('computes the width from the viewBox', () => {
    expect(viewBoxRatio('0 0 432 84')).toBeCloseTo(432 / 84);
    expect(viewBoxRatio('broken')).toBe(1);
  });

  it('renders a light and a dark variant under one accessible name', () => {
    render(<Logo mark={mark} height={40} />);
    const logo = screen.getByRole('img', { name: 'Nexus Mail' });
    const [light, dark] = [...logo.querySelectorAll('svg')];
    expect(light?.getAttribute('class')).toBe('nm-logo-light');
    expect(dark?.getAttribute('class')).toBe('nm-logo-dark');
    expect(light?.getAttribute('height')).toBe('40');
    expect(light?.getAttribute('width')).toBe('40');
  });

  it('makes ids unique per instance and per variant', () => {
    render(
      <>
        <Logo mark={mark} />
        <Logo mark={mark} />
      </>,
    );
    const ids = [...document.querySelectorAll('[id]')].map((element) => element.id);
    expect(ids).toHaveLength(new Set(ids).size);
    expect(ids.every((id) => !id.includes('{uid}'))).toBe(true);
  });

  it('uses the horizontal variant, a custom name, or no name', () => {
    const { rerender } = render(<Logo mark={mark} variant="horizontal" height={42} label="Strona główna" />);
    expect(
      screen.getByRole('img', { name: 'Strona główna' }).querySelector('svg')?.getAttribute('width'),
    ).toBe('216');
    rerender(<Logo mark={mark} label="" />);
    expect(screen.queryByRole('img')).toBeNull();
  });
});

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
