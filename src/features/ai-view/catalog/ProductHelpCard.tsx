'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@apollo/client/react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';

import { FeedbackDialog } from '@/components/shared/FeedbackDialog';
import { Button } from '@/components/ui/button';
import { REFERRALS_FEATURE_FLAG, REFERRALS_SETTINGS_HREF } from '@/features/referrals/utils/referrals';
import {
  formatReleaseNoteDate,
  releaseNoteHref,
  RELEASE_NOTES_TAKE,
  WHATS_NEW_TAB,
} from '@/features/whats-new/utils/releaseNotes';
import { GET_RELEASE_NOTES_QUERY } from '@/graphql/queries/releaseNotes.queries';
import type { GetReleaseNotesResponse } from '@/graphql/types';
import { useMeFeature } from '@/hooks/useMeFeature';
import { useRoleAccess } from '@/hooks/useRoleAccess';
import { isFeedbackEnabled } from '@/lib/featureFlags';
import { SUPPORT_EMAIL } from '@/lib/support';
import { useChatActions, useChatBusy } from '../ChatSessionContext';
import { productHelpFor, type ProductHelpTopic } from '../utils/productHelp';
import { ChatCard } from './ChatCard';
import { CapabilitiesOverviewCard } from './CapabilitiesOverviewCard';
import type { CardProps } from './cardProps';
import { QuickReplies } from './QuickReplies';

type HelpProps = CardProps<'ProductHelp'>;
interface GuideLink {
  href: string;
  label: string;
}
interface Guide {
  title: string;
  text: string;
  bullets?: readonly string[];
  footerNote?: string;
  link?: GuideLink;
  secondaryLink?: GuideLink;
  copyUrl?: { url: string; label: string };
  choices?: readonly string[];
}

const teamLink = { href: '/organization', label: 'Otwórz Zespół' };
const patientGuide = { href: 'https://fiziyo.pl/guide', label: 'Otwórz instrukcję dla pacjenta' };
const sprawniejszyLink = { href: 'https://sprawniejszy.pl/', label: 'Otwórz sprawniejszy.pl' };
const blogLink = { href: 'https://blog.fiziyo.pl/', label: 'Otwórz blog FiziYo' };
const courseLink = { href: 'https://blog.fiziyo.pl/kurs/zdrowe-plecy-7-dni/', label: 'Otwórz kurs Zdrowe plecy' };

export const PRODUCT_HELP_EXTERNAL_URLS = [
  'https://fiziyo.pl/',
  'https://fiziyo.pl/guide',
  'https://sprawniejszy.pl/',
  'https://blog.fiziyo.pl/',
  'https://blog.fiziyo.pl/kurs/zdrowe-plecy-7-dni/',
] as const;

