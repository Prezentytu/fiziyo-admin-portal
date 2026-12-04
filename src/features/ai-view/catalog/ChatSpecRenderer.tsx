'use client';

import type { ChatCardSpec } from '../utils/chatCards';
import { AddPatientCard } from './AddPatientCard';
import { ClarifyCard } from './ClarifyCard';
import { ExerciseDiscussionCard } from './ExerciseDiscussionCard';
import { CreateExerciseCard } from './CreateExerciseCard';
import { DocumentResultCard } from './DocumentResultCard';
import { CatalogCountsCard } from './CatalogCountsCard';
import { CatalogFrequencyCard } from './CatalogFrequencyCard';
import { ExerciseIdeasCard } from './ExerciseIdeas';
import { ExerciseResultsCard } from './ExerciseResultsCard';
import { ProductHelpCard } from './ProductHelpCard';
import { NavigateCard } from './NavigateCard';
import { PatientPeekCard } from './PatientPeekCard';
import { PickPatientCard } from './PickPatientCard';
import { ScanVisitCard } from './ScanVisitCard';
import { ScheduleCard } from './ScheduleCard';
import { SendSummaryCard } from './SendSummaryCard';
import { SentCard } from './SentCard';
import { SetDraftCard } from './SetDraftCard';
import { SetSavedCard } from './SetSavedCard';
import { PatientAddedCard } from './PatientAddedCard';
import { ExerciseCreatedCard } from './ExerciseCreatedCard';
import { WeekPlanCard } from './WeekPlanCard';

interface ChatSpecRendererProps {
  readonly spec: ChatCardSpec;
  readonly testId: string;
  readonly messageId: string;
  readonly chosen?: string;
  readonly request?: string;
  readonly isNew?: boolean;
}

/** The only place that maps a card spec (dispatcher, AI or rules, or a flow step) to UI. */
export function ChatSpecRenderer({ spec, testId, messageId, chosen, request, isNew }: ChatSpecRendererProps) {
  const common = { messageId, chosen };
  switch (spec.component) {
    case 'SetDraft':
      return <SetDraftCard spec={spec} testId={`${testId}-set-draft`} request={request} {...common} />;
    case 'AssignSummary':
      // A known set for a known patient is the same flow: check the exercises, then the schedule.
      return (
        <SetDraftCard
          spec={{ component: 'SetDraft', setId: spec.setId, patientId: spec.patientId, exerciseIds: [] }}
          testId={`${testId}-assign-summary`}
          {...common}
        />
      );
    case 'WeekPlan':
      return <WeekPlanCard spec={spec} testId={`${testId}-week-plan`} {...common} />;
    case 'ExerciseResults':
      return <ExerciseResultsCard spec={spec} testId={`${testId}-exercise-results`} request={request} {...common} />;
    case 'PatientPeek':
      return <PatientPeekCard spec={spec} testId={`${testId}-patient-peek`} {...common} />;
    case 'ProductHelp':
      return <ProductHelpCard spec={spec} testId={`${testId}-product-help`} isNew={isNew} {...common} />;
    case 'Navigate':
      if (spec.route === 'patient-new') {
        return <AddPatientCard spec={{ component: 'AddPatient' }} testId={`${testId}-add-patient`} {...common} />;
      }
      return <NavigateCard spec={spec} testId={`${testId}-navigate`} {...common} />;
    case 'Clarify':
      return <ClarifyCard spec={spec} testId={`${testId}-clarify`} {...common} />;
    case 'AddPatient':
      return <AddPatientCard spec={spec} testId={`${testId}-add-patient`} {...common} />;
    case 'CreateExercise':
      if (spec.discussion)
        return (
          <ExerciseDiscussionCard
            spec={spec}
            discussion={spec.discussion}
            testId={`${testId}-exercise-discussion`}
            {...common}
          />
        );
      return <CreateExerciseCard spec={spec} testId={`${testId}-create-exercise`} {...common} />;
    case 'PickPatient':
      return <PickPatientCard spec={spec} testId={`${testId}-pick-patient`} {...common} />;
    case 'Schedule':
      return <ScheduleCard spec={spec} testId={`${testId}-schedule`} {...common} />;
    case 'CatalogFrequency':
      return <CatalogFrequencyCard spec={spec} testId={`${testId}-catalog-frequency`} {...common} />;
    case 'SendSummary':
      return <SendSummaryCard spec={spec} testId={`${testId}-send-summary`} {...common} />;
    case 'Sent':
      return <SentCard spec={spec} testId={`${testId}-sent`} {...common} />;
    case 'SetSaved':
      return <SetSavedCard spec={spec} testId={`${testId}-set-saved`} {...common} />;
    case 'PatientAdded':
      return <PatientAddedCard spec={spec} testId={`${testId}-patient-added`} {...common} />;
    case 'ExerciseCreated':
      return <ExerciseCreatedCard spec={spec} testId={`${testId}-exercise-created`} {...common} />;
    case 'ScanVisit':
      return <ScanVisitCard spec={spec} testId={`${testId}-scan-visit`} {...common} />;
    case 'DocumentResult':
      return <DocumentResultCard spec={spec} testId={`${testId}-document`} {...common} />;
    case 'ExerciseIdeas':
      return <ExerciseIdeasCard spec={spec} testId={`${testId}-exercise-ideas`} {...common} />;
    case 'CatalogCounts':
      return <CatalogCountsCard spec={spec} testId={`${testId}-catalog-counts`} {...common} />;
  }
}
