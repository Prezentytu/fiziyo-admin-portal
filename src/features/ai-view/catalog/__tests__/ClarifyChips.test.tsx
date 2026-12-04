import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ComposerDraftContext, ComposerDraftMergeContext } from '../../ComposerDraftContext';
import { ClarifyChips } from '../ClarifyChips';

const QUESTIONS = [
  { label: 'Jaki jest cel?', topic: 'Cel ćwiczeń', options: ['siła', 'rozciąganie', 'stabilizacja'], multi: true },
  { label: 'Które biodro?', topic: 'Strona ciała', options: ['lewe', 'prawe', 'oba'] },
];

function renderChips(initialComposer = '') {
  const draft = vi.fn();
  let composerState = initialComposer;
  const merge = vi.fn((updater: (current: string) => string) => {
    composerState = updater(composerState);
  });
  render(
    <ComposerDraftContext.Provider value={draft}>
      <ClarifyChips hint="Zaznacz odpowiedzi" questions={QUESTIONS} testId="clarify" />
    </ComposerDraftContext.Provider>
  );
  const option = (question: number, index: number) =>
    screen.getByTestId(`clarify-${question}-option-${index}-btn`);
  return { draft, merge, getComposer: () => composerState, option };
}

// 25.11 (Przemek): odpowiedź wybiera się kliknięciem, a wiadomość jest gotowa do wysłania bez pisania.
describe('ClarifyChips', () => {
  it('pokazuje pytanie z gotowymi odpowiedziami, a klik składa wiadomość', () => {
    const { draft, option } = renderChips();

    expect(screen.getByTestId('clarify-0').textContent).toContain('Jaki jest cel?');
    fireEvent.click(option(0, 0));
    fireEvent.click(option(0, 2));
    fireEvent.click(option(1, 1));

    expect(option(0, 0).getAttribute('aria-pressed')).toBe('true');
    expect(draft).toHaveBeenLastCalledWith('Cel ćwiczeń: siła, stabilizacja\nStrona ciała: prawe');
  });

  it('w pytaniu jednokrotnym zamienia odpowiedź, a drugi klik ją odznacza', () => {
    const { draft, option } = renderChips();

    fireEvent.click(option(1, 0));
    fireEvent.click(option(1, 2));
    expect(draft).toHaveBeenLastCalledWith('Strona ciała: oba');
    expect(option(1, 0).getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(option(1, 2));
    expect(draft).toHaveBeenLastCalledWith('');
  });

  it('„+ Dodatkowa uwaga” rozwija pole i dopisuje wolną linię pod wybranymi odpowiedziami', () => {
    const { draft, option } = renderChips();

    fireEvent.click(screen.getByTestId('clarify-other-btn'));
    expect(draft).toHaveBeenLastCalledWith('Doprecyzowanie: ');
    fireEvent.change(screen.getByTestId('clarify-other-input'), { target: { value: 'bez pozycji klęczącej' } });
    expect(draft).toHaveBeenLastCalledWith('Doprecyzowanie: bez pozycji klęczącej');

    fireEvent.click(option(0, 1));
    expect(draft).toHaveBeenLastCalledWith('Cel ćwiczeń: rozciąganie\nDoprecyzowanie: bez pozycji klęczącej');
  });

  // SPEC-076 (pkt 1 & 9): „+ dopisz” przy konkretnym pytaniu + bezstratne scalanie w composerze.
  it('„+ dopisz” przy pytaniu rozwija input i skleja odpowiedź z wybranymi chipami bez kasowania ręcznego tekstu', () => {
    let composerText = 'Pacjent po pracy zmianowej';
    const merge = vi.fn((updater: (current: string) => string) => {
      composerText = updater(composerText);
    });
    render(
      <ComposerDraftContext.Provider value={vi.fn()}>
        <ComposerDraftMergeContext.Provider value={merge}>
          <ClarifyChips hint="Zaznacz odpowiedzi" questions={QUESTIONS} testId="clarify" />
        </ComposerDraftMergeContext.Provider>
      </ComposerDraftContext.Provider>
    );

    fireEvent.click(screen.getByTestId('clarify-0-option-0-btn'));
    fireEvent.click(screen.getByTestId('clarify-0-custom-btn'));
    fireEvent.change(screen.getByTestId('clarify-0-custom-input'), { target: { value: 'kontrola rotacji' } });
    fireEvent.click(screen.getByTestId('clarify-1-option-0-btn'));

    expect(composerText).toBe(
      'Pacjent po pracy zmianowej\nCel ćwiczeń: siła, kontrola rotacji\nStrona ciała: lewe'
    );
  });

  it('shows „Dobierz ponownie z wybranymi” when answers are picked and sends them while clearing the clarify draft block', () => {
    let composerText = 'Uwaga własna';
    const merge = vi.fn((updater: (current: string) => string) => {
      composerText = updater(composerText);
    });
    const onSubmit = vi.fn();
    render(
      <ComposerDraftContext.Provider value={vi.fn()}>
        <ComposerDraftMergeContext.Provider value={merge}>
          <ClarifyChips hint="Zaznacz odpowiedzi" questions={QUESTIONS} testId="clarify" onSubmit={onSubmit} />
        </ComposerDraftMergeContext.Provider>
      </ComposerDraftContext.Provider>
    );

    expect(screen.queryByTestId('clarify-regenerate-btn')).toBeNull();
    fireEvent.click(screen.getByTestId('clarify-1-option-0-btn'));
    const regenerate = screen.getByTestId('clarify-regenerate-btn');
    expect(regenerate).toHaveTextContent('Dobierz ponownie z wybranymi');

    fireEvent.click(regenerate);
    expect(onSubmit).toHaveBeenCalledWith('Strona ciała: lewe');
    expect(composerText).toBe('Uwaga własna');
  });
});