const guides = {
  'company-profile': {
    title: 'Profil firmy',
    text: 'Otwórz /settings?tab=organization (Ustawienia → Profil firmy). Zmienisz tam nazwę, opis, logo oraz ustawienia ćwiczeń aktywnej organizacji.',
    link: { href: '/settings?tab=organization', label: 'Otwórz Profil firmy' },
  },
  organizations: {
    title: 'Twoje organizacje',
    text: 'Przełączasz aktywną organizację w selektorze „Aktywna organizacja” na dole lewego menu, a w /settings?tab=organizations utworzysz nową organizację lub dołączysz linkiem zaproszenia.',
    link: { href: '/settings?tab=organizations', label: 'Otwórz Organizacje' },
  },
  appointments: {
    title: 'Wizyty i prośby o wizytę',
    text: 'Obsługa wizyt działa pod /appointments (włączana per gabinet flagą; bez niej widać zapowiedź „Wkrótce dostępne”):',
    bullets: [
      'Prośby: pacjent wysyła z aplikacji ustrukturyzowaną prośbę bez czatu, a gabinet odpowiada 1 kliknięciem (akceptacja, propozycja terminów do 2 rund lub „Oddzwonimy”)',
      'Najbliższe: podgląd potwierdzonych wizyt gabinetu',
      'Ustawienia: tryb umawiania (Prośba w aplikacji, Rezerwacja online np. Booksy / ZnanyLekarz, albo Telefon), odbiorcy próśb i przypomnienie przed wizytą',
    ],
    footerNote: 'Ustawienia wizyt edytuje właściciel albo administrator gabinetu.',
    link: { href: '/appointments', label: 'Otwórz Wizyty' },
  },
  finances: {
    title: 'Finanse i rozliczenia gabinetu',
    text: 'Pod /finances sprawdzisz bieżące rozliczenie gabinetu z FiziYo (przekierowują tam również /finances/earnings i /finances/payouts):',
    bullets: [
      'Bieżące rozliczenie: okres bezpłatny i liczba pacjentów z aktywnym planem',
      'Efektywność zespołu (liczba pacjentów i udział per terapeuta)',
      'Dane do faktur VAT gabinetu',
    ],
    footerNote: 'Sekcja dotyczy rozliczeń gabinetu z FiziYo, nie służy do wystawiania faktur pacjentom.',
    link: { href: '/finances', label: 'Otwórz Finanse' },
  },
  'verification-process': {
    title: 'Weryfikacja ćwiczeń: organizacja i katalog FiziYo',
    text: 'W portalu działają dwie oddzielne weryfikacje, które pilnują jakości ćwiczeń przed udostępnieniem:',
    bullets: [
      'Weryfikacja organizacyjna (/organization/verification): wyznaczeni recenzenci w Twoim gabinecie zatwierdzają ćwiczenia własne zespołu przed wspólnym użyciem w organizacji.',
      'Weryfikacja katalogu FiziYo (/verification): zespół FiziYo ocenia ćwiczenia zgłaszane do głównego katalogu oraz zmiany nazw.',
      'Status „W weryfikacji”: nowe ćwiczenie czeka na decyzję recenzenta; dla pacjenta w planie jest gotowe od razu, gdy zostało dodane przez Ciebie.',
    ],
    footerNote: 'Reguły weryfikacji organizacyjnej włączysz i skonfigurujesz w Ustawienia → Profil firmy (/settings?tab=organization).',
    link: { href: '/organization/verification', label: 'Otwórz Weryfikację gabinetu' },
    secondaryLink: { href: '/verification', label: 'Otwórz Weryfikację FiziYo' },
  },
  'close-ones': {
    title: 'Bliscy: dziecko lub senior na koncie bliskiej osoby',
    text: 'Funkcja Bliscy (włączana flagą gabinetu) pozwala prowadzić profil dziecka albo seniora bez własnego smartfona pod opieką bliskiej osoby:',
    bullets: [
      'Na liście /patients kliknij „Dodaj pacjenta” i wybierz wariant dla bliskiej osoby (dziecko lub senior).',
      'Wpisz imię, nazwisko, opcjonalnie miesiąc i rok urodzenia (RRRR-MM) oraz e-mail właściciela konta rodzinnego.',
      'Opiekun zobaczy plan na swoim koncie i przełączy profile w aplikacji przyciskiem „Kto teraz ćwiczy?”.',
    ],
    footerNote: 'Gdy funkcja Bliscy nie jest aktywna albo pacjent nie ma konta, zawsze działa okno „Dostęp” na karcie pacjenta: „Drukuj Kartę”, „Pobierz PDF” lub Kod QR.',
    link: { href: '/patients', label: 'Otwórz Pacjentów' },
  },
  clinic: {
    title: 'Dodanie placówki',
    text: 'Otwórz /organization?tab=clinics (Menu konta → Organizacja → Placówki → Dodaj placówkę). Placówka to dodatkowa lokalizacja w ramach tej samej organizacji.',
    link: { href: '/organization?tab=clinics', label: 'Otwórz Placówki' },
  },
  team: {
    title: 'Zaproszenie do zespołu',
    text: 'Otwórz /organization (Zespół → Pracownicy → Zaproś do zespołu). Wybierzesz rolę (Fizjoterapeuta lub Administrator) i wyślesz zaproszenie e-mailem lub linkiem (/organization?tab=invitations).',
    link: teamLink,
  },
  visibility: {
    title: 'Widoczność pacjentów',
    text: 'W /settings?tab=organization (Ustawienia → Profil firmy) znajdziesz przełącznik „Fizjoterapeuci widzą wszystkich pacjentów gabinetu” (ta sama zasada widoczności obowiązuje w czacie AI).',
    link: { href: '/settings?tab=organization', label: 'Otwórz Profil firmy' },
  },
  collaboration: {
    title: 'Kogo chcesz zaprosić?',
    text: 'Czy ta osoba ma pracować z Tobą w jednej organizacji, czy chcesz polecić FiziYo osobie z własnym gabinetem?',
    choices: ['Do mojego zespołu', 'Ma własny gabinet'],
  },
  'missing-plan': {
    title: 'Brak zestawu w aplikacji pacjenta',
    text: 'Czy pacjent po zalogowaniu widzi swój gabinet w aplikacji?',
    choices: ['Gabinet widzi', 'Nie widzi gabinetu', 'Nie wiem'],
  },
  connect: {
    title: 'Połączenie z gabinetem',
    text: 'Poproś pacjenta o zalogowanie się na konto połączone z gabinetem. Jeśli po zeskanowaniu QR widzi „Ten link nie działa”, udostępnij mu nowy kod z karty pacjenta.',
    link: patientGuide,
    choices: ['Dalej nie działa'],
  },
  'check-assignment': {
    title: 'Sprawdzenie przypisania',
    text: 'Na karcie pacjenta sprawdź, czy właściwy zestaw został mu przypisany i od kiedy obowiązuje. Poproś pacjenta o sprawdzenie listy zestawów, również gdy na dziś nie ma treningu.',
    link: { href: '/patients', label: 'Otwórz Pacjentów' },
    choices: ['Dalej pusto'],
  },
  guide: {
    title: 'Instrukcja aplikacji pacjenta',
    text: 'Przewodnik pokazuje, jak połączyć konto z gabinetem, otworzyć zestaw i sprawdzić historię ćwiczeń.',
    link: patientGuide,
  },
  'mobile-news': {
    title: 'Którego widoku telefonu dotyczy pytanie?',
    text: 'Pacjent i fizjoterapeuta mają w aplikacji inne ekrany.',
    choices: ['Aplikacja pacjenta', 'Tryb fizjoterapeuty'],
  },
  'therapist-news': {
    title: 'Wersja aplikacji fizjoterapeuty',
    text: 'W trybie fizjoterapeuty otwórz Więcej → Zarządzanie kontem, aby sprawdzić wersję aplikacji. Czat nie ma osobnej listy wydań dla tego trybu.',
  },
  'patient-news': {
    title: 'Nowości w aplikacji pacjenta',
    text: 'Poproś pacjenta, aby na swoim telefonie otworzył Profil → Co nowego. Tam zobaczy wydania dla aplikacji pacjenta i informację, jeśli funkcja wymaga aktualizacji.',
  },
  blog: {
    title: 'Blog FiziYo',
    text: 'Na blogu znajdziesz 6 artykułów w wersji dla pacjenta i dla fizjoterapeuty (adherencja i regularność, postępy w ćwiczeniach, ból kolana na schodach, sztywny kark, plecy przy biurku, rozgrzewka przed bieganiem) oraz bezpłatny 7-dniowy kurs „Zdrowe plecy”.',
    link: blogLink,
    secondaryLink: courseLink,
    copyUrl: { url: blogLink.href, label: 'Kopiuj link do bloga' },
  },
  'blog-course': {
    title: 'Kurs „Zdrowe plecy” (7 dni) i blog FiziYo',
    text: 'Na blog.fiziyo.pl jest bezpłatny 7-dniowy kurs „Zdrowe plecy” z interaktywnym playerem w przeglądarce oraz 6 dwuperspektywowych artykułów (wersja dla pacjenta i /dla-fizjoterapeuty/): adherencja i regularność, postępy w ćwiczeniach, ból kolana na schodach, sztywny kark, plecy przy biurku i rozgrzewka przed bieganiem.',
    link: courseLink,
    secondaryLink: blogLink,
    copyUrl: { url: courseLink.href, label: 'Kopiuj link do kursu' },
  },
  website: {
    title: 'Strona FiziYo',
    text: 'Na stronie znajdziesz opis aplikacji, odpowiedzi na pytania gabinetów i formularz kontaktowy.',
    link: { href: 'https://fiziyo.pl/', label: 'Otwórz stronę FiziYo' },
  },
  sprawniejszy: {
    title: 'Serwis sprawniejszy.pl (dla pacjenta)',
    text: 'sprawniejszy.pl to strona FiziYo skierowana bezpośrednio do pacjenta: pokazuje, jak wygląda aplikacja mobilna, jak ją pobrać i jak połączyć konto z gabinetem, aby regularnie ćwiczyć w domu.',
    link: sprawniejszyLink,
    copyUrl: { url: sprawniejszyLink.href, label: 'Kopiuj link dla pacjenta' },
  },
  'mobile-app-features': {
    title: 'Możliwości aplikacji mobilnej FiziYo',
    text: 'Aplikacja pacjenta (oraz podgląd z portalu) obejmuje najważniejsze funkcje wspierające regularne ćwiczenia:',
    bullets: [
      'interaktywny player ćwiczeń: fazy ruchu z odliczaniem, wskazówki, grafiki/filmy i dźwięki',
      'raportowanie wykonania, poziomu bólu, trudności i komentarza dla fizjoterapeuty',
      'przypomnienia o treningu oraz motywacja (punkty zdrowia, poziomy, odznaki)',
      'historia ćwiczeń, profile bliskich (gdy aktywne w gabinecie) oraz osobny tryb fizjoterapeuty',
      'podgląd ekranu aplikacji bezpośrednio w portalu („Podgląd na telefonie” / „Jak u pacjenta”)',
    ],
    footerNote:
      'Aplikacja nie ma obecnie bezpośredniego czatu pacjent–terapeuta ani dodawania własnych filmów przez pacjenta.',
    link: patientGuide,
    secondaryLink: sprawniejszyLink,
  },
  'trash-recovery': {
    title: 'Kosz i duplikowanie zestawów',
    text: 'Usunięte zestawy i ćwiczenia trafiają do /kosz, gdzie przywrócisz je przez 30 dni:',
    bullets: [
      'Przywracanie z Kosza: otwórz /kosz i odzyskaj usunięte ćwiczenie albo zestaw w ciągu 30 dni.',
      'Aktywne plany pacjentów: usunięcie ćwiczenia z katalogu nie usuwa go z już przypisanych planów, więc pacjenci nadal je widzą i mogą ćwiczyć.',
      'Duplikowanie szablonu: otwórz /exercise-sets, kliknij menu akcji na karcie zestawu i wybierz „Duplikuj”.',
    ],
    link: { href: '/kosz', label: 'Otwórz Kosz' },
    secondaryLink: { href: '/exercise-sets', label: 'Otwórz Zestawy' },
  },
  'composer-tools': {
    title: 'Narzędzia paska czatu i filmy YouTube',
    text: 'Spinacz („Dodaj dokument z zaleceniami”) wczytuje plik lub zdjęcie zaleceń i wyciąga ćwiczenia do szkicu. Mikrofon („Dyktuj”) zamienia mowę po polsku na tekst polecenia. Link z YouTube wkleisz na karcie tworzenia lub edycji ćwiczenia w polu „Film (opcjonalnie)”, z szybkim skrótem „Szukaj na YouTube” oraz opcją ustawienia momentu startu („Start”, przycisk „Ustaw start tutaj” lub format #t=90s / 1:30).',
    link: { href: '/exercises', label: 'Otwórz Ćwiczenia' },
  },
  'ai-credits': {
    title: 'Zasady kredytów AI',
    text: 'Kredyty AI sprawdzisz i powiększysz w panelu „Kredyty AI” w stopce lewego menu (nie w Ustawieniach):',
    bullets: [
      '1 kredyt AI: standardowa wiadomość z AI w czacie',
      '0 kredytów AI: pomoc produktowa, skróty, ręczna edycja parametrów, podgląd telefonu i zapis harmonogramu',
      '4 kredyty AI: wygenerowanie opisu nowego ćwiczenia',
      '5 kredytów AI: wygenerowanie grafiki AI do ćwiczenia',
    ],
    footerNote: 'Po wyczerpaniu puli czat automatycznie przechodzi w bezpłatny tryb reguł, a prośbę o zwiększenie limitu wyślesz z panelu „Kredyty AI” w stopce menu.',
  },
  'patient-access-qr': {
    title: 'Przekazanie planu pacjentowi (QR, link lub PDF)',
    text: 'Na karcie pacjenta otwórz okno „Dostęp”: 1) na telefon pokaż Kod QR albo wyślij link do aplikacji (po założeniu konta pacjent automatycznie połączy się z gabinetem i zobaczy plan); 2) bez smartfona wybierz „Drukuj Kartę” lub „Pobierz PDF”.',
    link: { href: '/patients', label: 'Otwórz Pacjentów' },
  },
  'phone-preview': {
    title: 'Podgląd jak u pacjenta (symulator telefonu)',
    text: 'Każde ćwiczenie na karcie zestawu, w wynikach wyszukiwania i na karcie pacjenta ma przycisk z ikoną telefonu „Jak u pacjenta” (oraz „Podgląd na telefonie” dla całego zestawu). Otwiera żywy symulator ekranu aplikacji pacjenta z fazami ruchu, odliczaniem, wskazówkami i grafiką (za 0 kredytów AI).',
  },
} satisfies Record<
  Exclude<ProductHelpTopic, 'report' | 'feature-request' | 'portal-news' | 'referral' | 'capabilities-overview'>,
  Guide
