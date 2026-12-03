import type { ChatCardSpec } from '../utils/chatCards';

type CardSpec<C extends ChatCardSpec['component']> = Extract<ChatCardSpec, { component: C }>;

export interface CardProps<C extends ChatCardSpec['component']> {
  readonly spec: CardSpec<C>;
  readonly testId: string;
  /** Message the card belongs to; a flow step marks it chosen so its actions are spent. */
  readonly messageId: string;
  readonly chosen?: string;
  /** What the therapist wrote before this card (`requestBefore`); cards that ask follow-up questions read it. */
  readonly request?: string;
  /** True only for a card arriving live in this session, not when loading conversation history. */
  readonly isNew?: boolean;
}
