'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Building2,
  ChevronsUpDown,
  Dumbbell,
  FileText,
  FolderKanban,
  LayoutGrid,
  LogOut,
  MoreHorizontal,
  Plus,
  PanelLeftClose,
  Settings,
  SquarePen,
  Trash2,
  Users,
} from 'lucide-react';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Logo } from '@/components/shared/Logo';
import { AiCreditsDetailsPopover } from '@/features/ai-credits/AiCreditsDetailsPopover';
import { AiCreditsNotice } from '@/features/ai-credits/AiCreditsNotice';
import { NavCountBadge } from '@/components/layout/NavCountBadge';
import { OrganizationSwitchMenuItems } from '@/components/layout/OrganizationSwitchMenuItems';
import { useOpenCreateOrganization } from '@/components/organization/CreateOrganizationDialogProvider';
import { appointmentsItem, verificationItem } from '@/components/layout/navigationConfig';
import { useCurrentUserDisplay } from '@/components/layout/useCurrentUserDisplay';
import { useOrganization } from '@/contexts/OrganizationContext';
import { useOrganizationVerificationRealtime } from '@/hooks/useOrganizationVerificationRealtime';
import { useVerificationQueuesRealtime } from '@/hooks/useVerificationQueuesRealtime';
import { useAppSignOut } from '@/lib/auth/useAppSignOut';
import { useVerificationPendingCounts, useVerificationScopes } from '@/features/verification/useVerificationScopes';
import { cn } from '@/lib/utils';
import { useAppointmentAccess, useAppointmentRequestsOpenCount } from '@/features/appointments/useAppointments';
import { useChatSession } from './ChatSessionContext';
import { useChatShortcuts } from './useChatShortcuts';
import { useChatMode } from './useChatMode';
import { chatNavRows, type ChatNavRow } from './utils/chatNavRows';
import { groupConversationsByDay, type StoredConversation } from './utils/conversationStore';
import { WhatsNewDot } from '@/features/whats-new/WhatsNewDot';

interface ChatSidebarProps {
  readonly isCollapsed: boolean;
  readonly onToggleCollapse?: () => void;
  readonly isMobileOpen: boolean;
  readonly onMobileClose: () => void;
  readonly showTourSidebar?: boolean;
  readonly tourAccountMenu?: { canManageOrganization: boolean };
}

type NavRow = ChatNavRow;

const NAV_ROWS: readonly NavRow[] = [
  { label: 'Pacjenci', href: '/patients', icon: Users, testId: 'nav-chat-patients-link' },
  { label: 'Zestawy', href: '/exercise-sets', icon: FolderKanban, testId: 'nav-chat-sets-link' },
  { label: 'Ćwiczenia', href: '/exercises', icon: Dumbbell, testId: 'nav-chat-exercises-link' },
];

/** Rows of different length read as titles, not as a progress bar. */
const RECENT_SKELETON_WIDTHS = ['72%', '54%', '80%', '46%', '64%'] as const;

const MENU_ICON_CLASS = 'size-[18px] shrink-0 text-label-secondary';
const SETTINGS_LABEL = 'Ustawienia';
const ORGANIZATION_LABEL = 'Organizacja';

const ROW_CLASS =
  'flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left text-[14px] font-medium text-foreground transition-colors hover:bg-fill-quaternary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40 [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-label-secondary';

