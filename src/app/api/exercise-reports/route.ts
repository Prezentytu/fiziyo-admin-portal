import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { resolveExerciseReportRoutingTarget } from '@/features/exercises/utils/exerciseReportRouting';
import { DISCORD_NO_MENTIONS, discordText } from '@/lib/server/discordText';
import { requireSessionAuthor } from '@/lib/server/requestIdentity';
import type { ExerciseReportAuthor, ExerciseReportNotification } from '@/types/exercise-report.types';

const ADMIN_BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://portal.fiziyo.pl';
const discordWebhookUrl = () => process.env.DISCORD_EXERCISE_REPORTS_WEBHOOK_URL;

const id = z.string().trim().min(1).max(200);
const label = z.string().trim().min(1).max(300);
// A missing patient or exercise name must not reject the whole set report.
const displayName = z.string().trim().max(300);

// Optional fields come from GraphQL data, so they may be `null`.
const optional = <T extends z.ZodType>(schema: T) => schema.nullish().transform((value) => value ?? undefined);

const exerciseReportSchema = z.object({
  type: z.literal('EXERCISE_REPORT'),
  exerciseId: id,
  exerciseName: label,
  exerciseScope: optional(z.string().max(50)),
  exerciseStatus: optional(z.string().max(50)),
  organizationId: optional(id),
  reasonCategory: z.enum([
    'WRONG_DESCRIPTION',
    'WRONG_MEDIA',
    'CLINICAL_RISK',
    'DUPLICATE',
    'OUTDATED_CONTENT',
    'NEEDS_IMPROVEMENT',
    'OTHER',
  ]),
  description: z.string().trim().min(1).max(4000),
  attachments: optional(
    z.array(z.object({ name: z.string().max(255), size: z.number().nonnegative(), type: z.string().max(100) })).max(10)
  ),
});

const legacySetReportSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  exerciseSet: z.object({
    id,
    name: label,
    exercises: z.array(z.object({ id, name: displayName, exerciseId: optional(id) })).max(100),
  }),
  patients: z.array(z.object({ id, name: displayName })).max(100),
  organizationId: z.string().trim().max(200),
});

const badRequest = (error: string) => NextResponse.json({ success: false, error, message: error }, { status: 400 });

type LegacyExerciseReportRequest = z.infer<typeof legacySetReportSchema>;
type ExerciseReportRequest = z.infer<typeof exerciseReportSchema>;

/**
 * Zgłoszenie ćwiczenia zapisuje backend (`reportExercise`, wpis w logu uwag, A1). Ten route tylko powiadamia
 * zespół na Discordzie, ze zgłaszającym z sesji Clerka; zgłoszenie zestawu (legacy) idzie wyłącznie na Discord.
 * Listę i zamykanie zgłoszeń daje GraphQL (`verificationQueuePage(filter: "reported")`, poprawki wewnętrzne).
 */
export async function POST(request: NextRequest) {
  const session = await requireSessionAuthor();
  if (!session.ok) return session.response;

  try {
    const body: unknown = await request.json();

    if (isExerciseReportRequest(body)) {
      const parsed = exerciseReportSchema.safeParse(body);
      if (!parsed.success) return badRequest('Nieprawidłowe zgłoszenie ćwiczenia');
      return handleExerciseReport(parsed.data, session.author);
    }

    const parsed = legacySetReportSchema.safeParse(body);
    if (!parsed.success) return badRequest('Nieprawidłowe zgłoszenie zestawu');
    return handleLegacySetReport(parsed.data, session.author);
  } catch (error) {
    console.error('[API/exercise-reports] Error:', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json(
      { success: false, message: 'Wystąpił błąd podczas wysyłania zgłoszenia' },
      { status: 500 }
    );
  }
}

async function handleExerciseReport(body: ExerciseReportRequest, author: ExerciseReportAuthor) {
  const report: ExerciseReportNotification = {
    exerciseId: body.exerciseId,
    exerciseName: body.exerciseName,
    exerciseScope: body.exerciseScope,
    exerciseStatus: body.exerciseStatus,
    organizationId: body.organizationId,
    reasonCategory: body.reasonCategory,
    description: body.description,
    attachments: body.attachments ?? [],
    routingTarget: resolveExerciseReportRoutingTarget({
      status: body.exerciseStatus,
      scope: body.exerciseScope,
    }),
    reportedBy: author,
    createdAt: new Date().toISOString(),
  };

  await sendDiscordReportNotification(report);

  return NextResponse.json({ success: true, message: 'Powiadomienie wysłane' });
}

async function handleLegacySetReport(body: LegacyExerciseReportRequest, reporter: ExerciseReportAuthor) {
  const webhookUrl = discordWebhookUrl();
  if (!webhookUrl) {
    console.error('[API/exercise-reports] No Discord webhook URL configured');
    return NextResponse.json({ success: false, message: 'Webhook nie jest skonfigurowany' }, { status: 503 });
  }

  const embed = buildDiscordEmbedForSetReport(body, reporter);
  const discordPayload = {
    username: 'FiziYo Exercise Reports',
    avatar_url: 'https://i.imgur.com/AfFp7pu.png',
    allowed_mentions: DISCORD_NO_MENTIONS,
    embeds: [embed],
  };

  const discordResponse = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(discordPayload),
  });

  if (discordResponse.ok) {
    return NextResponse.json({
      success: true,
      message: 'Zgłoszenie wysłane pomyślnie',
    });
  }

  console.error('[API/exercise-reports] Discord error:', discordResponse.status);
  return NextResponse.json({ success: false, message: `Błąd Discord: ${discordResponse.status}` }, { status: 500 });
}

