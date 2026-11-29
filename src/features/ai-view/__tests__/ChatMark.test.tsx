import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ChatMark } from '../ChatMark';
import { CHAT_MARK_DATA_URI } from '../chatMarkDataUri';

describe('SPEC-076 (pkt 8): ChatMark', () => {
  it('renderuje synchroniczny inline data URI bez opóźnionego /_next/image', () => {
    const { container } = render(<ChatMark className="size-5" />);
    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    expect(img?.getAttribute('src')).toBe(CHAT_MARK_DATA_URI);
    expect(img?.getAttribute('src')?.startsWith('data:image/png;base64,')).toBe(true);
    expect(img?.getAttribute('decoding')).toBe('sync');
  });
});
