import { describe, it, expect } from 'vitest';
import { getLocale, type RaccoonLocale } from '../../src/utils/i18n.js';

const en = getLocale('en');
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe('i18n: every bundled locale is complete', () => {
  it.each(['it', 'es', 'fr', 'de'])('%s', (code) => {
    const loc = getLocale(code);
    expect(loc).not.toBe(en);
    expect(Object.keys(loc).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as Array<keyof RaccoonLocale>) {
      expect(loc[key].trim(), key).not.toBe('');
      expect(placeholders(loc[key]), key).toEqual(placeholders(en[key]));
    }
  });
});