>;

function LinkButton({ link, testId }: { readonly link: GuideLink; readonly testId: string }) {
  const external = link.href.startsWith('https:');
  return (
    <Button asChild variant="outline" size="sm" data-testid={testId}>
      <Link
        href={link.href}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
      >
        {link.label}
      </Link>
    </Button>
  );
}

function GuideCard({ guide, spec, testId, messageId, chosen }: HelpProps & { guide: Guide }) {
  const { markChosen, appendExchange } = useChatActions();
  const busy = useChatBusy();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!guide.copyUrl) return;
    try {
      await navigator.clipboard.writeText(guide.copyUrl.url);
      setCopied(true);
      toast.success('Skopiowano link do schowka');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Nie udało się skopiować linku');
    }
  };

  return (
    <ChatCard title={guide.title} testId={testId}>
      <p>{guide.text}</p>
      {guide.bullets && (
        <ul className="list-disc space-y-1 pl-5">
          {guide.bullets.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {guide.footerNote && <p className="text-[13px] text-label-secondary">{guide.footerNote}</p>}
      {(guide.link || guide.secondaryLink || guide.copyUrl) && (
        <div className="flex flex-wrap gap-2">
          {guide.link && <LinkButton link={guide.link} testId={`${testId}-link`} />}
          {guide.secondaryLink && <LinkButton link={guide.secondaryLink} testId={`${testId}-secondary-link`} />}
          {guide.copyUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void handleCopy()}
              data-testid={`${testId}-copy-link-btn`}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copied ? 'Skopiowano' : guide.copyUrl.label}
            </Button>
          )}
        </div>
      )}
      {guide.choices && (
        <QuickReplies
          options={guide.choices}
          chosen={chosen}
          disabled={busy}
          testId={testId}
          onPick={(label) => {
            const next = productHelpFor(label, spec.topic);
            if (next) {
              markChosen(messageId, label);
              appendExchange(label, { spec: next });
            }
          }}
        />
      )}
    </ChatCard>
  );
}

