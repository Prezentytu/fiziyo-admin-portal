import { describe, expect, it } from 'vitest';

import { parseChatBlocks, parseInlineSpans } from '../formatChatText';

describe('formatChatText (SPEC-076 pkt 5)', () => {
  it('parsuje akapity, **pogrubienia** i listy punktowane', () => {
    const text =
      'Nie udało się znaleźć gotowego zestawu dla Kacpra.\n\n- **Plan obecny**: Rekonstrukcja ACL (pn/śr/pt)\n• **Brakuje**: mobilność na wt/czw\n\nWybierz kolejny krok poniżej.';
    const blocks = parseChatBlocks(text);

    expect(blocks).toEqual([
      {
        type: 'paragraph',
        lines: [[{ text: 'Nie udało się znaleźć gotowego zestawu dla Kacpra.', bold: false }]],
      },
      {
        type: 'list',
        items: [
          [
            { text: 'Plan obecny', bold: true },
            { text: ': Rekonstrukcja ACL (pn/śr/pt)', bold: false },
          ],
          [
            { text: 'Brakuje', bold: true },
            { text: ': mobilność na wt/czw', bold: false },
          ],
        ],
      },
      {
        type: 'paragraph',
        lines: [[{ text: 'Wybierz kolejny krok poniżej.', bold: false }]],
      },
    ]);
  });

  it('traktuje niedomknięte ** i surowe tagi HTML jako zwykły, bezpieczny tekst', () => {
    expect(parseInlineSpans('Uwaga **ważne <script>alert(1)</script>')).toEqual([
      { text: 'Uwaga **ważne <script>alert(1)</script>', bold: false },
    ]);
  });

  it('zamienia dozwolone ścieżki wewnętrzne portalu i linki markdown na klikalne spany, ignorując obce i zewnętrzne URL-e', () => {
    expect(
      parseInlineSpans(
        'Placówki dodasz pod `/organization?tab=clinics`, a wizyty w [Wizyty](/appointments) lub /finances.'
      )
    ).toEqual([
      { text: 'Placówki dodasz pod ', bold: false },
      { text: '/organization?tab=clinics', bold: false, href: '/organization?tab=clinics' },
      { text: ', a wizyty w ', bold: false },
      { text: 'Wizyty', bold: false, href: '/appointments' },
      { text: ' lub ', bold: false },
      { text: '/finances', bold: false, href: '/finances' },
      { text: '.', bold: false },
    ]);

    expect(parseInlineSpans('Obcy [klik](https://evil.example) albo /sekretna-trasa')).toEqual([
      { text: 'Obcy [klik](https://evil.example) albo /sekretna-trasa', bold: false },
    ]);
  });
});