function isExerciseReportRequest(body: unknown): body is ExerciseReportRequest {
  if (!body || typeof body !== 'object') {
    return false;
  }

  return (body as { type?: string }).type === 'EXERCISE_REPORT';
}

function buildDiscordEmbedForSetReport(report: LegacyExerciseReportRequest, reporter: ExerciseReportAuthor) {
  const setUrl = `${ADMIN_BASE_URL}/exercise-sets/${encodeURIComponent(report.exerciseSet.id)}`;

  const exercisesList = report.exerciseSet.exercises
    .map((exercise, index) => {
      const exerciseId = exercise.exerciseId || exercise.id;
      const exerciseUrl = `${ADMIN_BASE_URL}/exercises/${encodeURIComponent(exerciseId)}`;
      return `${index + 1}. **${discordText(exercise.name, 200)}**\n   └ ID: ${discordText(exerciseId, 100)} • [Edytuj](${exerciseUrl})`;
    })
    .join('\n');

  const patientsList = report.patients
    .map((patient) => `• ${discordText(patient.name, 100)} (${discordText(patient.id, 100)})`)
    .join('\n');

  return {
    title: '🚨 Raport błędu w ćwiczeniach',
    description:
      'Terapeuta zgłosił problem z zestawem ćwiczeń.\n\n**Instrukcja obsługi:** Sprawdź ćwiczenia z listy poniżej i oznacz reakcją ✅',
    color: 0xff6b35,
    fields: [
      {
        name: '📝 Treść zgłoszenia',
        value: discordText(report.message),
        inline: false,
      },
      {
        name: '📋 Zestaw ćwiczeń',
        value: `**${discordText(report.exerciseSet.name, 300)}**\nID: ${discordText(report.exerciseSet.id, 100)}\n[🔗 Otwórz w adminie](${setUrl})`,
        inline: false,
      },
      {
        name: `🏋️ Ćwiczenia w zestawie (${report.exerciseSet.exercises.length})`,
        value: (exercisesList || 'Brak ćwiczeń').slice(0, 1024),
        inline: false,
      },
      {
        name: `👤 Pacjenci (${report.patients.length})`,
        value: (patientsList || 'Brak pacjentów').slice(0, 1024),
        inline: true,
      },
      {
        name: '👨‍⚕️ Zgłaszający',
        value: `${discordText(reporter.name || 'Terapeuta', 200)}\n${discordText(reporter.email, 200)}\nUser ID: ${discordText(reporter.userId, 100)}`,
        inline: true,
      },
      {
        name: '🏢 Organizacja',
        value: discordText(report.organizationId || 'brak', 200),
        inline: true,
      },
    ],
    footer: {
      text: 'FiziYo Exercise Reports • Kliknij linki aby edytować',
    },
    timestamp: new Date().toISOString(),
  };
}

async function sendDiscordReportNotification(report: ExerciseReportNotification): Promise<void> {
  const webhookUrl = discordWebhookUrl();
  if (!webhookUrl) {
    return;
  }

  const exerciseUrl = `${ADMIN_BASE_URL}/exercises/${encodeURIComponent(report.exerciseId)}`;
  const payload = {
    username: 'FiziYo Exercise Reports',
    avatar_url: 'https://i.imgur.com/AfFp7pu.png',
    allowed_mentions: DISCORD_NO_MENTIONS,
    embeds: [
      {
        title: '🛠️ Zgłoszenie ćwiczenia do poprawki',
        color: 0xf59e0b,
        fields: [
          {
            name: 'Ćwiczenie',
            value: `**${discordText(report.exerciseName, 300)}**\nID: ${discordText(report.exerciseId, 100)}\n[🔗 Otwórz ćwiczenie](${exerciseUrl})`,
            inline: false,
          },
          {
            name: 'Powód',
            value: report.reasonCategory,
            inline: true,
          },
          {
            name: 'Routing',
            value: report.routingTarget,
            inline: true,
          },
          {
            name: 'Zgłaszający',
            value: `${discordText(report.reportedBy.name || 'Terapeuta', 200)}\n${discordText(report.reportedBy.email, 200)}`,
            inline: true,
          },
          {
            name: 'Opis',
            value: discordText(report.description),
            inline: false,
          },
        ],
        timestamp: report.createdAt,
      },
    ],
  };

  await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
