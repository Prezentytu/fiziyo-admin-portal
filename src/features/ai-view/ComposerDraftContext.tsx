'use client';

import { createContext, useContext } from 'react';

export type ComposerDraftSetter = (text: string) => void;
export type ComposerDraftMerger = (updater: (current: string) => string) => void;

/** Puts text in the message field and focuses it; cards use it to start the therapist's answer. */
export const ComposerDraftContext = createContext<ComposerDraftSetter>(() => undefined);

/** Losslessly merges structured chip updates with user-typed text in the composer (SPEC-076, pkt 9). */
export const ComposerDraftMergeContext = createContext<ComposerDraftMerger | undefined>(undefined);

export function useComposerDraft(): ComposerDraftSetter {
  return useContext(ComposerDraftContext);
}

export function useComposerDraftMerge(): ComposerDraftMerger | undefined {
  return useContext(ComposerDraftMergeContext);
}
