'use client';

import { useMutation } from '@apollo/client/react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Input } from '@/components/ui/input';
import { NumberStepControls, numberStepInputClass } from '@/components/shared/NumberStepControls';
import { Button } from '@/components/ui/button';
import { UPDATE_REWARD_TERMS_MUTATION } from '@/graphql/mutations/organizationRewards.mutations';
import { GET_REWARD_CATALOG_QUERY } from '@/graphql/queries/organizationRewards.queries';
import type { CabinetReward, RewardTemplate } from '@/graphql/types';

export function RewardTermsEditor({ reward, template }: { reward: CabinetReward; template: RewardTemplate }) {
  const { register, control, handleSubmit, setValue } = useForm({
    defaultValues: {
      cost: reward.cost,
      frequency: reward.frequency,
      frequencyDays: reward.frequencyDays ?? 7,
      monthlyCap: reward.monthlyCap?.toString() ?? '',
    },
  });
  const [update, { loading }] = useMutation(UPDATE_REWARD_TERMS_MUTATION, {
    refetchQueries: [GET_REWARD_CATALOG_QUERY],
    awaitRefetchQueries: true,
    onError: (error) => toast.error(error.message),
    onCompleted: () => toast.success('Zapisano zasady odbioru'),
  });
  const frequency = useWatch({ control, name: 'frequency' });
  const [cost, frequencyDays, monthlyCap] = useWatch({ control, name: ['cost', 'frequencyDays', 'monthlyCap'] });
  const asNumber = (value: unknown) => {
    const parsed = typeof value === 'number' ? value : value === '' || value == null ? Number.NaN : Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };
  return (
    <details className="mt-3 border-t border-separator pt-3">
      <summary className="cursor-pointer text-sm font-semibold" data-testid={`rewards-edit-${reward.id}`}>
        Cena i zasady odbioru
      </summary>
      <form
        className="mt-3 grid gap-3 text-sm"
        onSubmit={handleSubmit((values) => {
          const result = z
            .object({
              cost: z.number().int().min(template.minCost).max(template.maxCost),
              frequency: z.enum(['ONCE_PER_PATIENT', 'EVERY_N_DAYS']),
              frequencyDays: z.number().int().min(1).max(365).nullable(),
              monthlyCap: z.number().int().min(1).max(1000).nullable(),
            })
            .safeParse({
              ...values,
              frequencyDays: values.frequency === 'EVERY_N_DAYS' ? values.frequencyDays : null,
              monthlyCap: values.monthlyCap === '' ? null : Number(values.monthlyCap),
            });
          if (!result.success) {
            toast.error('Sprawdź cenę, odstęp i limit.');
            return;
          }
          void update({ variables: { input: { id: reward.id, ...result.data } } });
        })}
      >
        <label>
          Cena w punktach ({template.minCost}–{template.maxCost})
          <div className="relative mt-1">
            <Input
              type="number"
              required
              min={template.minCost}
              max={template.maxCost}
              className={numberStepInputClass(false)}
              data-testid={`rewards-cost-${reward.id}`}
              {...register('cost', { valueAsNumber: true })}
            />
            <NumberStepControls
              value={asNumber(cost)}
              min={template.minCost}
              max={template.maxCost}
              step={10}
              label="Cena w punktach"
              testIdPrefix={`rewards-cost-${reward.id}`}
              onStep={(next) => setValue('cost', next, { shouldDirty: true })}
            />
          </div>
        </label>
        <label>
          Częstość odbioru
          <select
            className="block w-full rounded-md border border-input bg-background p-2"
            data-testid={`rewards-frequency-${reward.id}`}
            {...register('frequency')}
          >
            <option value="ONCE_PER_PATIENT">Raz na pacjenta</option>
            <option value="EVERY_N_DAYS">Co określoną liczbę dni</option>
          </select>
        </label>
        {frequency === 'EVERY_N_DAYS' && (
          <label>
            Odstęp w dniach
            <div className="relative mt-1">
              <Input
                type="number"
                min={1}
                max={365}
                required
                className={numberStepInputClass(false)}
                data-testid={`rewards-interval-${reward.id}`}
                {...register('frequencyDays', { valueAsNumber: true })}
              />
              <NumberStepControls
                value={asNumber(frequencyDays)}
                min={1}
                max={365}
                label="Odstęp w dniach"
                testIdPrefix={`rewards-interval-${reward.id}`}
                onStep={(next) => setValue('frequencyDays', next, { shouldDirty: true })}
              />
            </div>
          </label>
        )}
        <label>
          Limit odbiorów w miesiącu
          <div className="relative mt-1">
            <Input
              type="number"
              min={1}
              max={1000}
              placeholder="Bez limitu"
              className={numberStepInputClass(false)}
              data-testid={`rewards-monthly-cap-${reward.id}`}
              {...register('monthlyCap')}
            />
            <NumberStepControls
              value={asNumber(monthlyCap)}
              min={1}
              max={1000}
              label="Limit odbiorów w miesiącu"
              testIdPrefix={`rewards-monthly-cap-${reward.id}`}
              onStep={(next) => setValue('monthlyCap', String(next), { shouldDirty: true })}
            />
          </div>
        </label>
        <Button type="submit" size="sm" disabled={loading} data-testid={`rewards-save-terms-${reward.id}`}>
          Zapisz zasady
        </Button>
      </form>
    </details>
  );
}
