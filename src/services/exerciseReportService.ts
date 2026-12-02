import type { CreateExerciseReportInput, ExerciseReportApiResponse } from '@/types/exercise-report.types';

export interface ExerciseInfo {
  id: string;
  name: string;
  exerciseId?: string;
}

export interface PatientInfo {
  id: string;
  name: string;
}

export interface ExerciseReportData {
  message: string;
  exerciseSet: {
    id: string;
    name: string;
    exercises: ExerciseInfo[];
  };
  patients: PatientInfo[];
  reporter: {
    userId: string;
    email: string;
    name?: string;
  };
  organizationId: string;
}

interface ExerciseReportResult {
  success: boolean;
  error?: string;
}

let lastReportTime = 0;
const RATE_LIMIT_MS = 60000;

function canSendReport(): boolean {
  return Date.now() - lastReportTime >= RATE_LIMIT_MS;
}

function updateLastReportTime(): void {
  lastReportTime = Date.now();
}

async function parseApiResponse(response: Response): Promise<ExerciseReportApiResponse> {
  try {
    return (await response.json()) as ExerciseReportApiResponse;
  } catch {
    return {
      success: false,
      error: 'Nie udało się odczytać odpowiedzi serwera',
    };
  }
}

/**
 * Legacy flow z Assignment Wizard (zostaje dla kompatybilności).
 */
export async function sendExerciseReport(data: ExerciseReportData): Promise<ExerciseReportResult> {
  if (!canSendReport()) {
    const remainingSeconds = Math.ceil((RATE_LIMIT_MS - (Date.now() - lastReportTime)) / 1000);
    return {
      success: false,
      error: `Poczekaj ${remainingSeconds} sekund przed wysłaniem kolejnego zgłoszenia`,
    };
  }

  try {
    const response = await fetch('/api/exercise-reports', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    const result = await parseApiResponse(response);

    if (response.ok && result.success) {
      updateLastReportTime();
      return { success: true };
    }

    return {
      success: false,
      error: result.message || result.error || `Błąd serwera: ${response.status}`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Nieznany błąd',
    };
  }
}

/**
 * Powiadomienie zespołu na Discordzie o zgłoszeniu ćwiczenia. Samo zgłoszenie zapisuje backend
 * (`reportExercise`, wpis w logu uwag); tu idzie tylko wiadomość, a zgłaszającego route bierze z sesji.
 */
export async function notifyExerciseReport(input: CreateExerciseReportInput): Promise<ExerciseReportApiResponse> {
  try {
    const response = await fetch('/api/exercise-reports', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'EXERCISE_REPORT',
        ...input,
      }),
    });

    return await parseApiResponse(response);
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Nieznany błąd',
    };
  }
}
