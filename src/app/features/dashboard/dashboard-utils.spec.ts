import { describe, expect, it } from 'vitest';
import { HeatmapDayCell } from '../../core/services/study-store.service';
import { getTimeGreeting, groupHeatmapWeeks } from './dashboard-utils';

describe('dashboard-utils', () => {
  it('picks morning, afternoon, and evening greetings by hour', () => {
    expect(getTimeGreeting(new Date(2026, 0, 1, 8, 0))).toBe('Good morning');
    expect(getTimeGreeting(new Date(2026, 0, 1, 14, 0))).toBe('Good afternoon');
    expect(getTimeGreeting(new Date(2026, 0, 1, 20, 0))).toBe('Good evening');
  });

  it('groups 84 heatmap days into 12 columns of 7', () => {
    const days: HeatmapDayCell[] = Array.from({ length: 84 }, (_, idx) => ({
      date: `2026-01-${String((idx % 28) + 1).padStart(2, '0')}`,
      label: `Day ${idx + 1}`,
      count: idx % 3,
      level: ((idx % 5) as 0 | 1 | 2 | 3 | 4),
    }));
    const weeks = groupHeatmapWeeks(days);
    expect(weeks.length).toBe(12);
    expect(weeks[0].cells.length).toBe(7);
    expect(weeks[11].cells[6].label).toBe('Day 84');
  });
});
