// Eksport wszystkich typów GraphQL
export * from './user.types';
export * from './clinic.types';
export * from './exercise.types';
export * from './assignment.types';
export * from './operation-responses';
export * from './patientInvitation.types';
// Re-export adminExercise types excluding duplicates (ContentStatus, DifficultyLevel are in exercise.types)
export type {
  AdminExercise,
  ExerciseRelationType,
  ExerciseRelationTarget,
  ExerciseRelation,
  ExerciseRelationships,
  RelationCandidate,
  GetExerciseRelationshipsResponse,
  GetRelationCandidatesResponse,
  SearchExercisesForRelationResponse,
  SetExerciseRelationResponse,
  RemoveExerciseRelationResponse,
  RelatedExercise,
  RelatedExercisesResponse,
  RelatedExercisesVariables,
  VerificationStats,
  BulkOperationResult,
  ReviewerStats,
  TagSuggestions,
} from './adminExercise.types';
export * from './aiCredits.types';
export * from './releaseNote.types';
export * from './organization.types';
export * from './support.types';
export * from './exerciseDependencies.types';
export * from './referral.types';
export * from './exerciseSetLog.types';
export * from './trash.types';
export * from './organizationRewards.types';
export * from './appointments.types';
