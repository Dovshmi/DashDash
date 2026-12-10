// Browser-only PNG rendering. Unlike DOM screenshots, the canvas is sized from
// all data first, so a 17-person team is not cropped at the widget viewport.
const WIDTH = 1440;
const PAD = 48;
const FONT = 'Arial, "Segoe UI", sans-serif';
const MAX_HEIGHT = 14500;
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

function wrapped(ctx, text, maxWidth) {
  const result = [];
  const source = String(text || '').split(/\r?\n/);
  for (const paragraph of source) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    let line = '';
    for (const word of words) {
      const candidate = line ? line + ' ' + word : word;
      if (ctx.measureText(candidate).width <= maxWidth) { line = candidate; continue; }
      if (line) { result.push(line); line = ''; }
      if (ctx.measureText(word).width <= maxWidth) { line = word; continue; }
      // Preserve long addresses/commands rather than clipping them.
      let rest = '';
      for (const character of word) {
        if (rest && ctx.measureText(rest + character).width > maxWidth) {
          result.push(rest);
          rest = '';
        }
        rest += character;
      }
      line = rest;
    }
    if (line) result.push(line);
  }
  return result.length ? result : [''];
}

function description(event) {
  return [
    event.time ? event.time + ' · ' : 'ללא שעה · ',
    event.title || 'פעילות',
    event.details ? ' — ' + event.details : '',
    event.peopleText && event.peopleText !== event.details ? ' · משתתפים: ' + event.peopleText : '',
    event.location ? ' · מיקום: ' + event.location : '',
    event.mismatch ? ' · לא תואם למשמרת' : '',
  ].join('');
}

function text(ctx, value, x, y, color, font, height, maxWidth) {
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.direction = 'rtl';
  wrapped(ctx, value, maxWidth).forEach((line, index) => ctx.fillText(line, x, y + index * height));
}

function prepare(ctx, report, week, source) {
  const blocks = [];
  let y = PAD;
  const push = (type, height, data = {}) => {
    blocks.push({ type, y, height, ...data });
    y += height;
  };
  push('cover', 160, {week, source});
  if (report.warning) {
    ctx.font = '18px ' + FONT;
    push('warning', Math.max(48, wrapped(ctx, report.warning, WIDTH - PAD * 2 - 45).length * 25 + 22), {message:report.warning});
  }
  for (const notice of report.notices || []) {
    ctx.font = '18px ' + FONT;
    push('notice', Math.max(54, wrapped(ctx, notice, WIDTH - PAD * 2 - 42).length * 24 + 22), {message:notice});
  }
  for (const group of report.groups) {
    push('group', 66, {group});
    for (const person of group.rows) {
      push('person', 52, {person});
      for (const slot of person.days.filter((day) => report.days.includes(day.day))) {
        ctx.font = '17px ' + FONT;
        const entries = slot.events.map((event) => ({event, lines:wrapped(ctx, description(event), WIDTH - PAD * 2 - 310)}));
        push('slot', Math.max(60, entries.reduce((n, entry) => n + entry.lines.length * 23 + 5, 12) + 15), {slot,entries});
      }
      push('space', 15);
    }
    push('space', 16);
  }
  push('journalHead', 90);
  for (const day of DAYS.filter((name) => report.days.includes(name))) {
    const events = report.allEvents.filter((event) => event.dayLabel === day);
    if (!events.length) continue;
    push('dayTitle', 45, {day, count:events.length});
    for (const event of events) {
      ctx.font = '17px ' + FONT;
      const lines = wrapped(ctx, description(event), WIDTH - PAD * 2 - 42);
      push('event', Math.max(45, lines.length * 23 + 22), {event, lines});
    }
    push('space', 14);
  }
  push('footer', 60);
  return {blocks, height: y + PAD};
}

