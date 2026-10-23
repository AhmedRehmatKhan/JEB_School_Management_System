import { describe, expect, it } from 'vitest';
import {
  deriveAuthEmail,
  formatCurrency,
  getClassLevelLabel,
  isValidClassLevel,
  isValidUsername,
  normalizeUsername,
  parseCurrency,
} from './index';

describe('deriveAuthEmail', () => {
  it('derives a synthetic email from a valid username', () => {
    expect(deriveAuthEmail('ahmad.khan')).toBe('ahmad.khan@jeb.internal');
  });

  it('lowercases and trims the username', () => {
    expect(deriveAuthEmail('  Ahmad.Khan  ')).toBe('ahmad.khan@jeb.internal');
  });

  it('throws for invalid usernames', () => {
    expect(() => deriveAuthEmail('ab')).toThrow();
    expect(() => deriveAuthEmail('UPPER CASE')).toThrow();
    expect(() => deriveAuthEmail('user@email')).toThrow();
  });
});

describe('normalizeUsername', () => {
  it('lowercases and trims', () => {
    expect(normalizeUsername('  John.Doe ')).toBe('john.doe');
  });
});

describe('isValidUsername', () => {
  it('accepts valid usernames', () => {
    expect(isValidUsername('abc')).toBe(true);
    expect(isValidUsername('ahmad.khan_1-2')).toBe(true);
  });

  it('rejects invalid usernames', () => {
    expect(isValidUsername('ab')).toBe(false);
    expect(isValidUsername('-abc')).toBe(false);
    expect(isValidUsername('has space')).toBe(false);
    expect(isValidUsername('a'.repeat(31))).toBe(false);
  });
});

describe('class levels', () => {
  it('labels levels', () => {
    expect(getClassLevelLabel(5)).toBe('Class 5');
  });

  it('validates levels 1-10', () => {
    expect(isValidClassLevel(1)).toBe(true);
    expect(isValidClassLevel(10)).toBe(true);
    expect(isValidClassLevel(0)).toBe(false);
    expect(isValidClassLevel(11)).toBe(false);
  });
});

describe('currency helpers', () => {
  it('formats paisa amounts as PKR', () => {
    const formatted = formatCurrency(150050);
    expect(formatted).toContain('1,500.50');
  });

  it('parses formatted input into minor units', () => {
    expect(parseCurrency('1,500.50')).toBe(150050);
    expect(parseCurrency('Rs 2,000')).toBe(200000);
    expect(parseCurrency('invalid')).toBe(0);
  });
});
