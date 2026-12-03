import { gql, type TypedDocumentNode } from '@apollo/client';
import type {
  AppointmentAgendaItem,
  AppointmentRequestQueueItem,
  AppointmentSettings,
  AppointmentSettingsPhone,
} from '@/graphql/types';

// SPEC-077. Gabinet i użytkownik idą z tokenu backendu; żadne zapytanie nie przyjmuje organizationId.

export const APPOINTMENT_REQUEST_FIELDS = gql`
  fragment AppointmentRequestQueueFields on AppointmentRequestQueueItem {
    patientId
    patientName
    patientPhone
    leadTherapistName
    respondedByName
    isMine
    context {
      planEndsAt
      lastExercisedAt
      lastPainNrs
    }
    request {
      id
      status
      reason
      dayParts
      window
      patientNote
      round
      proposedSlots {
        index
        startsAt
        durationMin
        therapistName
        clinicName
        clinicAddress
      }
      proposalValidUntil
      responseNote
      respondedAt
      createdAt
      closedAt
      isOverdue
      appointmentId
    }
  }
`;

export const APPOINTMENT_AGENDA_FIELDS = gql`
  fragment AppointmentAgendaFields on AppointmentAgendaItem {
    patientId
    patientName
    requestId
    appointment {
      id
      startsAt
      durationMin
      status
      source
      therapistName
      clinicName
      clinicAddress
    }
  }
`;

export const GET_APPOINTMENT_SETTINGS_QUERY: TypedDocumentNode<{ appointmentSettings: AppointmentSettings | null }> =
  gql`
    query GetAppointmentSettings {
      appointmentSettings {
        mode
        bookingUrl
        bookingLabel
        reminderHours
        recipients
        canEdit
      }
    }
  `;

/** Osobno od ustawień: błąd (backend bez pól numeru) chowa tylko pole numeru, nie całą stronę „Wizyty”. */
export const GET_APPOINTMENT_SETTINGS_PHONE_QUERY: TypedDocumentNode<{
  appointmentSettings: AppointmentSettingsPhone | null;
}> = gql`
  query GetAppointmentSettingsPhone {
    appointmentSettings {
      contactPhone
      patientPhone
    }
  }
`;

export const GET_APPOINTMENT_REQUESTS_OPEN_COUNT_QUERY: TypedDocumentNode<{ appointmentRequestsOpenCount: number }> =
  gql`
    query GetAppointmentRequestsOpenCount {
      appointmentRequestsOpenCount
    }
  `;

export const GET_APPOINTMENT_REQUESTS_QUERY: TypedDocumentNode<
  { appointmentRequests: AppointmentRequestQueueItem[] },
  { openOnly: boolean }
> = gql`
  query GetAppointmentRequests($openOnly: Boolean!) {
    appointmentRequests(openOnly: $openOnly) {
      ...AppointmentRequestQueueFields
    }
  }
  ${APPOINTMENT_REQUEST_FIELDS}
`;

export const GET_APPOINTMENTS_QUERY: TypedDocumentNode<
  { appointments: AppointmentAgendaItem[] },
  { from: string; to: string; therapistId?: string | null }
> = gql`
  query GetAppointments($from: DateTime!, $to: DateTime!, $therapistId: ID) {
    appointments(from: $from, to: $to, therapistId: $therapistId) {
      ...AppointmentAgendaFields
    }
  }
  ${APPOINTMENT_AGENDA_FIELDS}
`;
