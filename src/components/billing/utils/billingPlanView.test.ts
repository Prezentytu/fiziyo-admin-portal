import { describe, expect, it } from 'vitest';
import type { OrganizationBillingPlan } from '@/types/apollo';
import { billingPlanBadge, billingPlanView } from './billingPlanView';

function plan(overrides: Partial<OrganizationBillingPlan> = {}): OrganizationBillingPlan {
  return {
    organizationId: 'org-1',
    tierId: 'do-20',
    tierName: 'Do 20 pacjentów',
    activePatients: 6,
    patientLimit: 20,
    isOverLimit: false,
    status: 'trial',
    trialEndsAt: '2027-03-31T00:00:00Z',
    priceGross: 49,
    priceGuaranteedUntil: '2027-12-31T00:00:00Z',
    ...overrides,
  };
}

describe('billingPlanView', () => {
  it('without a plan keeps the free view with no amount', () => {
    const view = billingPlanView(null, 4);

    expect(view.headline).toBe('Korzystasz bezpłatnie');
    expect(view.patients).toBe('4');
    expect(`${view.headline} ${view.detail}`).not.toMatch(/zł/);
  });

  it('in the trial names the end date, the tier price after it and the guarantee', () => {
    const view = billingPlanView(plan(), 0);

    expect(view.headline).toBe('Korzystasz bezpłatnie do 31.03.2027');
    expect(view.detail).toContain('Do 20 pacjentów: 49 zł brutto miesięcznie, cena gwarantowana do 31.12.2027');
    expect(view.patients).toBe('6 / 20');
  });

  it('an active quote tier shows no amount and no limit', () => {
    const view = billingPlanView(
      plan({
        status: 'active',
        tierName: 'Więcej pacjentów',
        patientLimit: null,
        priceGross: null,
        activePatients: 80,
      }),
      0
    );

    expect(view.headline).toBe('Więcej pacjentów: wycena indywidualna');
    expect(view.patients).toBe('80');
  });

  it('over the limit only invites a conversation and says patients keep exercising', () => {
    const view = billingPlanView(plan({ status: 'active', activePatients: 25, isOverLimit: true }), 0);

    expect(view.overLimitMessage).toMatch(/Pacjenci ćwiczą dalej/);
  });

  it('a cancelled plan says patients keep exercising and shows no limit warning', () => {
    const view = billingPlanView(plan({ status: 'cancelled', isOverLimit: true }), 0);

    expect(view.detail).toMatch(/ćwiczą dalej/);
    expect(view.overLimitMessage).toBeNull();
  });
});

describe('unknown plan status', () => {
  it('falls back to the free view without an amount', () => {
    const view = billingPlanView(plan({ status: 'TRIAL' }), 4);

    expect(view.headline).toBe('Korzystasz bezpłatnie');
    expect(view.detail).not.toMatch(/zł/);
    expect(view.patients).toBe('4');
    expect(view.hasPlan).toBe(false);
    expect(view.patientsLabel).toBe('Aktywnych pacjentów');
  });
});

describe('patients label', () => {
  it('names the tier limit only for a known plan that has one', () => {
    expect(billingPlanView(plan(), 0).patientsLabel).toBe('Pacjenci w planie / limit progu');
    expect(billingPlanView(plan({ patientLimit: null }), 0).patientsLabel).toBe('Aktywnych pacjentów');
    expect(billingPlanView(null, 0).patientsLabel).toBe('Aktywnych pacjentów');
    expect(billingPlanView(plan({ status: 'cancelled' }), 0).hasPlan).toBe(true);
  });
});

describe('billingPlanBadge', () => {
  it('shows the free period without a plan, in trial and for an unknown status', () => {
    expect(billingPlanBadge(null)).toEqual({ label: 'Okres bezpłatny', hasPlan: false });
    expect(billingPlanBadge(plan({ status: 'trial' }))).toEqual({ label: 'Okres bezpłatny', hasPlan: false });
    expect(billingPlanBadge(plan({ status: 'past_due' }))).toEqual({ label: 'Okres bezpłatny', hasPlan: false });
  });

  it('names the tier of an active plan and a cancelled plan, never an amount', () => {
    expect(billingPlanBadge(plan({ status: 'active', tierName: 'do 20 pacjentów' })).label).toBe('Do 20 pacjentów');
    expect(billingPlanBadge(plan({ status: 'cancelled' }))).toEqual({ label: 'Abonament zakończony', hasPlan: true });
  });
});
