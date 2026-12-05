import { GET_CURRENT_BILLING_STATUS_QUERY } from '@/graphql/queries/billing.queries';

/**
 * Status rozliczenia czytają tylko owner i admin (backend odrzuca innych), więc po zapisie
 * odświeżamy go tylko im. Terapeuta i staff nie dostają przy każdym przypisaniu błędu uprawnień.
 */
export function billingRefetchQueries(canViewBilling: boolean, organizationId: string) {
  return canViewBilling && organizationId
    ? [{ query: GET_CURRENT_BILLING_STATUS_QUERY, variables: { organizationId } }]
    : [];
}