function OrganizationGuide(props: HelpProps & { guide: Guide }) {
  const { canManageOrganization, isLoading } = useRoleAccess();
  if (isLoading)
    return (
      <ChatCard title={props.guide.title} testId={props.testId}>
        Sprawdzam dostęp do ustawień organizacji…
      </ChatCard>
    );
  if (canManageOrganization) return <GuideCard {...props} />;
  return (
    <ChatCard title={props.guide.title} testId={props.testId}>
      {props.spec.topic === 'visibility'
        ? 'Widoczność zależy od ustawień gabinetu i przypisania pacjenta do opieki. Poproś właściciela lub administratora o sprawdzenie dostępu.'
        : 'Tę czynność może wykonać właściciel lub administrator aktywnej organizacji. Poproś go o pomoc.'}
    </ChatCard>
  );
}

function ReferralGuide(props: HelpProps) {
  const enabled = useMeFeature(REFERRALS_FEATURE_FLAG);
  const guide: Guide = enabled
    ? {
        title: 'Polecenie FiziYo',
        text: 'W Ustawienia → Polecenia skopiuj swój link dla fizjoterapeuty, który prowadzi własny gabinet.',
        link: { href: REFERRALS_SETTINGS_HREF, label: 'Otwórz Polecenia' },
      }
    : { title: 'Polecenie FiziYo', text: 'Zakładka Polecenia nie jest obecnie dostępna na tym koncie.' };
  return <GuideCard {...props} guide={guide} />;
}