function SidebarBody({
  onNavigate,
  onCollapse,
  tourAccountMenu,
}: {
  readonly onNavigate: () => void;
  readonly onCollapse?: () => void;
  readonly tourAccountMenu?: { canManageOrganization: boolean };
}) {
  const pathname = usePathname();
  const router = useRouter();
  const account = useCurrentUserDisplay();
  const { currentOrganization } = useOrganization();
  const signOut = useAppSignOut();
  const { update } = useChatMode();
  const openCreateOrganization = useOpenCreateOrganization();
  const {
    isReady,
    inactiveCount,
    credits,
    conversations,
    conversationsReady,
    activeConversationId,
    startConversation,
    openConversation,
    deleteConversation,
    restoreDeletedConversation,
  } = useChatSession();
  const groups = useMemo(() => groupConversationsByDay(conversations), [conversations]);
  const verificationScopes = useVerificationScopes();
  const { total: pendingCount } = useVerificationPendingCounts();
  // SPEC-077: „Wizyty” jak w menu klasycznym; bez ustawień wizyt (flaga wyłączona) pozycji nie ma.
  const appointmentsEnabled = Boolean(useAppointmentAccess().settings);
  const appointmentsCount = useAppointmentRequestsOpenCount(appointmentsEnabled);
  const navRows = useMemo(
    () =>
      chatNavRows(NAV_ROWS, {
        appointments: appointmentsEnabled ? appointmentsItem(appointmentsCount) : null,
        verification: verificationScopes.length > 0 ? verificationItem(verificationScopes, pendingCount) : null,
      }),
    [appointmentsEnabled, appointmentsCount, verificationScopes, pendingCount]
  );
  const shortcuts = useChatShortcuts();
  const creditsPercent =
    credits && credits.limit > 0 ? Math.min(100, Math.round((credits.remaining / credits.limit) * 100)) : 0;

  const remove = (conversation: StoredConversation) => {
    deleteConversation(conversation.id);
    toast('Rozmowa usunięta', {
      action: { label: 'Cofnij', onClick: () => restoreDeletedConversation(conversation) },
    });
  };

  const run = (action: () => void) => () => {
    action();
    onNavigate();
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-1 px-3 pb-3 pt-3">
      <div className="flex h-10 items-center justify-between gap-2 px-1">
        <Logo size="sm" asLink />
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Zwiń menu"
            data-testid="nav-chat-sidebar-collapse-btn"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-label-secondary transition-colors hover:bg-fill-quaternary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[18px]"
          >
            <PanelLeftClose aria-hidden="true" />
          </button>
        )}
      </div>

      <nav aria-label="Czat" className="mt-2 flex flex-col gap-0.5">
        <button type="button" className={ROW_CLASS} onClick={run(startConversation)} data-testid="nav-chat-new-btn">
          <SquarePen aria-hidden="true" />
          <span className="flex-1">Nowa rozmowa</span>
          <kbd className="text-[12px] font-normal text-label-tertiary">⌘K</kbd>
        </button>
        {navRows.map((row) => {
          const isActive = (row.matchHrefs ?? [row.href]).some((href) => pathname.startsWith(href));
          return (
            <Link
              key={row.href}
              href={row.href}
              onClick={onNavigate}
              data-testid={row.testId}
              data-chat-tour-target={NAV_ROWS.includes(row) ? 'workspace' : undefined}
              aria-current={isActive ? 'page' : undefined}
              className={cn(ROW_CLASS, isActive && 'bg-fill-tertiary')}
            >
              <row.icon aria-hidden="true" />
              <span className="flex-1">{row.label}</span>
              {row.href === '/patients' && inactiveCount > 0 && (
                <span
                  className="rounded-full bg-status-warning-muted px-2 text-[12px] font-semibold text-status-warning"
                  title="Przerwa w ćwiczeniach, ból albo trudność"
                  data-testid="nav-chat-inactive-count"
                >
                  {inactiveCount}
                </span>
              )}
              <NavCountBadge count={row.badge ?? 0} />
            </Link>
          );
        })}
        {shortcuts.scanVisitEnabled && (
          <button
            type="button"
            className={ROW_CLASS}
            onClick={run(shortcuts.scanVisit)}
            disabled={!isReady}
            data-testid="nav-chat-scan-btn"
          >
            <FileText aria-hidden="true" />
            <span className="flex-1">Skanuj wizytę</span>
          </button>
        )}
      </nav>

      <section aria-label="Ostatnie rozmowy" className="mt-4 flex min-h-0 flex-1 flex-col">
        {!conversationsReady ? (
          <>
            <h2 className="px-2.5 pb-1.5 text-[12px] font-semibold text-label-tertiary">Ostatnie</h2>
            <div role="status" data-testid="nav-chat-recent-loading">
              <span className="sr-only">Wczytuję rozmowy</span>
              {RECENT_SKELETON_WIDTHS.map((width) => (
                <div key={width} className="flex h-9 items-center px-2.5" aria-hidden="true">
                  <Skeleton className="h-3.5 rounded-full" style={{ width }} />
                </div>
              ))}
            </div>
          </>
        ) : conversations.length === 0 ? (
          <>
            <h2 className="px-2.5 pb-1.5 text-[12px] font-semibold text-label-tertiary">Ostatnie</h2>
            <p className="px-2.5 text-[13px] text-label-tertiary">Tu pojawią się Twoje rozmowy.</p>
          </>
        ) : (
          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1" data-testid="nav-chat-recent-list">
            {groups.map((group) => (
              <div key={group.label} className="pb-3">
                <h2 className="sticky top-0 z-[1] bg-grouped px-2.5 pb-1.5 pt-1 text-[12px] font-semibold text-label-tertiary">
                  {group.label}
                </h2>
                <ul>
                  {group.conversations.map((conversation) => {
                    const isActive = conversation.id === activeConversationId && pathname === '/';
                    return (
                      <li key={conversation.id} className="group relative">
                        <button
                          type="button"
                          onClick={run(() => openConversation(conversation.id))}
                          aria-current={isActive ? 'true' : undefined}
                          data-testid={`nav-chat-recent-item-${conversation.id}`}
                          className={cn(
                            'flex h-9 w-full items-center rounded-[10px] pl-2.5 pr-9 text-left text-[14px] text-foreground transition-colors hover:bg-fill-quaternary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isActive && 'bg-fill-tertiary font-medium'
                          )}
                        >
                          <span className="truncate">{conversation.title}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(conversation)}
                          aria-label={`Usuń rozmowę: ${conversation.title}`}
                          data-testid={`nav-chat-recent-delete-btn-${conversation.id}`}
                          className="absolute right-1 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[8px] text-label-tertiary opacity-0 transition-opacity hover:bg-fill-tertiary hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100 [&_svg]:size-4"
                        >
                          <Trash2 aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {credits && (
        <div
          className="mx-1 mb-1 flex flex-col gap-1.5 rounded-[12px] bg-fill-quaternary px-3 py-2.5"
          data-testid="nav-chat-credits"
        >
          <AiCreditsDetailsPopover className="-mx-1 flex cursor-pointer flex-col gap-1.5 rounded-[8px] px-1 py-0.5 text-left hover:bg-fill-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="flex items-center justify-between text-[12px]">
              <span className="text-label-secondary">Kredyty AI</span>
              <b className="font-semibold tabular-nums text-foreground">
                {credits.remaining} / {credits.limit}
              </b>
            </span>
            <span className="block h-1 overflow-hidden rounded-full bg-fill-tertiary" aria-hidden="true">
              <span className="block h-full rounded-full bg-tint-fill" style={{ width: `${creditsPercent}%` }} />
            </span>
          </AiCreditsDetailsPopover>
          <AiCreditsNotice usage={{ totalLimit: credits.limit, totalRemaining: credits.remaining }} />
        </div>
      )}

      {currentOrganization && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex w-full shrink-0 items-center gap-2.5 rounded-control bg-fill-quaternary px-2.5 py-2 text-left transition-colors hover:bg-fill-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-testid="nav-chat-active-org"
            >
              <span className="flex size-7 shrink-0 items-center justify-center">
                <Building2 className={MENU_ICON_CLASS} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-label-secondary">Aktywna organizacja</span>
                <span
                  className="block truncate text-sm font-medium text-foreground"
                  title={currentOrganization.organizationName}
                >
                  {currentOrganization.organizationName}
                </span>
              </span>
              <ChevronsUpDown className={MENU_ICON_CLASS} aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-64">
            <OrganizationSwitchMenuItems testIdPrefix="nav-chat-active-org-switch" onSwitch={onNavigate} />
            <DropdownMenuItem asChild className="gap-2.5" data-testid="nav-chat-active-org-settings-link">
              <Link href="/organization" onClick={onNavigate}>
                <Building2 className={MENU_ICON_CLASS} aria-hidden="true" />
                {ORGANIZATION_LABEL}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              className="gap-2.5"
              onSelect={openCreateOrganization}
              data-testid="nav-chat-active-org-create-btn"
            >
              <Plus className={MENU_ICON_CLASS} aria-hidden="true" />
              Utwórz organizację
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      <DropdownMenu>
        <div data-chat-tour-target="organization">
          {tourAccountMenu && (
            <div
              aria-hidden="true"
              className="mb-1 rounded-control border border-hairline bg-popover p-1 shadow-floating"
            >
              <div className={cn(ROW_CLASS, !tourAccountMenu.canManageOrganization && 'bg-tint-muted')}>
                <Settings aria-hidden="true" />
                {SETTINGS_LABEL}
              </div>
              {tourAccountMenu.canManageOrganization && (
                <div className={cn(ROW_CLASS, 'bg-tint-muted')}>
                  <Building2 aria-hidden="true" />
                  {ORGANIZATION_LABEL}
                </div>
              )}
            </div>
          )}
          <DropdownMenuTrigger asChild>
            <button type="button" className={cn(ROW_CLASS, 'h-11')} data-testid="nav-chat-user-menu-btn">
              <span className="relative shrink-0">
                <Avatar className="h-7 w-7">
                  <AvatarImage src={account.avatarUrl} alt="" />
                  <AvatarFallback className="bg-avatar text-[11px] font-semibold text-avatar-label">
                    {account.initials}
                  </AvatarFallback>
                </Avatar>
                <WhatsNewDot
                  testId="nav-chat-user-menu-whats-new-dot"
                  className="absolute -top-0.5 -right-0.5 ring-2 ring-grouped"
                />
              </span>
              <span className="min-w-0 flex-1 truncate" title={account.displayName}>
                {account.compactDisplayName}
              </span>
              <MoreHorizontal aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
        </div>
        <DropdownMenuContent side="top" align="start" className="w-64">
          <OrganizationSwitchMenuItems testIdPrefix="nav-chat-org" onSwitch={onNavigate} />
          <DropdownMenuItem asChild className="gap-2.5" data-testid="nav-chat-settings-link">
            <Link href="/settings" onClick={onNavigate}>
              <Settings className={MENU_ICON_CLASS} aria-hidden="true" />
              {SETTINGS_LABEL}
              <WhatsNewDot testId="nav-chat-settings-whats-new-dot" className="ml-auto" />
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild className="gap-2.5" data-testid="nav-chat-organization-link">
            <Link href="/organization" onClick={onNavigate}>
              <Building2 className={MENU_ICON_CLASS} aria-hidden="true" />
              {ORGANIZATION_LABEL}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="gap-2.5"
            onSelect={openCreateOrganization}
            data-testid="nav-chat-create-organization-btn"
          >
            <Plus className={MENU_ICON_CLASS} aria-hidden="true" />
            Utwórz organizację
          </DropdownMenuItem>
          <DropdownMenuItem
            className="gap-2.5"
            onSelect={() => {
              update({ enabled: false });
              onNavigate();
              router.push('/');
            }}
            data-testid="nav-chat-classic-btn"
          >
            <LayoutGrid className={MENU_ICON_CLASS} aria-hidden="true" />
            Klasyczny panel
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="gap-2.5" onSelect={() => void signOut()} data-testid="nav-chat-sign-out-btn">
            <LogOut className={MENU_ICON_CLASS} aria-hidden="true" />
            Wyloguj
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** Quiet sidebar of the chat shell (design "Czat v2"): conversations first, the rest of the panel one click away. */
export function ChatSidebar({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onMobileClose,
  showTourSidebar,
  tourAccountMenu,
}: ChatSidebarProps) {
  useOrganizationVerificationRealtime();
  useVerificationQueuesRealtime();

  return (
    <>
      {(!isCollapsed || showTourSidebar) && (
        <aside
          aria-label="Menu czatu"
          data-testid="nav-chat-sidebar"
          className={cn(
            'w-[260px] max-w-[calc(100vw-1.5rem)] shrink-0 border-r-[0.5px] border-hairline bg-grouped lg:block',
            showTourSidebar ? 'fixed inset-y-0 left-0 z-[55] overflow-y-auto lg:static' : 'hidden'
          )}
        >
          <SidebarBody onNavigate={() => undefined} onCollapse={onToggleCollapse} tourAccountMenu={tourAccountMenu} />
        </aside>
      )}
      <Sheet open={isMobileOpen} onOpenChange={(open) => !open && onMobileClose()}>
        <SheetContent side="left" className="w-[280px] bg-grouped p-0" data-testid="nav-chat-mobile-sidebar">
          <SheetTitle className="sr-only">Menu czatu</SheetTitle>
          <SidebarBody onNavigate={onMobileClose} />
        </SheetContent>
      </Sheet>
    </>
  );
}