export async function downloadShiftReportPng(report, week, source) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('הדפדפן אינו תומך בייצוא תמונה.');
  const {blocks, height} = prepare(ctx, report, week, source);
  if (height > MAX_HEIGHT) {
    throw new Error('הדוח גדול מדי לתמונה אחת (' + report.rows.length + ' עובדים ומשימות). ניתן לסנן צוות או לשמור את הדוח המלא כ-PDF.');
  }
  canvas.height = Math.ceil(height);
  const p = canvas.getContext('2d');
  p.direction = 'rtl';
  p.fillStyle = '#ffffff';
  p.fillRect(0, 0, WIDTH, canvas.height);
  for (const block of blocks) {
    const top = block.y, h = block.height;
    if (block.type === 'cover') {
      p.fillStyle = '#0d4167'; p.fillRect(PAD, top, WIDTH - PAD * 2, h - 14);
      text(p, 'DASHDASH  |  מרכז משמרות', WIDTH - PAD - 24, top + 17, '#a9e2ff', 'bold 21px ' + FONT, 28, 1200);
      text(p, 'סידור עבודה ומשימות · ' + (block.week ? 'שבוע ' + block.week : 'דוח שבועי'), WIDTH - PAD - 24, top + 55, '#ffffff', 'bold 32px ' + FONT, 40, 1250);
      text(p, report.rows.length + ' עובדים   |   ' + report.groups.length + ' צוותים   |   ' + report.assignmentCount + ' שיבוצים   |   ' + report.rawEventCount + ' משימות במקור', WIDTH - PAD - 24, top + 109, '#d1e8f8', '20px ' + FONT, 26, 1250);
    } else if (block.type === 'warning') {
      p.fillStyle = '#fff1db'; p.fillRect(PAD, top + 4, WIDTH - PAD * 2, h - 9);
      text(p, '⚠ ' + block.message, WIDTH - PAD - 12, top + 15, '#85470c', '18px ' + FONT, 25, 1230);
    } else if (block.type === 'notice') {
      p.fillStyle = '#e8f6ff'; p.fillRect(PAD, top + 2, WIDTH - PAD * 2, h - 7);
      text(p, 'חשוב: ' + block.message, WIDTH - PAD - 13, top + 12, '#145b82', '18px ' + FONT, 24, WIDTH - PAD * 2 - 42);
    } else if (block.type === 'group') {
      p.fillStyle = '#e6f3fc'; p.fillRect(PAD, top + 6, WIDTH - PAD * 2, h - 13);
      text(p, 'צוות ' + block.group.manager + '  ·  ' + block.group.rows.length + ' עובדים', WIDTH - PAD - 20, top + 23, '#104673', 'bold 23px ' + FONT, 28, 1250);
    } else if (block.type === 'person') {
      p.fillStyle = '#174c70'; p.fillRect(PAD, top + 1, WIDTH - PAD * 2, h - 5);
      text(p, block.person.employee + (block.person.role ? '  ·  ' + block.person.role : ''), WIDTH - PAD - 15, top + 13, '#ffffff', 'bold 20px ' + FONT, 26, 1250);
    } else if (block.type === 'slot') {
      p.fillStyle = '#f5f9fd'; p.fillRect(PAD, top, WIDTH - PAD * 2, h - 1);
      p.fillStyle = '#d9e4ec'; p.fillRect(PAD + 290, top, 1, h - 1);
      text(p, 'יום ' + block.slot.day, WIDTH - PAD - 15, top + 9, '#174c70', 'bold 17px ' + FONT, 23, 265);
      text(p, block.slot.shift || 'לא שובץ', WIDTH - PAD - 15, top + 29, '#43637e', '16px ' + FONT, 21, 265);
      let lineY = top + 9;
      if (!block.entries.length) {
        text(p, '—', WIDTH - PAD - 318, lineY, '#9aaebc', '17px ' + FONT, 23, 950);
      }
      for (const {event, lines} of block.entries) {
        p.font = '17px ' + FONT; p.fillStyle = event.mismatch ? '#a92536' : '#294d68';
        p.textAlign = 'right'; p.textBaseline = 'top'; p.direction = 'rtl';
        for (const line of lines) { p.fillText(line, WIDTH - PAD - 318, lineY); lineY += 23; }
        lineY += 5;
      }
    } else if (block.type === 'journalHead') {
      p.fillStyle = '#dfeffb'; p.fillRect(PAD, top + 10, WIDTH - PAD * 2, h - 20);
      text(p, 'כל המשימות והפעילויות מהמייל · כולל משימות ללא שיוך אישי', WIDTH - PAD - 16, top + 27, '#103e68', 'bold 23px ' + FONT, 30, 1250);
    } else if (block.type === 'dayTitle') {
      text(p, 'יום ' + block.day + '  ·  ' + block.count + ' פעילויות', WIDTH - PAD - 13, top + 8, '#166087', 'bold 20px ' + FONT, 26, 1250);
    } else if (block.type === 'event') {
      p.fillStyle = '#f1f7fc'; p.fillRect(PAD, top, WIDTH - PAD * 2, h - 4);
      let y = top + 10;
      p.font = '17px ' + FONT; p.fillStyle = '#284a66'; p.textAlign='right'; p.textBaseline='top'; p.direction='rtl';
      for (const line of block.lines) { p.fillText(line, WIDTH - PAD - 16, y); y += 23; }
    } else if (block.type === 'footer') {
      text(p, 'הפקה מקומית בדפדפן · יש לאמת שיבוצים ושעות מול המקור · לא נשלח מידע לשרת', WIDTH - PAD - 12, top + 13, '#758ca3', '16px ' + FONT, 22, 1250);
    }
  }
  const blob = await new Promise((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('יצירת התמונה נכשלה.')), 'image/png'));
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'DashDash-Shift-Report' + (week ? '-Week-' + week : '') + '.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
