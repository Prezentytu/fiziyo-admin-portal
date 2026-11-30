import { gql } from '@apollo/client';

/**
 * SPEC-067: pacjent ćwiczy na koncie bliskiej osoby. Osobny dokument zamiast nowych zmiennych w
 * CREATE_SHADOW_PATIENT_MUTATION: wdrożone API bez `accountOwnerEmail` odrzuciłoby cały dokument, a ten wołamy
 * tylko przy włączonej fladze `closeOnesProfiles`. Kontakt pacjenta nie jest potrzebny.
 */
export const CREATE_CLOSE_ONE_PATIENT_MUTATION = gql`
  mutation CreateCloseOnePatient(
    $firstName: String!
    $lastName: String!
    $organizationId: String!
    $clinicId: String
    $contextLabel: String
    $accountOwnerEmail: String!
    $birthYearMonth: String
  ) {
    createShadowPatient(
      firstName: $firstName
      lastName: $lastName
      organizationId: $organizationId
      clinicId: $clinicId
      contextLabel: $contextLabel
      accountOwnerEmail: $accountOwnerEmail
      birthYearMonth: $birthYearMonth
    ) {
      id
      fullname
      birthYearMonth
      accountOwnerAcceptedAt
    }
  }
`;

/** Gabinet poprawia rok i miesiąc urodzenia pacjenta („RRRR-MM”, null czyści). Wymaga uprawnienia AddPatients. */
export const SET_PATIENT_BIRTH_YEAR_MONTH_MUTATION = gql`
  mutation SetPatientBirthYearMonth($patientId: String!, $organizationId: String!, $birthYearMonth: String) {
    setPatientBirthYearMonth(patientId: $patientId, organizationId: $organizationId, birthYearMonth: $birthYearMonth)
  }
`;

/**
 * Gabinet wskazuje konto bliskiej osoby po odmowie właściciela albo pacjentowi bez kontaktu. Zawsze `true`,
 * także gdy pod e-mailem nie ma konta: odpowiedź nie zdradza, czy konto istnieje.
 */
export const SET_PATIENT_ACCOUNT_OWNER_MUTATION = gql`
  mutation SetPatientAccountOwner($patientId: String!, $organizationId: String!, $accountOwnerEmail: String!) {
    setPatientAccountOwner(patientId: $patientId, organizationId: $organizationId, accountOwnerEmail: $accountOwnerEmail)
  }
`;
