import { DAY_NAMES, cleanText, getScheduleEntries } from './work-schedule-parser.js';
import { buildScheduleGrid, scheduleCellKind } from './schedule-grid.js';
import { activitiesForCell } from './schedule-mail-parser.js';

const norm = (value) => cleanText(String(value || '')).toLocaleLowerCase();
const minutes = (hour, minute) => Number(hour) * 60 + Number(minute);

export function timeRange(value) {
  const match = String(value || '').match(/(?:^|[^\d])([01]?\d|2[0-3]):([0-5]\d)\s*[-–—]\s*([01]?\d|2[0-3]):([0-5]\d)(?:$|[^\d])/);
  if (!match) return null;
  return [minutes(match[1], match[2]), minutes(match[3], match[4])];
}

export function outsideShift(shift, activityTime) {
  const activity = timeRange(activityTime);
  if (!activity) return false;
  const kind = scheduleCellKind(shift);
  if (kind === 'off') return true;
  if (kind !== 'shift') return false;
  const interval = timeRange(shift);
  if (!interval) return false;
  let [start, end] = interval;
  if (end <= start) end += 1440;
  let [eventStart, eventEnd] = activity;
  if (eventEnd <= eventStart) eventEnd += 1440;
  if (end > 1440 && eventStart < start) {
    eventStart += 1440;
    eventEnd += 1440;
  }
  return eventStart < start || eventEnd > end;
}

function eventOrder(a, b) {
  const getStart = (event) => {
    const match = String(event.time || '').match(/([01]?\d|2[0-3]):([0-5]\d)/);
    return match ? minutes(match[1], match[2]) : 9999;
  };
  return getStart(a) - getStart(b);
}

function calendarEmployees(sheet, mapping) {
  const grid = buildScheduleGrid(sheet, mapping);
  if (!grid) return [];
  const dayColumns = grid.columns.filter((column) => column.day);
  return grid.rows.filter((row) => cleanText(row.employee)).map((row) => ({
    id: String(row.number),
    employee: cleanText(row.employee),
    manager: cleanText(row.manager),
    role: cleanText(row.role),
    days: DAY_NAMES.map((day) => {
      const column = dayColumns.find((entry) => entry.day === day);
      return { day, label: column?.header || day, shift: cleanText(column ? row.cells[column.index] : '') };
    }),
  }));
}

function tabularEmployees(sheet, mapping) {
  const entries = getScheduleEntries(sheet, mapping);
  const map = new Map();
  for (const entry of entries) {
    if (!cleanText(entry.employee)) continue;
    const key = [entry.employee, entry.manager].join('\u0001');
    if (!map.has(key)) {
      map.set(key, {
        id: String(map.size + 1),
        employee: cleanText(entry.employee), manager: cleanText(entry.manager), role: '',
        days: DAY_NAMES.map((day) => ({ day, label: day, shift: '' })),
      });
    }
    const day = map.get(key).days.find((item) => item.day === entry.day);
    if (day) day.shift = [day.shift, cleanText(entry.shift)].filter(Boolean).join(' / ');
  }
  return [...map.values()];
}

// Build the report from the same parsed Excel and email inputs as the existing
// weekly table. Never assign tasks to a person without an exact full-name match.
export function buildShiftReport({ sheet, mapping, mail, mailWeek, manager = '', employee = '', role = '', day = '', query = '' }) {
  if (!sheet || !['calendar', 'table'].includes(mapping?.type)) return null;
  const original = mapping.type === 'calendar' ? calendarEmployees(sheet, mapping) : tabularEmployees(sheet, mapping);
  const safeMail = mail && mailWeek?.state !== 'mismatch' ? mail : null;
  const rows = original.map((person) => {
    let activityCount = 0;
    let mismatches = 0;
    const days = person.days.map((slot, index) => {
      const events = safeMail ? activitiesForCell(safeMail, person.employee, index, mailWeek?.state).personal
        .slice().sort(eventOrder).map((event) => {
          const mismatch = outsideShift(slot.shift, event.time);
          if (mismatch) mismatches += 1;
          return { ...event, mismatch };
        }) : [];
      activityCount += events.length;
      return { ...slot, events };
    });
    return { ...person, days, activityCount, mismatches };
  }).filter((row) => (
    (!manager || row.manager === manager) &&
    (!employee || row.employee === employee) &&
    (!role || row.role === role) &&
    (!query || norm([row.employee, row.manager, row.role, ...row.days.flatMap((slot) => [
      slot.shift, ...slot.events.flatMap((event) => [event.title, event.time, event.details, event.peopleText]),
    ])].join(' ')).includes(norm(query)))
  ));
  const groups = [];
  for (const row of rows) {
    const name = row.manager || 'ללא מנהל צוות';
    let group = groups.find((item) => item.manager === name);
    if (!group) { group = { manager: name, rows: [] }; groups.push(group); }
    group.rows.push(row);
  }
  const allEvents = (mail?.events || []).filter((event) => (
    (!day || event.dayLabel === day) &&
    (!query || norm([event.title, event.category, event.details, event.peopleText, event.time].join(' ')).includes(norm(query)))
  )).slice().sort((a, b) => a.day - b.day || eventOrder(a, b));
  return {
    rows, groups, days: DAY_NAMES.filter((name) => !day || name === day),
    allEvents, notices: mail?.notices || [], rawEventCount: mail?.events?.length || 0,
    mismatchCount: rows.reduce((sum, row) => sum + row.mismatches, 0),
    assignmentCount: rows.reduce((sum, row) => sum + row.activityCount, 0),
    totalEmployees: original.length,
    matched: mailWeek?.state === 'matched',
    warning: mailWeek?.state === 'mismatch' || mailWeek?.state === 'unverified' ? mailWeek.message : '',
  };
}
