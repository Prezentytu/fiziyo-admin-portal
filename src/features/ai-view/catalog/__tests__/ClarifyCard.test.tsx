import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ClarifyCard } from '../ClarifyCard';
import type { CardProps } from '../cardProps';

const actions = vi.hoisted(() => ({
  sendMessage: vi.fn(),
  markChosen: vi.fn(),
  appendExchange: vi.fn(),
  choosePatient: vi.fn(),
}));

vi.mock('../../ChatSessionContext', () => ({
  useChatActions: () => ({ ...actions, patients: [] }),
  useChatBusy: () => false,
}));

const baseProps: CardProps<'Clarify'> = {
  spec: {
    component: 'Clarify',
    question: 'Co najbardziej opisuje sytuację barku?',
    options: ['Po urazie', 'Po operacji'],
  },
  testId: 'clarify',
  messageId: 'm1',
};

describe('ClarifyCard', () => {
  beforeEach(() => {
    actions.sendMessage.mockReset();
    actions.markChosen.mockReset();
  });

  it('offers an inline „Inne…” text input that marks chosen and sends the custom therapist answer', () => {
    render(<ClarifyCard {...baseProps} />);

    fireEvent.click(screen.getByTestId('clarify-other-btn'));
    fireEvent.change(screen.getByTestId('clarify-other-input'), {
      target: { value: 'Przewlekły ból bez wyraźnego urazu' },
    });
    fireEvent.click(screen.getByTestId('clarify-other-submit-btn'));

    expect(actions.markChosen).toHaveBeenCalledWith('m1', 'Przewlekły ból bez wyraźnego urazu');
    expect(actions.sendMessage).toHaveBeenCalledWith('Przewlekły ból bez wyraźnego urazu');
  });

  it('does not show „Inne…” on a patient confirmation question', () => {
    render(
      <ClarifyCard
        {...baseProps}
        spec={{
          component: 'Clarify',
          question: 'Czy chodzi o Krystyna Nowakowska?',
          options: ['Tak, to Krystyna', 'Inny pacjent'],
          choices: [{ label: 'Tak, to Krystyna', patientId: 'p-1' }, { label: 'Inny pacjent' }],
        }}
      />
    );

    expect(screen.queryByTestId('clarify-other-btn')).toBeNull();
  });
});
