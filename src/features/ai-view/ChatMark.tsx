import { cn } from '@/lib/utils';
import { CHAT_MARK_DATA_URI } from './chatMarkDataUri';

/** Znak asystenta: logo FiziYo jako synchroniczny inline data URI, wspólne dla powitania i wskaźnika pracy (SPEC-076). */
export function ChatMark({ className }: { readonly className: string }) {
  return (
    <span className={cn('relative flex shrink-0 items-center justify-center overflow-hidden', className)} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI renders at 0ms without lazy /_next/image flash */}
      <img
        src={CHAT_MARK_DATA_URI}
        alt=""
        decoding="sync"
        draggable={false}
        className="h-full w-full object-contain"
      />
    </span>
  );
}
