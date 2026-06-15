import {
  formatCurrency,
  formatDate,
  formatDateTime,
  daysUntilExpiry,
  expiryStatus,
} from '../../utils/formatters';

describe('formatCurrency', () => {
  it('formats a positive amount without throwing', () => {
    expect(() => formatCurrency(1000)).not.toThrow();
    const result = formatCurrency(1000);
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('formats zero without crashing', () => {
    expect(() => formatCurrency(0)).not.toThrow();
  });

  it('handles null/undefined by using 0 (no throw)', () => {
    expect(() => formatCurrency(null)).not.toThrow();
    expect(() => formatCurrency(undefined)).not.toThrow();
  });
});

describe('formatDate', () => {
  it('returns em-dash for falsy input', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate('')).toBe('—');
    expect(formatDate(undefined)).toBe('—');
  });

  it('formats a valid date string', () => {
    const result = formatDate('2026-06-14');
    expect(result).toMatch(/\d{2}/);   // has day digits
    expect(result).toMatch(/2026/);    // has year
  });
});

describe('formatDateTime', () => {
  it('returns em-dash for falsy input', () => {
    expect(formatDateTime(null)).toBe('—');
  });

  it('formats a valid datetime string', () => {
    const result = formatDateTime('2026-06-14T10:30:00');
    expect(result).toMatch(/2026/);
  });
});

describe('daysUntilExpiry', () => {
  it('returns negative number for past date', () => {
    const past = new Date(Date.now() - 10 * 86400000).toISOString();
    expect(daysUntilExpiry(past)).toBeLessThan(0);
  });

  it('returns positive number for future date', () => {
    const future = new Date(Date.now() + 60 * 86400000).toISOString();
    expect(daysUntilExpiry(future)).toBeGreaterThan(0);
  });
});

describe('expiryStatus', () => {
  it('returns "expired" for past date', () => {
    const past = new Date(Date.now() - 5 * 86400000).toISOString();
    expect(expiryStatus(past)).toBe('expired');
  });

  it('returns "critical" for <=30 days', () => {
    const soon = new Date(Date.now() + 15 * 86400000).toISOString();
    expect(expiryStatus(soon)).toBe('critical');
  });

  it('returns "warning" for <=90 days', () => {
    const warn = new Date(Date.now() + 60 * 86400000).toISOString();
    expect(expiryStatus(warn)).toBe('warning');
  });

  it('returns "ok" for >90 days', () => {
    const ok = new Date(Date.now() + 120 * 86400000).toISOString();
    expect(expiryStatus(ok)).toBe('ok');
  });
});
