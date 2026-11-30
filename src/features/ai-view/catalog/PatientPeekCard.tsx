'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery } from '@apollo/client/react';
import { AlertTriangle, Bell, Check, Info, PanelRight, PencilLine } from 'lucide-react';
import { toast } from 'sonner';

import { useSingleFlight } from '@/hooks/useSingleFlight';

import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ActivityStatusLabel, InitialsAvatar } from '@/components/shared/page';
import { getPatientActivityStatus } from '@/features/patients/utils/patientActivityStatus';
import { SEND_EXERCISE_REMINDERS_MUTATION } from '@/graphql/mutations/users.mutations';
import { GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY } from '@/graphql/queries/patientAssignments.queries';
import { GET_PATIENT_WEEKLY_ADHERENCE_QUERY } from '@/graphql/queries/workoutSessions.queries';
import { cn } from '@/lib/utils';
import { polishPlural } from '@/utils/polishPlural';
import { useChatActions, useChatBusy } from '../ChatSessionContext';
import { pendingReminderIds, selectInactivePatients } from '../utils/inactivePatients';
import { summarizePatientPlans, type PatientPlanSummary } from '../utils/patientPlan';
import type { CardProps } from './cardProps';
import { ChatCard, ChatCardEmpty } from './ChatCard';
import { PatientPlanSection, type AdherenceResponse, type AssignmentsResponse } from './PatientPlanSection';

const MAX_ROWS = 6;
const ROW_CLASS =
  'flex min-h-14 flex-wrap items-center gap-3 border-t-[0.5px] border-hairline pt-2 first:border-t-0 first:pt-0';

interface ReminderResult {
  sendExerciseReminders?: { sent: number; skipped: number };
}

function useReminders(organizationId: string) {
  const [sendReminders] = useMutation<ReminderResult>(SEND_EXERCISE_REMINDERS_MUTATION);
  const [remindedIds, setRemindedIds] = useState<string[]>([]);

  const { run: remind, pending: sending } = useSingleFlight(async (patientIds: string[]) => {
    try {
      const result = await sendReminders({ variables: { organizationId, patientIds } });
      const sent = result.data?.sendExerciseReminders?.sent ?? 0;
      const skipped = result.data?.sendExerciseReminders?.skipped ?? 0;
      // The API counts but does not name who was skipped: mark as reminded only when nobody was.
      if (sent > 0 && skipped === 0) setRemindedIds((previous) => [...new Set([...previous, ...patientIds])]);
      if (sent > 0)
        toast.success(`Wysłano ${sent} ${polishPlural(sent, 'przypomnienie', 'przypomnienia', 'przypomnień')}`);
      if (skipped > 0) {
        toast.info(`Pominięto: ${skipped}. Przypomnienie było już dziś albo pacjent nie ma jeszcze aplikacji.`);
      }
    } catch {
      toast.error('Nie udało się wysłać przypomnienia');
    }
  });

  return { remind, sending, remindedIds };
}

