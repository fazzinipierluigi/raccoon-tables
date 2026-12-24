import { describe, it, expect } from 'vitest';
import { ListMetrics } from '../../src/core/ListMetrics.js';

describe('ListMetrics', () => {
  it('uses the estimate until a height is measured', () => {
    const m = new ListMetrics(100);
    m.reset(4, () => undefined);
    expect(m.total).toBe(400);
    m.set(1, 50);
    expect([0, 1, 2, 3, 4].map(i => m.top(i))).toEqual([0, 100, 150, 250, 350]);
    expect(m.total).toBe(350);
  });

  it('finds the row at an offset, clamped to the ends', () => {
    const m = new ListMetrics(10);
    m.reset(3, i => [10, 30, 20][i]);
    expect([-5, 0, 9.9, 10, 39, 40, 59, 60, 999].map(y => m.indexAt(y))).toEqual([0, 0, 0, 1, 1, 2, 2, 2, 2]);
  });

  it('refines the estimate from the measured heights on reset', () => {
    const m = new ListMetrics(100);
    m.reset(3, i => (i < 2 ? [40, 60][i] : undefined));
    expect(m.top(3)).toBe(150);
  });

  it('empty list', () => {
    const m = new ListMetrics(100);
    m.reset(0, () => undefined);
    expect(m.total).toBe(0);
    expect(m.indexAt(10)).toBe(0);
  });
});
