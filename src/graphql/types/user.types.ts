/**
 * Typy dla modelu User zgodne z nową strukturą backendu
 */

/**
 * Enum dla ról systemowych
 */
export enum SystemRole {
  SITE_SUPER_ADMIN = 'site_super_admin',
  SITE_ADMIN = 'site_admin',
}

/**
 * Enum dla ról w organizacji (lowercase - zgodne z bazą danych)
 */
export enum OrganizationRole {
  OWNER = 'owner',
  ADMIN = 'admin',
  THERAPIST = 'therapist',
  STAFF = 'staff',
}

/**
 * Dane osobowe użytkownika
 */
export interface PersonalDataUser {
  firstName: string;
  lastName: string;
}

/**
 * Dane kontaktowe użytkownika
 */
export interface ContactData {
  phone: string;
  address: string;
}

/**
 * Pełna struktura użytkownika
 */
export interface User {
  id: string;
  creationTime: string;
  clerkId: string;
  username: string;
  fullname: string;
  email: string;
  image?: string;
  systemRole?: SystemRole;
  defaultOrganizationId?: string;
  isShadowUser?: boolean;
  hasPassword: boolean;
  personalData: PersonalDataUser;
  contactData: ContactData;
  isActive: boolean;
  organizationIds: string[];
}

/**
 * Informacje o organizacji użytkownika z rolą
 * Backend zwraca role jako lowercase strings: "owner", "admin", "therapist", "staff"
 */
export interface UserOrganizationWithRole {
  organizationId: string;
  organizationName: string;
  role: string; // lowercase string z backendu
  joinedAt: string;
}

/**
 * Użytkownik z fragmentu UserLookupFragment (Smart Patient Lookup)
 */
export interface UserLookup {
  id: string;
  fullname: string;
  email?: string;
  image?: string;
  isShadowUser?: boolean;
  isActive?: boolean;
  organizationIds?: string[];
  personalData?: {
    firstName?: string;
    lastName?: string;
  };
  contactData?: {
    phone?: string;
  };
}

/**
 * Odpowiedź z zapytania FindUserByEmail
 */
export interface FindUserByEmailData {
  userByEmail: UserLookup | null;
}

/**
 * Odpowiedź z zapytania FindUserByPhone
 */
export interface FindUserByPhoneData {
  userByPhone: UserLookup | null;
}

/**
 * SPEC-067 „Bliscy”: osoba, na której koncie pacjent ćwiczy jako profil. Backend podaje tylko imię i inicjały,
 * bez kontaktu.
 */
export interface CarePerson {
  userId: string;
  displayName: string;
  initials: string;
}

/** Pola profilu na koncie bliskiej osoby (SPEC-067). Czytane osobnym zapytaniem tylko przy włączonej fladze. */
export interface PatientAccountOwnerData {
  userById: {
    id: string;
    birthYearMonth?: string | null;
    accountOwnerAcceptedAt?: string | null;
    /** Właściciel konta odrzucił profil; gabinet może wskazać inne konto (`setPatientAccountOwner`). */
    accountOwnerDeclinedAt?: string | null;
    accountOwner?: CarePerson | null;
  } | null;
}

/** Kto zapisał wykonanie (SPEC-067): inny niż pacjent = właściciel konta, na którym pacjent ćwiczy. */
export interface ExerciseProgressRecordedByData {
  exerciseProgress: Array<{ id: string; recordedByUserId?: string | null }>;
}

export interface CreateCloseOnePatientData {
  createShadowPatient: {
    id: string;
    fullname: string;
    birthYearMonth?: string | null;
    accountOwnerAcceptedAt?: string | null;
  } | null;
}

export interface CreateCloseOnePatientVariables {
  firstName: string;
  lastName: string;
  organizationId: string;
  clinicId: string | null;
  contextLabel: string | null;
  accountOwnerEmail: string;
  birthYearMonth: string | null;
}

export interface SetPatientBirthYearMonthData {
  setPatientBirthYearMonth: boolean;
}

export interface SetPatientBirthYearMonthVariables {
  patientId: string;
  organizationId: string;
  birthYearMonth: string | null;
}

export interface SetPatientAccountOwnerData {
  setPatientAccountOwner: boolean;
}

export interface SetPatientAccountOwnerVariables {
  patientId: string;
  organizationId: string;
  accountOwnerEmail: string;
}
