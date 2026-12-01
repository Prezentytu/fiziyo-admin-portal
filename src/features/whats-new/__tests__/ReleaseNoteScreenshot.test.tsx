import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { ReleaseNoteScreenshot } from '../ReleaseNoteScreenshot';

const url = 'https://portal.fiziyo.pl/co-nowego/2026-11-30-rozgrzewka.png';

afterEach(cleanup);

describe('ReleaseNoteScreenshot', () => {
  it('shows the screenshot', () => {
    render(<ReleaseNoteScreenshot url={url} alt="Rozgrzewka" testId="shot" />);
    expect(screen.getByTestId('shot').getAttribute('src')).toBe(url);
  });

  it('hides the screenshot when the image cannot be loaded', () => {
    render(<ReleaseNoteScreenshot url={url} alt="Rozgrzewka" testId="shot" />);
    fireEvent.error(screen.getByTestId('shot'));
    expect(screen.queryByTestId('shot')).toBeNull();
  });
});
