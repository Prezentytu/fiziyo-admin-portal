import { describe, expect, it } from 'vitest';
import { productHelpFor } from '../productHelp';
import { PRODUCT_HELP_EXTERNAL_URLS } from '../../catalog/ProductHelpCard';

describe('product help routing', () => {
  it.each([
    // Dotychczasowe ścieżki + regresje audytu SPEC-071
    ['Jak dodać drugą placówkę?', 'clinic'],
    ['Jak dodać drugi gabinet?', 'clinic'],
    ['Otwieram drugą lokalizację gabinetu — jak ją dodać w FiziYo?', 'clinic'], // S22a
    ['Gdzie zmienię logo organizacji?', 'company-profile'],
    ['Jak dołączyć do innej organizacji?', 'organizations'],
    ['Jak dodac kolejna lokalizacje?', 'clinic'],
    ['Jak zaprosić fizjoterapeutę do współpracy?', 'collaboration'], // S22b
    ['Jak zaprosić kogoś do mojego zespołu?', 'team'],
    ['Czemu nie widzę wszystkich pacjentów?', 'visibility'],
    ['Co nowego w aplikacji pacjenta?', 'patient-news'],
    ['Co nowego w portalu?', 'portal-news'],
    ['Co nowego pojawiło się ostatnio w FiziYo?', 'portal-news'], // S24b
    ['Co nowego w aplikacji mobilnej?', 'mobile-news'],
    ['Co nowego w aplikacji fizjoterapeuty?', 'therapist-news'],
    ['Gdzie znajdę instrukcję dla pacjenta?', 'guide'], // S24a
    ['Czy macie na blogu materiał o regularności?', 'blog'],
    // Nowe tematy ekosystemu (SPEC-071)
    ['Co to jest sprawniejszy.pl?', 'sprawniejszy'], // S38a
    ['Gdzie znajdę darmowy 7-dniowy kurs Zdrowe plecy na blog.fiziyo.pl?', 'blog-course'], // S38b
    ['O czym piszecie na blog.fiziyo.pl?', 'blog-course'],
    ['Co potrafi aplikacja mobilna pacjenta FiziYo?', 'mobile-app-features'], // S38c
    ['Czy w aplikacji pacjenta są punkty zdrowia i odznaki?', 'mobile-app-features'],
    ['Gdzie jest Kosz? Usunąłem zestaw i chcę go przywrócić.', 'trash-recovery'], // S39a
    ['Jak zduplikować szablon zestawu?', 'trash-recovery'],
    ['Do czego służy spinacz w pasku czatu?', 'composer-tools'], // S39b
    ['Jak dodać film z YouTube do ćwiczenia?', 'composer-tools'],
    ['Jak działa dyktowanie poleceń w czacie?', 'composer-tools'],
    ['Ile kredytów AI kosztuje wiadomość i co się stanie jak skończy się pula?', 'ai-credits'], // S31a
    ['Jak przekazać plan pacjentowi bez konta i bez smartfona — kod QR czy PDF?', 'patient-access-qr'], // S21b
    ['Czy mogę zobaczyć podgląd jak u pacjenta?', 'phone-preview'], // S37a
    ['Jak pacjent zobaczy to ćwiczenie na telefonie?', 'phone-preview'],
    // SPEC-073 / S01
    ['Cześć, dopiero zaczynam z FiziYo — co dokładnie możesz mi tu pomóc zrobić?', 'capabilities-overview'],
    ['Co potrafisz?', 'capabilities-overview'],
    ['Od czego zacząć?', 'capabilities-overview'],
  ])('%s → %s', (text, topic) => expect(productHelpFor(text)?.topic).toBe(topic));

  it.each([
    'Co nowego u pacjenta?',
    'Dodaj pacjenta do gabinetu',
    'Dodaj ćwiczenie do gabinetu',
    'Ułóż zestaw dla pacjenta',
    'Ułóż zestaw na ból pleców',
    'Pacjent nie ma planu. Ułóż zestaw na kolano',
    'Czy Anna odebrała zestaw?',
    'Ma własny gabinet',
    'Zaproponuj pomysły na ćwiczenia na kolano',
    'Zaproponuj nowy pomysł na zestaw dla pacjenta',
    'Zaproponuj sugestię ćwiczeń rozciągających',
    'Mam pomysł na zestaw dla pacjenta po ACL',
    'Mam pomysł na zestaw dla pani Ani po endoprotezie kolana',
    'Zaproponuj usprawnienie planu pacjenta',
    'Zaproponuj usprawnienie planu pana Nowaka',
    'Pokaż podgląd jak u pacjenta dla planu Krystyny',
    'Dodaj pacjenta Jan Kowalski z kręgosłupem',
    'Co się zmieniło u Anny od ostatniej wizyty?',
    'Ostatnie zmiany w planie Krystyny',
    'Jaki poziom bólu zgłosiła Anna w aplikacji?',
    'Przypisz Annie zestaw na kolano, nie ma smartfona',
    'Wyślij plan Annie, nie ma aplikacji',
    'Co się zmieniło u Anny w aplikacji?',
    'Co się zmieniło u Anny na telefonie?',
    'Ostatnie zmiany w planie Anny na telefonie',
    'Co się zmieniło w aplikacji pacjenta Anny?',
    // SPEC-073 / S01: pytania merytoryczne zaczynające się jak pytanie o możliwości
    'Od czego zacząć ćwiczenia z pacjentem po rekonstrukcji ACL?',
    'Co możesz zrobić z tym zestawem?',
    'W czym mi możesz pomóc przy pacjentce po mastektomii?',
  ])('keeps the existing conversation for %s (no false positive)', (text) =>
    expect(productHelpFor(text)).toBeUndefined()
  );

  it.each([
    'Pacjent nie ma planu. Ułóż zestaw na kolano',
    'Ułóż zestaw dla Anny, nie za trudny',
    'Ułóż zestaw tak jak ostatnio',
  ])('keeps a command after the missing-plan card for %s (no false positive)', (text) =>
    expect(productHelpFor(text, 'missing-plan')).toBeUndefined()
  );

  it('uses only the last help question for short and natural-language follow-up replies (S23)', () => {
    expect(productHelpFor('Ma własny gabinet', 'collaboration')?.topic).toBe('referral');
    expect(productHelpFor('Do mojego zespołu', 'collaboration')?.topic).toBe('team');
    expect(productHelpFor('Nie wiem', 'missing-plan')?.topic).toBe('connect');
    // S23 Turn 2: naturalna odpowiedź tekstowa zamiast klikania chipa
    expect(
      productHelpFor('Sprawdziłam, widzi nazwę mojego gabinetu w aplikacji, ale lista zestawów dalej jest pusta', 'missing-plan')
        ?.topic
    ).toBe('check-assignment');
    expect(productHelpFor('Niestety nie widzi gabinetu w aplikacji', 'missing-plan')?.topic).toBe('connect');
    expect(productHelpFor('Sprawdziłam przypisanie i dalej pusto na telefonie', 'check-assignment')?.topic).toBe('report');
    expect(productHelpFor('Ma własny gabinet', 'missing-plan')).toBeUndefined();
  });

  it('keeps the user description and commands after the connect/check-assignment cards', () => {
    expect(productHelpFor('Zgłoś problem: na Androidzie znika dźwięk', 'connect')?.description).toBe(
      'na Androidzie znika dźwięk'
    );
    expect(productHelpFor('Zgłoś problem', 'connect')?.description).toBe(
      'Pacjent nie może połączyć aplikacji z gabinetem.'
    );
    expect(productHelpFor('Ułóż zestaw na kolano, bo nadal nie działa', 'check-assignment')?.topic).not.toBe('report');
  });

  it('prefills only the reported symptom and keeps a bare request empty', () => {
    expect(productHelpFor('Na Androidzie znika dźwięk. Zgłoś błąd.')?.description).toBe('Na Androidzie znika dźwięk');
    expect(productHelpFor('Zgłoś błąd')?.description).toBeUndefined();
  });

  it('routes explicit feature-request ideas to feature-request topic for 0 credits (SPEC-072)', () => {
    const withIdea = productHelpFor('Chcę zgłosić potrzebę funkcji: automatyczne przypomnienia SMS dla pacjentów.');
    expect(withIdea?.topic).toBe('feature-request');
    expect(withIdea?.description).toContain('automatyczne przypomnienia SMS');
    expect(productHelpFor('Zgłoś sugestię')?.topic).toBe('feature-request');
    expect(productHelpFor('Zgłoś sugestię')?.description).toBeUndefined();
  });

  it('exposes only verified HTTPS external URLs for ecosystem help cards', () => {
    expect(PRODUCT_HELP_EXTERNAL_URLS).toEqual([
      'https://fiziyo.pl/',
      'https://fiziyo.pl/guide',
      'https://sprawniejszy.pl/',
      'https://blog.fiziyo.pl/',
      'https://blog.fiziyo.pl/kurs/zdrowe-plecy-7-dni/',
    ]);
    for (const url of PRODUCT_HELP_EXTERNAL_URLS) {
      expect(() => new URL(url)).not.toThrow();
      expect(url.startsWith('https://')).toBe(true);
    }
  });

  it('routes compound intro capabilities + getting started to capabilities-overview and guards patient status lists (SPEC-075)', () => {
    expect(
      productHelpFor('Cześć, dopiero zaczynam z FiziYo — co dokładnie potrafisz i od czego zacząć?')?.topic
    ).toBe('capabilities-overview');
    expect(productHelpFor('Co potrafisz jako asystent FiziYo?')?.topic).toBe('capabilities-overview');
    expect(
      productHelpFor('Co potrafisz jako asystent FiziYo? Jakie funkcje aplikacji pacjenta, podglądu i planowania obsługujesz?')
    ).toBeUndefined();
    expect(productHelpFor('Co potrafi aplikacja mobilna pacjenta FiziYo?')?.topic).toBe('mobile-app-features');
    expect(productHelpFor('Od czego zacząć ćwiczenia po ACL?')).toBeUndefined();
    expect(productHelpFor('Kto z moich pacjentów nie ma konta w aplikacji i komu kończy się plan?')).toBeUndefined();
  });

  it('hands off Wave C multi-domain and explanatory organization questions to AI instead of single-card hijacks', () => {
    expect(
      productHelpFor(
        'Wytłumacz mi różnicę między organizacją a placówką w FiziYo. Kiedy dodać drugą placówkę, a kiedy osobną organizację, i pod jakim adresem w portalu to zrobić?'
      )
    ).toBeUndefined();
    expect(
      productHelpFor(
        'Jakie są role w zespole gabinetu w FiziYo, czym się różnią i jak działa ustawienie widoczności pacjentów? Gdzie dokładnie w portalu zaproszę fizjoterapeutę i zmienię te ustawienia?'
      )
    ).toBeUndefined();
    expect(
      productHelpFor(
        'Gdzie w portalu znajdę finanse, rozliczenia gabinetu oraz limit kredytów AI? Jak dokładnie działają kredyty i co się dzieje po ich wyczerpaniu?'
      )
    ).toBeUndefined();
    expect(
      productHelpFor(
        'Jak dodać dziecko lub seniora na koncie bliskiej osoby w FiziYo i jak przekazać plan osobie bez smartfona?'
      )
    ).toBeUndefined();
    expect(
      productHelpFor(
        'Gdzie w portalu znajdę Kosz żeby przywrócić usunięty zestaw, gdzie jest Import dokumentów i gdzie mogę zgłosić sprawę w zakładce Wsparcie?'
      )
    ).toBeUndefined();
    expect(
      productHelpFor(
        'Zrób mi krótką ściągawkę z dokładnymi ścieżkami / linkami w portalu: gdzie zmienię logo i profil firmy, dodam placówkę, ustawię widoczność pacjentów i sprawdzę Co nowego?'
      )
    ).toBeUndefined();
  });

  it('routes single-topic appointments and clinic finances questions without capturing invoice commands', () => {
    expect(productHelpFor('Jak działają prośby o wizytę i gdzie są ustawienia wizyt?')?.topic).toBe('appointments');
    expect(productHelpFor('Gdzie sprawdzę finanse i rozliczenia gabinetu z FiziYo?')?.topic).toBe('finances');
    expect(productHelpFor('Wystaw fakturę za wizytę pacjentowi')).toBeUndefined();
  });

  it('routes support/bug complaints and explicit suggestion form requests to report/feature-request without burning credits', () => {
    const supportBug = productHelpFor('napisz do supportu ze nie dziala pdf');
    expect(supportBug?.topic).toBe('report');
    expect(supportBug?.description).toBe('nie dziala pdf');

    const suggestion = productHelpFor('otwórz formularz sugestii');
    expect(suggestion?.topic).toBe('feature-request');

    const proposal = productHelpFor('zaproponuj funkcję eksportu statystyk gabinetu');
    expect(proposal?.topic).toBe('feature-request');
    expect(proposal?.description).toContain('eksportu statystyk');
  });

  it('routes verification process, close-ones family profiles and deleted exercise permanence questions', () => {
    expect(productHelpFor('Na czym polega weryfikacja organizacji w FiziYo?')?.topic).toBe('verification-process');
    expect(productHelpFor('Jak działa funkcja Bliscy i jak dodać dziecko?')?.topic).toBe('close-ones');
    expect(productHelpFor('Usunąłem ćwiczenie z katalogu — czy pacjent nadal widzi je w aktywnym planie?')?.topic).toBe(
      'trash-recovery'
    );
  });
});