function PortalNews({ testId }: HelpProps) {
  const { data, loading, error } = useQuery<GetReleaseNotesResponse>(GET_RELEASE_NOTES_QUERY, {
    variables: { take: RELEASE_NOTES_TAKE },
    fetchPolicy: 'no-cache',
  });
  const latest = data?.releaseNotes[0];
  let summary = 'Brak opublikowanych nowości dla tego konta.';
  if (loading) summary = 'Wczytuję najnowsze wydanie portalu…';
  else if (error) summary = 'Nie udało się wczytać nowości. Możesz sprawdzić je w ustawieniach.';
  else if (latest)
    summary = [formatReleaseNoteDate(latest.publishedAt), latest.lead, latest.items[0]?.title ?? latest.fixes[0]]
      .filter(Boolean)
      .join(' · ');
  return (
    <ChatCard title={latest?.title ?? 'Co nowego w portalu'} testId={testId}>
      <p>{summary}</p>
      <Button asChild variant="outline" data-testid={`${testId}-link`}>
        <Link href={latest ? releaseNoteHref(latest.id) : `/settings?tab=${WHATS_NEW_TAB}`}>Otwórz Co nowego</Link>
      </Button>
    </ChatCard>
  );
}

function ReportCard({ spec, chosen, testId, messageId, isNew }: HelpProps) {
  const [open, setOpen] = useState(() => Boolean(isNew && !chosen && isFeedbackEnabled()));
  const { markChosen } = useChatActions();
  const isSuggestion = spec.topic === 'feature-request';
  return (
    <ChatCard title={isSuggestion ? 'Zgłoszenie potrzeby funkcji' : 'Zgłoszenie błędu'} testId={testId}>
      {chosen === 'sent' ? (
        <p>
          {isSuggestion
            ? 'Potrzeba funkcji została wysłana do zespołu FiziYo.'
            : 'Zgłoszenie zostało wysłane do zespołu FiziYo.'}
        </p>
      ) : isFeedbackEnabled() ? (
        <>
          <p>
            {isSuggestion
              ? 'Opisz krótko, jakiej funkcji potrzebujesz w swoim gabinecie. Pomiń dane pacjenta.'
              : 'Sprawdź opis i dopisz, na jakim urządzeniu występuje problem. Pomiń dane pacjenta.'}
          </p>
          {spec.description && (
            <p className="rounded-lg border border-separator bg-surface-secondary/50 px-3 py-2 text-[13px] text-foreground">
              {spec.description}
            </p>
          )}
          <Button data-testid={`${testId}-report-btn`} onClick={() => setOpen(true)}>
            {isSuggestion ? 'Otwórz formularz sugestii' : 'Otwórz zgłoszenie'}
          </Button>
          {open && (
            <FeedbackDialog
              isOpen
              onClose={() => setOpen(false)}
              onSent={() => markChosen(messageId, 'sent')}
              initialType={isSuggestion ? 'suggestion' : 'bug'}
              initialDescription={spec.description}
              capabilityCode={isSuggestion ? 'other_feature' : undefined}
              screenName={isSuggestion ? 'Czat w portalu (potrzeba funkcji)' : 'Czat w portalu'}
            />
          )}
        </>
      ) : (
        <p>Skontaktuj się z zespołem FiziYo pod adresem {SUPPORT_EMAIL}.</p>
      )}
    </ChatCard>
  );
}

export function ProductHelpCard(props: HelpProps) {
  switch (props.spec.topic) {
    case 'capabilities-overview':
      return <CapabilitiesOverviewCard {...props} />;
    case 'report':
    case 'feature-request':
      return <ReportCard {...props} />;
    case 'portal-news':
      return <PortalNews {...props} />;
    case 'referral':
      return <ReferralGuide {...props} />;
    case 'team':
    case 'clinic':
    case 'company-profile':
    case 'visibility':
      return <OrganizationGuide {...props} guide={guides[props.spec.topic]} />;
    default: {
      const guide = guides[props.spec.topic];
      return guide ? <GuideCard {...props} guide={guide} /> : null;
    }
  }
}
