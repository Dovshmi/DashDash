import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readScheduleClipboard } from '../src/schedule-clipboard.js';
import { guessMapping } from '../src/work-schedule-parser.js';
import { buildShiftReport, outsideShift, timeRange } from '../src/shift-report-data.js';
import ShiftCenterReport from '../src/ShiftCenterReport.jsx';

const labels = ['יום א','יום ב','יום ג','יום ד','יום ה','יום ו','שבת'];
const source = [
  ['מנהל צוות','סקיל','שם',...labels].join('\t'),
  ...Array.from({ length: 17 }, (_, i) => [
    'שרית','מוקד IP','עובד מספר ' + (i + 1),
    '08:00 - 16:00','08:00 - 16:00','חופש','08:00 - 16:00','08:00 - 16:00','Day Off','Day Off',
  ].join('\t')),
  ['מנהל אחר','SOC','עובדת נוספת','08:00 - 16:00','','','','','',''].join('\t'),
].join('\n');
const excel = readScheduleClipboard(source);
const sheet = excel.sheets[0];
const mapping = guessMapping(sheet);
const mail = {
  events: [
    { id: '1', day: 0, dayLabel: 'ראשון', time: '17:00-18:00', title: 'הדרכה מאוחרת', category: 'הדרכה', details: 'נוכחות של עובד מספר 1', peopleText: 'עובד מספר 1', source: 'מייל' },
    { id: '2', day: 0, dayLabel: 'ראשון', time: '09:00-10:00', title: 'תדרוך בוקר', category: 'הדרכה', details: 'עובד מספר 1', peopleText: 'עובד מספר 1', source: 'מייל' },
    { id: '3', day: 1, dayLabel: 'שני', time: '13:00-14:00', title: 'משימה לא משויכת', category: 'פעילות', details: 'מידע כללי', peopleText: '', source: 'מייל' },
  ],
  notices: [],
};

describe('full RTL Shift Center report', () => {
  it('keeps every employee in a large team without clipping or paging', () => {
    expect(mapping.type).toBe('calendar');
    const report = buildShiftReport({ sheet, mapping, mail, mailWeek: { state: 'matched' }, manager: 'שרית' });
    expect(report.rows).toHaveLength(17);
    expect(report.groups).toHaveLength(1);
    expect(report.groups[0].rows).toHaveLength(17);
    expect(report.rows[16].employee).toBe('עובד מספר 17');
    expect(report.rows[0].days).toHaveLength(7);
  });

  it('keeps every parsed activity, including unassigned events', () => {
    const report = buildShiftReport({ sheet, mapping, mail, mailWeek: { state: 'matched' } });
    expect(report.rawEventCount).toBe(3);
    expect(report.allEvents).toHaveLength(3);
    expect(report.rows[0].days[0].events.map((event) => event.title))
      .toEqual(['תדרוך בוקר', 'הדרכה מאוחרת']);
    expect(report.rows[0].days[0].events.map((event) => event.mismatch)).toEqual([false, true]);
    expect(report.assignmentCount).toBe(2);
    expect(report.mismatchCount).toBe(1);
    expect(report.allEvents[2].title).toBe('משימה לא משויכת');
  });

  it('does not assign tasks if source weeks contradict', () => {
    const report = buildShiftReport({ sheet, mapping, mail, mailWeek: { state: 'mismatch', message: 'שבועות שונים' } });
    expect(report.assignmentCount).toBe(0);
    expect(report.allEvents).toHaveLength(3);
    expect(report.warning).toBe('שבועות שונים');
  });

  it('supports team, employee, role, day and free-text filters without dropping team rows', () => {
    const report = buildShiftReport({ sheet, mapping, mail, mailWeek: { state: 'matched' }, manager: 'שרית', employee: 'עובד מספר 17', role: 'מוקד IP', day: 'שני' });
    expect(report.rows).toHaveLength(1);
    expect(report.days).toEqual(['שני']);
    expect(report.allEvents).toHaveLength(1);
    expect(buildShiftReport({ sheet, mapping, mail, mailWeek: { state: 'matched' }, query: 'הדרכה מאוחרת' }).rows).toHaveLength(1);
  });

  it('flags only provable out-of-shift times including overnight shifts', () => {
    expect(timeRange('08:00-16:00')).toEqual([480, 960]);
    expect(outsideShift('08:00-16:00', '15:00-17:00')).toBe(true);
    expect(outsideShift('08:00-16:00', '09:00-10:00')).toBe(false);
    expect(outsideShift('Day Off', '09:00-10:00')).toBe(true);
    expect(outsideShift('23:00-07:00', '01:00-02:00')).toBe(false);
    expect(outsideShift('23:00-07:00', '12:00-13:00')).toBe(true);
    expect(outsideShift('08:00-16:00', 'ללא שעה')).toBe(false);
  });

  it('renders every name and full event details in the print-style report', () => {
    const html = renderToStaticMarkup(<ShiftCenterReport sheet={sheet} mapping={mapping} mail={mail} mailWeek={{ state: 'matched' }} week={47} query=""/>);
    expect(html).toContain('עובד מספר 17');
    expect(html).toContain('משימה לא משויכת');
    expect(html).toContain('הדרכה מאוחרת');
    expect(html).toContain('לא תואם למשמרת');
    expect(html).toContain('הדפס / שמור כ-PDF');
  });
});
