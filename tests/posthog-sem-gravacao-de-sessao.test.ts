import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('PostHog: gravação de sessões desligada no código', () => {
  const src = readFileSync('src/providers/PostHogProvider.tsx', 'utf8');
  it('init com disable_session_recording: true (a política de privacidade afirma que a gravação está desativada)', () => {
    expect(src).toMatch(/disable_session_recording:\s+true/);
    expect(src).not.toMatch(/disable_session_recording:\s+false/);
  });
  it('as máscaras continuam, por precaução', () => {
    expect(src).toMatch(/mask_all_text:\s+true/);
    expect(src).toMatch(/maskAllInputs: true/);
  });
});
