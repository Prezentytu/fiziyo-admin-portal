import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CapabilitiesOverviewCard } from '../CapabilitiesOverviewCard';

vi.mock('@/lib/featureFlags', () => ({ isFeedbackEnabled: () => true }));
vi.mock('../../ChatSessionContext', () => ({
  useChatActions: () => ({ sendMessage: vi.fn(), appendExchange: vi.fn() }),
}));
vi.mock('../../ChatShellControls', () => ({
  useChatShellControls: () => ({ restartTour: vi.fn() }),
}));
vi.mock('@/components/shared/FeedbackDialog', () => ({
  FeedbackDialog: ({ initialType, initialDescription }: { initialType?: string; initialDescription?: string }) => (
    <div data-testid="mock-feedback-dialog">
      <span data-testid="mock-feedback-type">{initialType}</span>
      <span data-testid="mock-feedback-desc">{initialDescription}</span>
    </div>
  ),
}));

describe('CapabilitiesOverviewCard', () => {
  it('„Zgłoś potrzebę funkcji” otwiera zgłoszenie jako sugestię z prefiksem „Potrzeba z czatu”', () => {
    render(
      <CapabilitiesOverviewCard
        testId="chat-card"
        messageId="m1"
        spec={{ component: 'ProductHelp', topic: 'capabilities-overview' }}
      />
    );

    fireEvent.click(screen.getByTestId('chat-card-request-feature-btn'));

    expect(screen.getByTestId('mock-feedback-type')).toHaveTextContent('suggestion');
    expect(screen.getByTestId('mock-feedback-desc')).toHaveTextContent('Potrzeba z czatu:');
  });
});
