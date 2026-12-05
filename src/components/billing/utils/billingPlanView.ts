import type { OrganizationBillingPlan } from '@/types/apollo';

export interface BillingPlanView {
  /** Główny komunikat karty, np. „Korzystasz bezpłatnie do 31.03.2027”. */
  headline: string;
  /** Linia pod nagłówkiem: próg i cena albo uprzedzenie o zmianach. */
  detail: string;
  /** „6 / 20” albo samo „6”, gdy próg nie ma limitu. */
  patients: string;
  /** Limit jest miękki: tylko zaproszenie do rozmowy, pacjenci ćwiczą dalej. */
  overLimitMessage: string | null;
  /** Czy karta pokazuje plan (znany status); steruje testid i etykietą pacjentów. */
  hasPlan: boolean;
  /** Podpis pod liczbą pacjentów. */
  patientsLabel: string;
}

const PATIENTS_LABEL = 'Aktywnych pacjentów';

const FREE_DETAIL = 'O zmianach w rozliczeniu uprzedzimy Cię 14 dni wcześniej.';

function formatDate(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split('-');
  return `${day}.${month}.${year}`;
}

function formatPrice(price: number | null): string {
  if (price === null) return 'wycena indywidualna';
  return `${price.toLocaleString('pl-PL', { maximumFractionDigits: 2 })} zł brutto miesięcznie`;
}

const KNOWN_STATUSES = new Set(['trial', 'active', 'cancelled']);

/** Plan, który panel umie pokazać; nieznany status traktujemy jak brak planu, żeby nie pokazać kwoty przez pomyłkę. */
function knownPlan(plan: OrganizationBillingPlan | null): OrganizationBillingPlan | null {
  return plan && KNOWN_STATUSES.has(plan.status) ? plan : null;
}

/** Krótka etykieta na pasku dashboardu: ta sama decyzja co karta Finansów, bez kwoty. */
export function billingPlanBadge(rawPlan: OrganizationBillingPlan | null): { label: string; hasPlan: boolean } {
  const plan = knownPlan(rawPlan);
  if (!plan || plan.status === 'trial') return { label: 'Okres bezpłatny', hasPlan: false };
  if (plan.status === 'cancelled') return { label: 'Abonament zakończony', hasPlan: true };
  return { label: plan.tierName.charAt(0).toUpperCase() + plan.tierName.slice(1), hasPlan: true };
}

/**
 * Co karta Finansów mówi gabinetowi. Bez planu (null albo API bez zapytania) zostaje widok okresu bezpłatnego
 * bez kwot; kwota pojawia się dopiero, gdy zespół FiziYo ustawi gabinetowi plan.
 */
export function billingPlanView(
  rawPlan: OrganizationBillingPlan | null,
  activePatientsFallback: number
): BillingPlanView {
  const plan = knownPlan(rawPlan);
  if (!plan) {
    return {
      headline: 'Korzystasz bezpłatnie',
      detail: FREE_DETAIL,
      patients: String(activePatientsFallback),
      overLimitMessage: null,
      hasPlan: false,
      patientsLabel: PATIENTS_LABEL,
    };
  }

  const patients =
    plan.patientLimit === null ? String(plan.activePatients) : `${plan.activePatients} / ${plan.patientLimit}`;
  const overLimitMessage = plan.isOverLimit
    ? 'Masz więcej pacjentów, niż obejmuje Twój próg. Pacjenci ćwiczą dalej bez przerw, porozmawiajmy o progu.'
    : null;
  const patientsLabel = plan.patientLimit === null ? PATIENTS_LABEL : 'Pacjenci w planie / limit progu';
  const tierAndPrice = `${plan.tierName}: ${formatPrice(plan.priceGross)}`;
  const guarantee = plan.priceGuaranteedUntil ? `, cena gwarantowana do ${formatDate(plan.priceGuaranteedUntil)}` : '';

  if (plan.status === 'trial') {
    return {
      headline: plan.trialEndsAt ? `Korzystasz bezpłatnie do ${formatDate(plan.trialEndsAt)}` : 'Korzystasz bezpłatnie',
      detail: `Potem ${tierAndPrice}${guarantee}. ${FREE_DETAIL}`,
      patients,
      overLimitMessage,
      hasPlan: true,
      patientsLabel,
    };
  }

  if (plan.status === 'cancelled') {
    return {
      headline: 'Abonament zakończony',
      detail: 'Pacjenci w trakcie planu ćwiczą dalej. Napisz do nas, jeśli chcesz wrócić.',
      patients,
      overLimitMessage: null,
      hasPlan: true,
      patientsLabel,
    };
  }

  return {
    headline: tierAndPrice.charAt(0).toUpperCase() + tierAndPrice.slice(1),
    detail: `Faktura raz w miesiącu, płatność przelewem${guarantee}.`,
    patients,
    overLimitMessage,
    hasPlan: true,
    patientsLabel,
  };
}
