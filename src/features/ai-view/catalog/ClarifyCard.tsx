'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { ChoiceChip } from '@/components/ui/choice-chip';
import { Input } from '@/components/ui/input';
import { useChatActions, useChatBusy } from '../ChatSessionContext';
import { clarifyChoicePatientId, patientConfirmation, resolveClarifyChoice } from '../utils/clarifyChoice';
import { describeSpec } from '../utils/replyText';
import type { CardProps } from './cardProps';
import { QuickReplies } from './QuickReplies';

/**
 * The question itself is the message text; the card is its ready answers. An answer tied to a set
 * opens its draft right here and an answer that is a patient picks that patient by id (no model, no
 * credit); any other answer is sent as the next message. „Tak, to {Imię}” of „Czy chodzi o…?” is such a
 * patient answer; its „Inny pacjent” is read by the thread itself, also without the model.
 */
export function ClarifyCard({ spec, testId, messageId, chosen }: CardProps<'Clarify'>) {
  const { sendMessage, markChosen, appendExchange, choosePatient, patients } = useChatActions();
  const isBusy = useChatBusy();
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherText, setOtherText] = useState('');

  const allowCustomOther =
    !patientConfirmation(spec) &&
    chosen === undefined &&
    spec.options.length > 0 &&
    !spec.options.some((option) => /^inne\b/i.test(option.trim()));

  const handleOtherSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = otherText.trim();
    if (!trimmed || isBusy) return;
    markChosen(messageId, trimmed);
    sendMessage(trimmed);
  };

  return (
    <div className="flex flex-col gap-2" data-testid={testId}>
      <QuickReplies
        options={spec.options}
        chosen={chosen}
        disabled={isBusy}
        testId={testId}
        onPick={(option, index) => {
          markChosen(messageId, option);
          const patientId = clarifyChoicePatientId(spec, option, index);
          if (patientId) {
            choosePatient(patientId, option);
            return;
          }
          const draft = resolveClarifyChoice(spec, option, index);
          if (!draft) {
            sendMessage(option);
            return;
          }
          appendExchange(option, {
            text: describeSpec(draft, {
              patientName: (patientId) => patients.find((patient) => patient.id === patientId)?.name,
              setName: () => option,
            }),
            spec: draft,
          });
        }}
      />
      {allowCustomOther && (
        <div className="flex flex-col gap-2">
          <div>
            <ChoiceChip
              variant={otherOpen ? 'primary' : 'default'}
              disabled={isBusy}
              aria-expanded={otherOpen}
              onClick={() => setOtherOpen((open) => !open)}
              data-testid={`${testId}-other-btn`}
            >
              Inne…
            </ChoiceChip>
          </div>
          {otherOpen && (
            <form onSubmit={handleOtherSubmit} className="flex max-w-md items-center gap-2">
              <Input
                value={otherText}
                onChange={(event) => setOtherText(event.target.value)}
                placeholder="Wpisz własną odpowiedź…"
                aria-label="Inna odpowiedź"
                disabled={isBusy}
                data-testid={`${testId}-other-input`}
              />
              <Button
                type="submit"
                size="sm"
                disabled={isBusy || !otherText.trim()}
                data-testid={`${testId}-other-submit-btn`}
              >
                Wyślij
              </Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
