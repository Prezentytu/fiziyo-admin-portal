'use client';

import { useState } from 'react';
import { Check, MessageCircleQuestion, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { ChoiceChip } from '@/components/ui/choice-chip';
import { Input } from '@/components/ui/input';
import { useComposerDraft, useComposerDraftMerge } from '../ComposerDraftContext';
import {
  composeClarifyAnswers,
  EXTRA_CLARIFY_TOPIC,
  mergeClarifyIntoDraft,
  type ClarifyQuestion,
} from '../utils/clarifyQuestions';

type Chosen = Readonly<Record<string, readonly string[]>>;
type CustomByTopic = Readonly<Record<string, string>>;

/**
 * Questions that let the assistant pick better, each with its ready answers plus per-question
 * „+ dopisz” inline input (SPEC-076). All selections and inline notes stack cleanly in the
 * composer without erasing manual user text.
 */
export function ClarifyChips({
  hint,
  questions,
  testId,
  onSubmit,
  submitLabel = 'Dobierz ponownie z wybranymi',
}: {
  readonly hint: string;
  readonly questions: readonly ClarifyQuestion[];
  readonly testId: string;
  readonly onSubmit?: (composed: string) => void;
  readonly submitLabel?: string;
}) {
  const draftInComposer = useComposerDraft();
  const mergeDraftInComposer = useComposerDraftMerge();
  const [chosen, setChosen] = useState<Chosen>({});
  const [customByTopic, setCustomByTopic] = useState<CustomByTopic>({});
  const [openCustomTopics, setOpenCustomTopics] = useState<ReadonlySet<string>>(() => new Set());
  const [extraNote, setExtraNote] = useState('');
  const [extraOpen, setExtraOpen] = useState(false);

  if (questions.length === 0) return null;

  const managedTopics = questions.map((question) => question.topic);

  const syncComposer = (
    nextChosen: Chosen,
    nextCustom: CustomByTopic,
    nextExtra: string,
    forceEmptyExtraLine = false
  ) => {
    const composed = composeClarifyAnswers(questions, nextChosen, nextCustom, nextExtra);
    const block =
      forceEmptyExtraLine && !nextExtra.trim()
        ? composed
          ? `${composed}\n${EXTRA_CLARIFY_TOPIC}: `
          : `${EXTRA_CLARIFY_TOPIC}: `
        : composed;

    if (mergeDraftInComposer) {
      mergeDraftInComposer((current) => mergeClarifyIntoDraft(current, block, managedTopics));
    } else {
      draftInComposer(block);
    }
  };

  const toggle = (question: ClarifyQuestion, option: string) => {
    const current = chosen[question.topic] ?? [];
    const answers = current.includes(option)
      ? current.filter((answer) => answer !== option)
      : question.multi
        ? [...current, option]
        : [option];
    const nextChosen = { ...chosen, [question.topic]: answers };
    setChosen(nextChosen);
    syncComposer(nextChosen, customByTopic, extraNote);
  };

  const openCustomInput = (topic: string) => {
    setOpenCustomTopics((prev) => {
      if (prev.has(topic)) return prev;
      const next = new Set(prev);
      next.add(topic);
      return next;
    });
  };

  const changeCustom = (topic: string, value: string) => {
    const nextCustom = { ...customByTopic, [topic]: value };
    setCustomByTopic(nextCustom);
    syncComposer(chosen, nextCustom, extraNote);
  };

  const openExtra = () => {
    setExtraOpen(true);
    syncComposer(chosen, customByTopic, extraNote, true);
  };

  const changeExtra = (value: string) => {
    setExtraNote(value);
    syncComposer(chosen, customByTopic, value);
  };

  const composedSelection = composeClarifyAnswers(questions, chosen, customByTopic, extraNote);

  const handleRegenerate = () => {
    if (!onSubmit || !composedSelection.trim()) return;
    if (mergeDraftInComposer) {
      mergeDraftInComposer((current) => mergeClarifyIntoDraft(current, '', managedTopics));
    } else {
      draftInComposer('');
    }
    onSubmit(composedSelection);
  };

  return (
    <section
      aria-labelledby={`${testId}-title`}
      className="flex flex-col gap-3 rounded-[14px] bg-grouped-tertiary px-3.5 py-3"
      data-testid={testId}
    >
      <div className="flex items-start gap-2">
        <MessageCircleQuestion className="mt-0.5 h-4 w-4 shrink-0 text-tint" aria-hidden="true" />
        <div className="min-w-0">
          <h4 id={`${testId}-title`} className="text-[14px] font-semibold leading-5 text-foreground">
            Doprecyzuj
          </h4>
          <p className="text-[13px] leading-[18px] text-label-secondary">{hint}</p>
        </div>
      </div>
      {questions.map((question, index) => {
        const customValue = customByTopic[question.topic] ?? '';
        const isCustomOpen = openCustomTopics.has(question.topic) || customValue.length > 0;
        return (
          <div
            key={question.topic}
            role="group"
            aria-labelledby={`${testId}-${index}-label`}
            className="flex flex-col gap-1.5"
            data-testid={`${testId}-${index}`}
          >
            <span id={`${testId}-${index}-label`} className="text-[13px] font-medium text-label-secondary">
              {question.label}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {question.options.map((option, optionIndex) => {
                const isChosen = chosen[question.topic]?.includes(option) ?? false;
                return (
                  <ChoiceChip
                    key={option}
                    variant={isChosen ? 'primary' : 'default'}
                    className="h-8 px-3 text-[13px]"
                    aria-pressed={isChosen}
                    onClick={() => toggle(question, option)}
                    data-testid={`${testId}-${index}-option-${optionIndex}-btn`}
                  >
                    {isChosen && <Check aria-hidden="true" className="!text-tint" />}
                    {option}
                  </ChoiceChip>
                );
              })}
              <ChoiceChip
                variant={customValue.trim() ? 'primary' : 'default'}
                className="h-8 px-2.5 text-[13px] text-label-secondary"
                aria-expanded={isCustomOpen}
                onClick={() => openCustomInput(question.topic)}
                data-testid={`${testId}-${index}-custom-btn`}
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                dopisz
              </ChoiceChip>
            </div>
            {isCustomOpen && (
              <Input
                value={customValue}
                onChange={(event) => changeCustom(question.topic, event.target.value)}
                placeholder={question.customPlaceholder ?? 'Dopisz własną odpowiedź…'}
                aria-label={`${question.label}: własna odpowiedź`}
                className="h-8 max-w-md text-[13px]"
                data-testid={`${testId}-${index}-custom-input`}
              />
            )}
          </div>
        );
      })}
      <div className="flex flex-col gap-1.5">
        <div>
          <ChoiceChip
            variant={extraNote.trim() ? 'primary' : 'default'}
            className="h-8 px-3 text-[13px] text-label-secondary"
            aria-expanded={extraOpen}
            onClick={openExtra}
            data-testid={`${testId}-other-btn`}
          >
            <Plus aria-hidden="true" className="h-3.5 w-3.5" />
            Dodatkowa uwaga
          </ChoiceChip>
        </div>
        {extraOpen && (
          <Input
            value={extraNote}
            onChange={(event) => changeExtra(event.target.value)}
            placeholder="Wpisz dodatkową uwagę lub przeciwwskazanie…"
            aria-label="Dodatkowa uwaga"
            className="h-8 max-w-md text-[13px]"
            data-testid={`${testId}-other-input`}
          />
        )}
      </div>
      {onSubmit && composedSelection.trim().length > 0 && (
        <div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleRegenerate}
            data-testid={`${testId}-regenerate-btn`}
          >
            {submitLabel}
          </Button>
        </div>
      )}
    </section>
  );
}
