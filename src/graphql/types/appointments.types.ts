// SPEC-077: prośba o wizytę bez czatu. Typy odwzorowują backend/schema.graphql (fizjo-app).

export type AppointmentMode = 'PHONE' | 'IN_APP' | 'LINK';
export type AppointmentRecipient = 'LEAD_THERAPIST' | 'STAFF' | 'OWNERS_AND_ADMINS';
export type AppointmentDayPart = 'MORNING' | 'AFTERNOON' | 'EVENING';
export type AppointmentWindow = 'THIS_WEEK' | 'NEXT_WEEK' | 'ANY';
export type AppointmentRequestReason = 'FOLLOW_UP' | 'PAIN_WORSE' | 'PLAN_ENDING' | 'OTHER';
export type AppointmentResponseKind = 'CALL_BACK' | 'REDIRECT' | 'DECLINE';
export type AppointmentRequestStatus =
  | 'OPEN'
  | 'PROPOSED'
  | 'CONFIRMED'
  | 'CALL_BACK'
  | 'REDIRECTED'
  | 'DECLINED'
  | 'WITHDRAWN'
  | 'PROPOSAL_EXPIRED'
  | 'NEEDS_CALL';
export type AppointmentStatus = 'CONFIRMED' | 'CANCELLED_BY_PATIENT' | 'CANCELLED_BY_CLINIC' | 'COMPLETED' | 'NO_SHOW';
export type AppointmentSource = 'REQUEST' | 'MANUAL' | 'PATIENT_REPORTED' | 'EXTERNAL';

export interface AppointmentSlot {
  index: number;
  startsAt: string;
  durationMin: number;
  therapistName: string | null;
  clinicName: string | null;
  clinicAddress: string | null;
}

export interface AppointmentRequestDetails {
  id: string;
  status: AppointmentRequestStatus;
  reason: AppointmentRequestReason;
  dayParts: AppointmentDayPart[];
  window: AppointmentWindow;
  patientNote: string | null;
  round: number;
  proposedSlots: AppointmentSlot[];
  proposalValidUntil: string | null;
  responseNote: string | null;
  respondedAt: string | null;
  createdAt: string;
  closedAt: string | null;
  isOverdue: boolean;
  appointmentId: string | null;
}

export interface AppointmentRequestQueueItem {
  request: AppointmentRequestDetails;
  patientId: string;
  patientName: string;
  patientPhone: string | null;
  leadTherapistName: string | null;
  respondedByName: string | null;
  isMine: boolean;
  context: { planEndsAt: string | null; lastExercisedAt: string | null; lastPainNrs: number | null };
}

export interface AppointmentDetails {
  id: string;
  startsAt: string;
  durationMin: number;
  status: AppointmentStatus;
  source: AppointmentSource;
  therapistName: string | null;
  clinicName: string | null;
  clinicAddress: string | null;
}

export interface AppointmentAgendaItem {
  appointment: AppointmentDetails;
  patientId: string;
  patientName: string;
  requestId: string | null;
}

export interface AppointmentSettings {
  mode: AppointmentMode;
  bookingUrl: string | null;
  bookingLabel: string | null;
  reminderHours: number;
  recipients: AppointmentRecipient[];
  canEdit: boolean;
}

/** Telefon do umawiania wizyt; osobne zapytanie, żeby starszy backend bez tych pól nie ukrył całej strony. */
export interface AppointmentSettingsPhone {
  /** Numer wpisany w ustawieniach (telefon gabinetu). */
  contactPhone: string | null;
  /** Numer, który pacjent naprawdę zobaczy: wpisany albo kontakt placówki. */
  patientPhone: string | null;
}

export interface AppointmentSlotInput {
  startsAt: string;
  durationMin: number;
  clinicId: string | null;
  therapistId: string | null;
}

export interface UpdateAppointmentSettingsInput {
  mode: AppointmentMode;
  bookingUrl: string | null;
  bookingLabel: string | null;
  reminderHours: number;
  recipients: AppointmentRecipient[];
  /** Pomiń, gdy backend nie zna pola; null = bez zmian, pusty tekst = usuń numer. */
  contactPhone?: string | null;
}
