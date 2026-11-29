import { gql } from '@apollo/client';

/** SPEC-067: konto, na którym pacjent ćwiczy, i jego data urodzenia. Tylko przy fladze `closeOnesProfiles`. */
export const GET_PATIENT_ACCOUNT_OWNER_QUERY = gql`
  query GetPatientAccountOwner($id: String!) {
    userById(id: $id) {
      id
      birthYearMonth
      accountOwnerAcceptedAt
      accountOwnerDeclinedAt
      accountOwner {
        userId
        displayName
        initials
      }
    }
  }
`;

/** Kto zapisał wykonania pacjenta (SPEC-067). Osobno od pełnego fragmentu, bo pole jest tylko w nowym API. */
export const GET_EXERCISE_PROGRESS_RECORDED_BY_QUERY = gql`
  query GetExerciseProgressRecordedBy($userId: String!) {
    exerciseProgress(where: { userId: { eq: $userId } }) {
      id
      recordedByUserId
    }
  }
`;
