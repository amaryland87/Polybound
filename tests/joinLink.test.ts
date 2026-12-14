import { describe, expect, it } from 'vitest';
import { joinCodeFromUrl } from '../utils/online';

describe('joinCodeFromUrl', () => {
  it('reads the room code from an invite link', () => {
    expect(joinCodeFromUrl('https://sometimesfunctional.com/polybound/?join=ab2cd')).toBe('AB2CD');
  });
  it('ignores links without a whole code', () => {
    expect(joinCodeFromUrl('https://sometimesfunctional.com/polybound/')).toBe('');
    expect(joinCodeFromUrl('https://sometimesfunctional.com/polybound/?join=AB')).toBe('');
    expect(joinCodeFromUrl('not a url')).toBe('');
  });
});
