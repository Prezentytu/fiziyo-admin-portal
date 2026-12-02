import { z } from 'zod';

export const REPORT_REASON_CATEGORIES = [
  'WRONG_DESCRIPTION',
  'WRONG_MEDIA',
  'CLINICAL_RISK',
  'DUPLICATE',
  'OUTDATED_CONTENT',
  'NEEDS_IMPROVEMENT',
  'OTHER',
] as const;

export type ReportReasonCategory = (typeof REPORT_REASON_CATEGORIES)[number];

export const REPORT_REASON_LABELS: Record<ReportReasonCategory, string> = {
  WRONG_DESCRIPTION: 'Błędny opis',
  WRONG_MEDIA: 'Błędne lub słabe media',
  CLINICAL_RISK: 'Ryzyko kliniczne',
  DUPLICATE: 'Duplikat ćwiczenia',
  OUTDATED_CONTENT: 'Treść nieaktualna',
  NEEDS_IMPROVEMENT: 'Ćwiczenie do usprawnienia',
  OTHER: 'Inny problem',
};

/** Polska nazwa powodu zgłoszenia; nieznany kod z backendu zamienia na „Zgłoszenie”, nigdy nie pokazuje surowego kodu. */
export function reportReasonLabel(reasonCategory: string | null | undefined): string {
  return REPORT_REASON_LABELS[reasonCategory as ReportReasonCategory] ?? 'Zgłoszenie';
}

export const reportExerciseSchema = z.object({
  reasonCategory: z.enum(REPORT_REASON_CATEGORIES),
  description: z.string().trim().min(1, 'Napisz, co poprawić').max(2000, 'Opis jest za długi'),
});

export type ReportExerciseFormValues = z.infer<typeof reportExerciseSchema>;
