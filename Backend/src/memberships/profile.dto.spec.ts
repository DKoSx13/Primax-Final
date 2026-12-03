import { cleanText } from './profile.dto';

describe('profile text normalization', () => {
  it('removes complete tags and control characters, preserving unmatched text', () => {
    expect(cleanText('  Café\u0000 <b>Primax</b> <<other> Sur <sin cierre  '))
      .toBe('Café Primax  Sur <sin cierre');
  });

  it('leaves non-string values for DTO validation', () => {
    expect(cleanText(null)).toBeNull();
    expect(cleanText(42)).toBe(42);
  });
});
