import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { VerificationTaskCard, formatVideoCount } from './VerificationTaskCard';
import { resetVimeoPosterCache } from '@/hooks/useVimeoPosterUrl';
import type { AdminExercise } from '@/graphql/types/adminExercise.types';

vi.mock('next/link', () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

vi.mock('next/image', () => ({
  default: ({ alt, src }: { alt?: string; src?: string }) => <img alt={alt ?? ''} src={src} />,
}));

const baseExercise: AdminExercise = {
  id: 'exercise-1',
  name: 'Przysiad przy ścianie',
  type: 'REPS',
  isActive: true,
  status: 'PENDING_REVIEW',
  hasOpenReport: true,
  openReportCount: 3,
  latestReport: {
    reasonCategory: 'CLINICAL_RISK',
    description: 'Opis wymaga doprecyzowania toru ruchu.',
    createdAt: '2026-03-08T10:00:00.000Z',
    routingTarget: 'PENDING_REVIEW',
  },
};

describe('VerificationTaskCard', () => {
  it('pokazuje badge zgłoszeń i kontekst reportu', () => {
    render(<VerificationTaskCard exercise={baseExercise} />);

    expect(screen.getByTestId('verification-card-exercise-1-reported-badge')).toHaveTextContent('Zgłoszenia (3)');
    expect(screen.getByTestId('verification-card-exercise-1-report-context')).toHaveTextContent(
      'Ryzyko kliniczne: Opis wymaga doprecyzowania toru ruchu.'
    );
  });

  it('nie pokazuje surowego kodu powodu zgłoszenia, także nieznanego', () => {
    const { rerender } = render(<VerificationTaskCard exercise={baseExercise} />);
    expect(screen.getByTestId('verification-card-exercise-1-report-context')).not.toHaveTextContent('CLINICAL_RISK');

    rerender(
      <VerificationTaskCard
        exercise={{ ...baseExercise, latestReport: { ...baseExercise.latestReport!, reasonCategory: 'NEW_BACKEND_CODE' } }}
      />
    );
    expect(screen.getByTestId('verification-card-exercise-1-report-context')).toHaveTextContent(
      'Zgłoszenie: Opis wymaga doprecyzowania toru ruchu.'
    );
  });

  it('obsługuje zaznaczenie bez otwierania detalu ćwiczenia', async () => {
    const user = userEvent.setup();
    const onSelectionChange = vi.fn();

    render(
      <VerificationTaskCard
        exercise={baseExercise}
        selectable
        onSelectionChange={onSelectionChange}
        detailHref="/verification/exercise-1"
      />
    );

    await user.click(screen.getByTestId('verification-card-exercise-1-select-checkbox'));

    expect(onSelectionChange).toHaveBeenCalledWith(true);
    expect(screen.getByTestId('verification-card-exercise-1-select-checkbox')).toBeInTheDocument();
  });
  it('nie oznacza ćwiczenia z filmem YouTube jako „Brak wideo” i nie wstawia linku YouTube do <video>', () => {
    const { container } = render(
      <VerificationTaskCard
        exercise={{
          ...baseExercise,
          videoUrl: 'https://www.youtube.com/watch?v=7rnlAVhAK-8&t=6s',
          imageUrl: 'https://cdn.example/x.jpg',
        }}
      />
    );

    expect(screen.queryByText('Brak wideo')).not.toBeInTheDocument();
    expect(screen.getByText('Wideo')).toBeInTheDocument();
    expect(container.querySelector('video')).toBeNull();
  });

  it('bez zdjęcia pokazuje klatkę z filmu YouTube zamiast pustej ikonki', () => {
    render(
      <VerificationTaskCard
        exercise={{ ...baseExercise, videos: ['https://www.youtube.com/watch?v=7rnlAVhAK-8'] }}
      />
    );

    expect(screen.getByAltText(baseExercise.name)).toHaveAttribute(
      'src',
      'https://img.youtube.com/vi/7rnlAVhAK-8/hqdefault.jpg'
    );
    expect(screen.getByText('Brak obrazu')).toBeInTheDocument();
  });

  it('bez zdjęcia pokazuje klatkę z filmu Vimeo pobraną przez oEmbed', async () => {
    resetVimeoPosterCache();
    const poster = 'https://i.vimeocdn.com/video/2218642626-abc-d_640?region=us';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ thumbnail_url: poster }) } as Response)
    );

    try {
      render(<VerificationTaskCard exercise={{ ...baseExercise, videoUrl: 'https://vimeo.com/1240770958' }} />);

      await waitFor(() => expect(screen.getByAltText(baseExercise.name)).toHaveAttribute('src', poster));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('zdjęcie ćwiczenia ma pierwszeństwo przed klatką z YouTube', () => {
    render(
      <VerificationTaskCard
        exercise={{
          ...baseExercise,
          imageUrl: 'https://cdn.example/x.jpg',
          videoUrl: 'https://www.youtube.com/watch?v=7rnlAVhAK-8',
        }}
      />
    );

    expect(screen.getByAltText(baseExercise.name).getAttribute('src')).toContain('cdn.example/x.jpg');
  });

  it('pokazuje podgląd <video> dla bezpośredniego pliku wideo', () => {
    const { container } = render(
      <VerificationTaskCard exercise={{ ...baseExercise, videoUrl: 'https://cdn.example/clip.mp4' }} />
    );

    expect(screen.queryByText('Brak wideo')).not.toBeInTheDocument();
    expect(container.querySelector('video')).not.toBeNull();
  });

  it('liczy filmy z listy videos, gdy ćwiczenie ma dwa nagrania', () => {
    const { container } = render(
      <VerificationTaskCard
        exercise={{
          ...baseExercise,
          videoUrl: 'https://cdn.example/a.mp4',
          videos: ['https://cdn.example/a.mp4', 'https://cdn.example/b.mp4'],
        }}
      />
    );

    expect(screen.getByText('2 filmy')).toBeInTheDocument();
    expect(screen.queryByText('Brak wideo')).not.toBeInTheDocument();
    expect(container.querySelector('video')?.getAttribute('src')).toContain('a.mp4');
  });

  it('nie ostrzega „Brak wideo”, gdy film jest tylko w liście videos', () => {
    render(<VerificationTaskCard exercise={{ ...baseExercise, videos: ['https://cdn.example/b.mp4'] }} />);

    expect(screen.queryByText('Brak wideo')).not.toBeInTheDocument();
    expect(screen.getByText('Wideo')).toBeInTheDocument();
  });

  it('odmienia liczbę filmów', () => {
    expect([2, 4, 5, 10, 12, 22].map(formatVideoCount)).toEqual([
      '2 filmy',
      '4 filmy',
      '5 filmów',
      '10 filmów',
      '12 filmów',
      '22 filmy',
    ]);
  });

  it('nadal ostrzega „Brak wideo” i „Brak obrazu”, gdy ćwiczenie nie ma mediów', () => {
    render(<VerificationTaskCard exercise={baseExercise} />);

    expect(screen.getByText('Brak wideo')).toBeInTheDocument();
    expect(screen.getByText('Brak obrazu')).toBeInTheDocument();
  });

  it('w kolejce organizacji pokazuje status organizacyjny zamiast globalnego „Szkic”', () => {
    render(
      <VerificationTaskCard
        track="organization"
        exercise={{ ...baseExercise, status: 'DRAFT', organizationVerificationStatus: 'PENDING_ORG_REVIEW' }}
      />
    );

    expect(screen.getByTestId('verification-card-exercise-1-status-badge')).toHaveTextContent('Oczekuje');
    expect(screen.queryByText('Szkic')).not.toBeInTheDocument();
  });

  it('trzyma status, zgłoszenia i braki pod zdjęciem, w treści karty', () => {
    render(<VerificationTaskCard exercise={{ ...baseExercise, imageUrl: 'https://cdn.example/x.jpg' }} />);

    const badges = screen.getByTestId('verification-card-exercise-1-badges');
    const photo = screen.getByAltText(baseExercise.name).closest('.aspect-video');

    expect(badges).toContainElement(screen.getByTestId('verification-card-exercise-1-status-badge'));
    expect(badges).toContainElement(screen.getByTestId('verification-card-exercise-1-reported-badge'));
    expect(badges).toContainElement(screen.getByText('Brak wideo'));
    expect(photo).not.toBeNull();
    expect(photo).not.toContainElement(badges);
  });
});
