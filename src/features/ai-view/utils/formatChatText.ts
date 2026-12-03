/**
 * Lekki, bezpieczny parser mikro-formatowania odpowiedzi czatu (SPEC-076, pkt 5 + linki wewnętrzne portalu):
 * wspiera akapity (`\n\n`), pojedyncze przejścia do linii, listy punktowane (`- ` / `• `),
 * **pogrubienia** oraz klikalne ścieżki wewnętrzne portalu z białej listy — bez HTML i bez ryzyka XSS.
 */

export interface ChatTextSpan {
  readonly text: string;
  readonly bold: boolean;
  readonly href?: string;
}

export type ChatTextBlock =
  | { readonly type: 'paragraph'; readonly lines: readonly ChatTextSpan[][] }
  | { readonly type: 'list'; readonly items: readonly ChatTextSpan[][] };

const BULLET_LINE = /^\s*[-•*]\s+(.+)$/;

const ALLOWED_PORTAL_PATHS = new Set([
  '/patients',
  '/exercise-sets',
  '/exercises',
  '/exercises/tags',
  '/verification',
  '/verification/organizations',
  '/verification/names',
  '/organization',
  '/organization/verification',
  '/settings',
  '/appointments',
  '/finances',
  '/finances/earnings',
  '/finances/payouts',
  '/rewards',
  '/wsparcie',
  '/kosz',
  '/import',
]);

const ALLOWED_QUERY_PATHS = new Set([
  '/organization?tab=clinics',
  '/organization?tab=invitations',
  '/settings?tab=organization',
  '/settings?tab=organizations',
  '/settings?tab=accessibility',
  '/settings?tab=whats-new',
  '/settings?tab=referrals',
  '/settings?tab=advanced',
]);

function isWhitelistedPortalHref(raw: string): boolean {
  if (ALLOWED_QUERY_PATHS.has(raw) || ALLOWED_PORTAL_PATHS.has(raw)) return true;
  return false;
}

// Dopasowuje [etykieta](/sciezka) albo samą ścieżkę względną (w backtickach lub bez) zaczynającą się od /.
const LINK_TOKEN =
  /\[([^\]\n]+)\]\((\/[a-z0-9/-]+(?:\?tab=[a-z0-9-]+)?)\)|`?((?:\/(?:organization(?:\/verification|\?tab=(?:clinics|invitations))?|settings(?:\?tab=(?:organization|organizations|accessibility|whats-new|referrals|advanced))?|verification(?:\/(?:organizations|names))?|exercises\/tags|finances(?:\/(?:earnings|payouts))?|exercise-sets|exercises|patients|appointments|rewards|wsparcie|kosz|import))(?![a-z0-9/_-]))`?/g;

function splitLinksInSegment(text: string, bold: boolean): ChatTextSpan[] {
  if (!text) return [];
  const result: ChatTextSpan[] = [];
  LINK_TOKEN.lastIndex = 0;
  let last = 0;
  let match: RegExpExecArray | null;

  while ((match = LINK_TOKEN.exec(text)) !== null) {
    const start = match.index;
    const matched = match[0];
    const label = match[1];
    const mdHref = match[2];
    const bareHref = match[3];
    const href = mdHref ?? bareHref;

    if (!href || !isWhitelistedPortalHref(href)) {
      continue;
    }

    // Jeśli goła ścieżka jest bezpośrednio poprzedzona literą/cyfrą/znakiem (np. foo/settings), nie zamieniamy jej na link.
    if (!mdHref && start > 0 && /[a-z0-9.:/]/i.test(text[start - 1])) {
      continue;
    }

    if (start > last) {
      result.push({ text: text.slice(last, start), bold });
    }
    result.push({ text: label ?? href, bold, href });
    last = start + matched.length;
  }

  if (last < text.length) {
    result.push({ text: text.slice(last), bold });
  }
  return result.filter((span) => span.text.length > 0);
}

export function parseInlineSpans(line: string): ChatTextSpan[] {
  if (!line) return [];
  const spans: ChatTextSpan[] = [];
  let cursor = 0;

  while (cursor < line.length) {
    const open = line.indexOf('**', cursor);
    if (open === -1) {
      spans.push(...splitLinksInSegment(line.slice(cursor), false));
      break;
    }
    const close = line.indexOf('**', open + 2);
    if (close === -1) {
      // Niedomknięty znacznik traktujemy jako zwykły tekst (z zachowaniem linków wewnętrznych).
      spans.push(...splitLinksInSegment(line.slice(cursor), false));
      break;
    }
    if (open > cursor) {
      spans.push(...splitLinksInSegment(line.slice(cursor, open), false));
    }
    if (close > open + 2) {
      spans.push(...splitLinksInSegment(line.slice(open + 2, close), true));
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
