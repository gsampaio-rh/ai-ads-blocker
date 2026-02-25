import { relativeTime, escapeHtml, hashCode } from '../utils';

describe('relativeTime', () => {
  it("returns 'now' for timestamps < 5s ago", () => {
    const ts = Date.now() - 2000;
    expect(relativeTime(ts)).toBe('now');
  });

  it("returns '30s' for 30s ago", () => {
    const ts = Date.now() - 30 * 1000;
    expect(relativeTime(ts)).toBe('30s');
  });

  it('returns minutes format', () => {
    const ts = Date.now() - 5 * 60 * 1000;
    expect(relativeTime(ts)).toBe('5m');
  });

  it('returns hours format', () => {
    const ts = Date.now() - 2 * 60 * 60 * 1000;
    expect(relativeTime(ts)).toBe('2h');
  });

  it('returns days format', () => {
    const ts = Date.now() - 3 * 24 * 60 * 60 * 1000;
    expect(relativeTime(ts)).toBe('3d');
  });
});

describe('hashCode', () => {
  it('returns consistent results for the same input', () => {
    const str = 'hello world';
    expect(hashCode(str)).toBe(hashCode(str));
  });

  it('handles empty string', () => {
    const result = hashCode('');
    expect(typeof result).toBe('string');
    expect(result).toBe('0');
  });
});

describe('escapeHtml', () => {
  it('escapes <', () => {
    expect(escapeHtml('<script>')).toBe('&lt;script&gt;');
  });

  it('escapes >', () => {
    expect(escapeHtml('>')).toBe('&gt;');
  });

  it('escapes &', () => {
    expect(escapeHtml('a & b')).toBe('a &amp; b');
  });

  it('escapes "', () => {
    expect(escapeHtml('"quoted"')).toBe('&quot;quoted&quot;');
  });
});
