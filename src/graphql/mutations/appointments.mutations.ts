import { gql, type TypedDocumentNode } from '@apollo/client';
import { APPOINTMENT_AGENDA_FIELDS, APPOINTMENT_REQUEST_FIELDS } from '@/graphql/queries/appointments.queries';
import type {
  AppointmentAgendaItem,
  AppointmentRequestQueueItem,
  AppointmentResponseKind,
  AppointmentSettings,
  AppointmentSlotInput,
  UpdateAppointmentSettingsInput,
} from '@/graphql/types';

// SPEC-075: pięć odpowiedzi gabinetu, zmiany wizyt i ustawienia. Gabinet z tokenu backendu.

export const CONFIRM_APPOINTMENT_REQUEST_MUTATION: TypedDocumentNode<
  { confirmAppointmentRequest: AppointmentRequestQueueItem },
  { requestId: string; slot: AppointmentSlotInput; note?: string | null }
> = gql`
  mutation ConfirmAppointmentRequest($requestId: ID!, $slot: AppointmentSlotInput!, $note: String) {
    confirmAppointmentRequest(requestId: $requestId, slot: $slot, note: $note) {
      ...AppointmentRequestQueueFields
    }
  }
  ${APPOINTMENT_REQUEST_FIELDS}
`;

export const PROPOSE_APPOINTMENT_SLOTS_MUTATION: TypedDocumentNode<
  { proposeAppointmentSlots: AppointmentRequestQueueItem },
  { requestId: string; slots: AppointmentSlotInput[]; note?: string | null }
> = gql`
  mutation ProposeAppointmentSlots($requestId: ID!, $slots: [AppointmentSlotInput!]!, $note: String) {
    proposeAppointmentSlots(requestId: $requestId, slots: $slots, note: $note) {
      ...AppointmentRequestQueueFields
    }
  }
  ${APPOINTMENT_REQUEST_FIELDS}
`;

export const RESPOND_APPOINTMENT_REQUEST_MUTATION: TypedDocumentNode<
  { respondAppointmentRequest: AppointmentRequestQueueItem },
  { requestId: string; kind: AppointmentResponseKind; note?: string | null }
> = gql`
  mutation RespondAppointmentRequest($requestId: ID!, $kind: AppointmentResponseKind!, $note: String) {
    respondAppointmentRequest(requestId: $requestId, kind: $kind, note: $note) {
      ...AppointmentRequestQueueFields
    }
  }
  ${APPOINTMENT_REQUEST_FIELDS}
`;

export const RESCHEDULE_APPOINTMENT_MUTATION: TypedDocumentNode<
  { rescheduleAppointment: AppointmentAgendaItem },
  { appointmentId: string; slot: AppointmentSlotInput }
> = gql`
  mutation RescheduleAppointment($appointmentId: ID!, $slot: AppointmentSlotInput!) {
    rescheduleAppointment(appointmentId: $appointmentId, slot: $slot) {
      ...AppointmentAgendaFields
    }
  }
  ${APPOINTMENT_AGENDA_FIELDS}
`;

export const CANCEL_APPOINTMENT_MUTATION: TypedDocumentNode<
  { cancelAppointment: AppointmentAgendaItem },
  { appointmentId: string }
> = gql`
  mutation CancelAppointment($appointmentId: ID!) {
    cancelAppointment(appointmentId: $appointmentId) {
      ...AppointmentAgendaFields
    }
  }
  ${APPOINTMENT_AGENDA_FIELDS}
`;

export const UPDATE_APPOINTMENT_SETTINGS_MUTATION: TypedDocumentNode<
  { updateAppointmentSettings: AppointmentSettings },
  { input: UpdateAppointmentSettingsInput }
> = gql`
  mutation UpdateAppointmentSettings($input: UpdateAppointmentSettingsInput!) {
    updateAppointmentSettings(input: $input) {
      mode
      bookingUrl
      bookingLabel
      reminderHours
      recipients
      canEdit
    }
  }
`;
