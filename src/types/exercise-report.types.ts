export type ExerciseReportReasonCategory =
  | 'WRONG_DESCRIPTION'
  | 'WRONG_MEDIA'
  | 'CLINICAL_RISK'
  | 'DUPLICATE'
  | 'OUTDATED_CONTENT'
  | 'NEEDS_IMPROVEMENT'
  | 'OTHER';

export type ExerciseReportRoutingTarget = 'PENDING_REVIEW' | 'PENDING_ORG_REVIEW' | 'UPDATE_PENDING';

export interface ExerciseReportAuthor {
  userId: string;
  email: string;
  name?: string;
}

export interface ExerciseReportAttachment {
  name: string;
  size: number;
  type: string;
}

export interface CreateExerciseReportInput {
  exerciseId: string;
  exerciseName: string;
  exerciseScope?: 'PERSONAL' | 'ORGANIZATION' | 'GLOBAL';
  exerciseStatus?:
    | 'DRAFT'
    | 'PENDING_REVIEW'
    | 'CHANGES_REQUESTED'
    | 'APPROVED'
    | 'PUBLISHED'
    | 'REJECTED'
    | 'ARCHIVED_GLOBAL'
    | 'UPDATE_PENDING';
  organizationId?: string;
  reasonCategory: ExerciseReportReasonCategory;
  description: string;
  attachments?: ExerciseReportAttachment[];
}

/** Treść powiadomienia na Discordzie; zgłoszenie samo w sobie żyje w logu uwag backendu (A1). */
export interface ExerciseReportNotification {
  exerciseId: string;
  exerciseName: string;
  exerciseScope?: string;
  exerciseStatus?: string;
  organizationId?: string;
  reasonCategory: ExerciseReportReasonCategory;
  description: string;
  attachments: ExerciseReportAttachment[];
  routingTarget: ExerciseReportRoutingTarget;
  reportedBy: ExerciseReportAuthor;
  createdAt: string;
}

export interface ExerciseReportApiResponse {
  success: boolean;
  message?: string;
  error?: string;
}