function InactivePatients({ testId }: { readonly testId: string }) {
  const { organizationId, patients, therapistId, showPatient } = useChatActions();
  const attention = selectInactivePatients(patients, therapistId);
  const { remind, sending, remindedIds } = useReminders(organizationId);

  if (!attention) {
    return (
      <ChatCard testId={testId} title="Kto nie ćwiczy">
        <ChatCardEmpty testId={`${testId}-loading`}>Wczytywanie pacjentów…</ChatCardEmpty>
      </ChatCard>
    );
  }

  if (attention.length === 0) {
    return (
      <ChatCard testId={testId} title="Wszyscy ćwiczą">
        <ChatCardEmpty testId={`${testId}-empty`}>
          Każdy z Twoich pacjentów ćwiczy zgodnie z planem i nikt nie zgłosił bólu ani trudności.
        </ChatCardEmpty>
      </ChatCard>
    );
  }

  const shown = attention.slice(0, MAX_ROWS);
  const pending = pendingReminderIds(attention, remindedIds);

  return (
    <ChatCard
      testId={testId}
      title={`Do sprawdzenia: ${attention.length} ${polishPlural(attention.length, 'osoba', 'osoby', 'osób')}`}
      footer={
        <>
          {attention.length > MAX_ROWS ? (
            <Link href="/patients" data-testid={`${testId}-all-link`} className="text-[14px] font-medium text-tint">
              Wszyscy pacjenci
            </Link>
          ) : (
            <span className="text-[13px] text-label-secondary">
              Przypomnienie przyjdzie jako powiadomienie w aplikacji
            </span>
          )}
          <Button
            onClick={() => void remind(pending)}
            disabled={pending.length === 0 || sending}
            data-testid={`${testId}-remind-all-btn`}
          >
            <Bell aria-hidden="true" />
            Przypomnij wszystkim
          </Button>
        </>
      }
    >
      <ul className="flex flex-col gap-2">
        {shown.map((patient) => {
          const isReminded = remindedIds.includes(patient.id);
          return (
            <li key={patient.id} className={ROW_CLASS}>
              <InitialsAvatar name={patient.name} imageUrl={patient.image} muted={patient.isShadowUser} />
              <button
                type="button"
                onClick={() => showPatient(patient.id)}
                data-testid={`${testId}-patient-${patient.id}-btn`}
                className="min-w-0 flex-1 truncate text-left text-[15px] font-semibold text-foreground hover:text-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {patient.name}
              </button>
              <ActivityStatusLabel tone={patient.activity.tone} label={patient.activity.label} />
              {patient.activity.isInactive && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void remind([patient.id])}
                  disabled={isReminded || sending}
                  data-testid={`${testId}-remind-${patient.id}-btn`}
                >
                  {isReminded ? <Check aria-hidden="true" /> : <Bell aria-hidden="true" />}
                  {isReminded ? 'Przypomniano' : 'Przypomnij'}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </ChatCard>
  );
}

function SinglePatientPeekCard({ patientId, testId }: { readonly patientId: string; readonly testId: string }) {
  const { patients, appendExchange, showPatient, sendMessage } = useChatActions();
  const isBusy = useChatBusy();
  const patient = patients.find((candidate) => candidate.id === patientId);

  const { data: assignmentsData, loading: assignmentsLoading } = useQuery<AssignmentsResponse>(
    GET_PATIENT_ASSIGNMENTS_BY_USER_QUERY,
    { variables: { userId: patientId }, skip: !patient }
  );
  const { data: adherenceData } = useQuery<AdherenceResponse>(GET_PATIENT_WEEKLY_ADHERENCE_QUERY, {
    variables: { patientId },
    skip: !patient,
  });

  if (!patient) {
    return (
      <ChatCard testId={testId} title="Nie widzę tego pacjenta">
        <ChatCardEmpty testId={`${testId}-empty`}>Pacjent nie jest na liście tej organizacji.</ChatCardEmpty>
      </ChatCard>
    );
  }

  const plans = summarizePatientPlans(assignmentsData?.patientAssignments ?? [], adherenceData?.patientWeeklyAdherence ?? []);
  const hasActivePlan = plans.length > 0;
  const activity = getPatientActivityStatus(patient.lastActivity, undefined, patient.attention);
  const hasPatientSignal = Boolean(activity.hasPatientSignal);

  const handleModifyPlan = (plan: PatientPlanSummary) => {
    sendMessage(
      `Zmodyfikuj aktywny plan „${plan.name}” pacjenta ${patient.name} — sprawdź ostatnią aktywność i zaproponuj korektę zestawu bez tworzenia duplikatu.`
    );
  };

  const handleSwapExercise = (plan: PatientPlanSummary, exerciseName: string) => {
    sendMessage(
      `W aktywnym planie „${plan.name}” pacjenta ${patient.name} zamień ćwiczenie „${exerciseName}” na łagodniejszy wariant z zachowaniem pozostałych ćwiczeń.`
    );
  };

  const handleAdjustSignal = () => {
    const planPart = plans[0] ? ` w planie „${plans[0].name}”` : '';
    sendMessage(
      `Sprawdź ostatnie zgłoszenie pacjenta ${patient.name} (${activity.label})${planPart} i zaproponuj modyfikację zestawu (zamiana problematycznego ćwiczenia na łagodniejszy wariant, reszta planu bez zmian).`
    );
  };

  return (
    <ChatCard
      testId={testId}
      footer={
        <>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => showPatient(patient.id)}
              data-testid={`${testId}-context-btn`}
            >
              <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
              Panel pacjenta
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-label-tertiary hover:text-foreground"
                  aria-label="Co pokazuje panel pacjenta?"
                  title="Co pokazuje panel pacjenta?"
                  data-testid={`${testId}-context-info-btn`}
                >
                  <Info className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="text-[13px] leading-relaxed text-label-secondary">
                <p className="font-semibold text-foreground">Panel pacjenta</p>
                <p className="mt-1">
                  Otwiera po prawej stronie szybki podgląd: powód wizyty, aktywność w tym tygodniu, najwyższy zgłoszony ból,
                  aktywny zestaw i ostatnią notatkę z wizyty. Panel zostaje widoczny w trakcie rozmowy.
                </p>
              </PopoverContent>
            </Popover>
          </div>
          <div className="flex flex-wrap gap-2">
            {hasActivePlan && (
              <Button
                type="button"
                variant="outline"
                disabled={isBusy}
                onClick={() => handleModifyPlan(plans[0])}
                data-testid={`${testId}-modify-plan-btn`}
              >
                <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                Modyfikuj plan
              </Button>
            )}
            <Button variant="outline" asChild data-testid={`${testId}-open-link`}>
              <Link href={`/patients/${patient.id}`}>Karta pacjenta</Link>
            </Button>
            <Button
              onClick={() =>
                appendExchange(`Ułóż zestaw: ${patient.name}`, {
                  text: `Dodaj ćwiczenia z katalogu albo napisz, na jaki problem, np. „${patient.name}, kolano”.`,
                  spec: { component: 'SetDraft', patientId: patient.id, exerciseIds: [] },
                })
              }
              data-testid={`${testId}-primary-btn`}
            >
              Ułóż zestaw
            </Button>
          </div>
        </>
      }
    >
      <div className="flex items-center gap-3">
        <InitialsAvatar name={patient.name} imageUrl={patient.image} muted={patient.isShadowUser} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-semibold text-foreground">{patient.name}</p>
          {patient.contextLabel && <p className="truncate text-[13px] text-label-secondary">{patient.contextLabel}</p>}
        </div>
        <ActivityStatusLabel tone={activity.tone} label={activity.label} />
      </div>
      {hasActivePlan && hasPatientSignal && (
        <div
          className="flex flex-wrap items-center justify-between gap-2.5 rounded-[14px] border-[0.5px] border-separator bg-fill-quaternary px-3.5 py-2.5 text-[13px]"
          data-testid={`${testId}-signal-banner`}
        >
          <span className="flex min-w-0 items-center gap-2 text-foreground">
            <AlertTriangle
              className={cn(
                'h-4 w-4 shrink-0',
                activity.tone === 'danger' ? 'text-status-danger' : 'text-status-warning'
              )}
              aria-hidden="true"
            />
            <span>
              Pacjent zgłosił: <b className="font-semibold">{activity.label}</b> — możesz od razu dostosować aktywny plan.
            </span>
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isBusy}
            onClick={handleAdjustSignal}
            data-testid={`${testId}-adjust-signal-btn`}
          >
            Dostosuj plan do zgłoszenia
          </Button>
        </div>
      )}
      <PatientPlanSection
        patientId={patient.id}
        testId={`${testId}-plan`}
        assignmentsData={assignmentsData}
        assignmentsLoading={assignmentsLoading}
        adherenceData={adherenceData}
        onModifyPlan={handleModifyPlan}
        onSwapExercise={handleSwapExercise}
        busy={isBusy}
      />
    </ChatCard>
  );
}

export function PatientPeekCard({ spec, testId }: CardProps<'PatientPeek'>) {
  if (!spec.patientId) return <InactivePatients testId={testId} />;
  return <SinglePatientPeekCard patientId={spec.patientId} testId={testId} />;
}
