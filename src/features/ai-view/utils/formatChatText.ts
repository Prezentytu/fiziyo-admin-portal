/**
 * Lekki, bezpieczny parser mikro-formatowania odpowiedzi czatu (SPEC-076, pkt 5):
 * wspiera akapity (`\n\n`), pojedyncze przejścia do linii, listy punktowane (`- ` / `• `)
 * oraz **pogrubienia** — bez HTML i bez ryzyka XSS.
 */

export interface ChatTextSpan {
  readonly text: string;
  readonly bold: boolean;
}

export type ChatTextBlock =
  | { readonly type: 'paragraph'; readonly lines: readonly ChatTextSpan[][] }
  | { readonly type: 'list'; readonly items: readonly ChatTextSpan[][] };

const BULLET_LINE = /^\s*[-•*]\s+(.+)$/;

export function parseInlineSpans(line: string): ChatTextSpan[] {
  if (!line) return [];
  const spans: ChatTextSpan[] = [];
  let cursor = 0;

  while (cursor < line.length) {
    const open = line.indexOf('**', cursor);
    if (open === -1) {
      spans.push({ text: line.slice(cursor), bold: false });
      break;
    }
    const close = line.indexOf('**', open + 2);
    if (close === -1) {
      // Niedomknięty znacznik traktujemy jako zwykły tekst.
      spans.push({ text: line.slice(cursor), bold: false });
      break;
    }
    if (open > cursor) {
      spans.push({ text: line.slice(cursor, open), bold: false });
    }
    if (close > open + 2) {
      spans.push({ text: line.slice(open + 2, close), bold: true });
    } else {
      spans.push({ text: '****', bold: false });
    }
    cursor = close + 2;
  }

  return spans.filter((span) => span.text.length > 0);
}

export function parseChatBlocks(text: string): ChatTextBlock[] {
  if (!text) return [];
  const rawLines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: ChatTextBlock[] = [];
  let currentParagraph: ChatTextSpan[][] = [];
  let currentList: ChatTextSpan[][] = [];

  const flushParagraph = () => {
    if (currentParagraph.length > 0) {
      blocks.push({ type: 'paragraph', lines: currentParagraph });
      currentParagraph = [];
    }
  };
  const flushList = () => {
    if (currentList.length > 0) {
      blocks.push({ type: 'list', items: currentList });
      currentList = [];
    }
  };

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }
    const bulletMatch = BULLET_LINE.exec(rawLine);
    if (bulletMatch) {
      flushParagraph();
      currentList.push(parseInlineSpans(bulletMatch[1].trim()));
      continue;
    }
    flushList();
    currentParagraph.push(parseInlineSpans(trimmed));
  }

  flushParagraph();
  flushList();
  return blocks;
}
