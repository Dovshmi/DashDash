import { useEffect, useMemo, useRef, useState } from 'react';
import { buildShiftReport } from './shift-report-data.js';
import { downloadShiftReportPng } from './shift-report-image.js';
import { cleanText } from './work-schedule-parser.js';
import './shift-center-report.css';

const unique = (values) => [...new Set(values.map(cleanText).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'he'));
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

function SourceEvent({ event, compact = false }) {
  return <div className={'shift-report-event' + (compact ? ' shift-report-event-compact' : '') + (event.mismatch ? ' shift-report-event-mismatch' : '')}>
    <div className="shift-report-event-heading">
      <strong>{event.title}</strong>
      <span className="shift-report-time" dir="ltr">{event.time || 'ללא שעה'}</span>
    </div>
    {!compact && <small>{event.category || 'פעילות'} · {event.source || 'מייל'}</small>}
    {event.details && <p>{event.details}</p>}
    {event.peopleText && event.peopleText !== event.details && <p>שיבוץ / משתתפים: {event.peopleText}</p>}
    {event.location && <p>מיקום: {event.location}</p>}
    {event.mismatch && <b className="shift-report-deviation">לא תואם למשמרת · יש לבדוק מול המקור</b>}
  </div>;
}

function ReportContent({ model, week, source }) {
  const visibleDays = model.days;
  return <article className="shift-report-paper" dir="rtl" aria-label="דוח משמרות ומשימות מלא">
    <header className="shift-report-cover">
      <p className="shift-report-eyebrow">DASHDASH · SHIFT CENTER</p>
      <h2>סידור עבודה ומשימות</h2>
      <p>דוח שבועי מפורט · {week ? 'שבוע ' + week : 'השבוע שנטען'} · {source}</p>
      <div className="shift-report-stats">
        <div><strong>{model.rows.length}</strong><span>עובדים מוצגים</span></div>
        <div><strong>{model.groups.length}</strong><span>צוותים מוצגים</span></div>
        <div><strong>{model.assignmentCount}</strong><span>פעילויות משויכות</span></div>
        <div><strong>{model.rawEventCount}</strong><span>משימות במקור</span></div>
      </div>
    </header>
    {model.warning && <p className="shift-report-warning">⚠ {model.warning}{!model.matched ? ' פרטי הפעילות מוצגים לעיון, ויש לאמת את השבוע והשיוכים.' : ''}</p>}
    {model.mismatchCount > 0 && <p className="shift-report-warning">⚠ זוהו {model.mismatchCount} שיבוצים שבהם שעות פעילות משויכת אינן תואמות לשעות המשמרת. בדקו מול המקור.</p>}
    {model.notices.length > 0 && <section className="shift-report-notices"><h3>הודעות ודגשים חשובים</h3>{model.notices.map((notice, index) => <p key={index}>{notice}</p>)}</section>}
    {!model.rows.length && <p className="shift-report-empty">לא נמצאו עובדים התואמים לסינון. אפשר לנקות את המסננים.</p>}
    {model.groups.map((group) => <section className="shift-report-group" key={group.manager}>
      <div className="shift-report-team-title">
        <h3>צוות {group.manager}</h3>
        <span>{group.rows.length} עובדים · {group.rows.reduce((count, row) => count + row.activityCount, 0)} פעילויות משויכות</span>
      </div>
      <div className="shift-report-table-scroll" role="region" tabIndex={0} aria-label={'טבלת המשמרות של צוות '+group.manager}>
        <table className="shift-report-table">
          <thead><tr><th className="shift-report-person-col">עובד / תפקיד</th>
            {visibleDays.map((day) => <th key={day}>{group.rows[0]?.days.find((slot) => slot.day === day)?.label || day}</th>)}
          </tr></thead>
          <tbody>{group.rows.map((row) => <tr key={row.id}>
            <th scope="row" className="shift-report-person-cell">
              <strong>{row.employee}</strong>
              {row.role && <span>{row.role}</span>}
            </th>
            {row.days.filter((slot) => visibleDays.includes(slot.day)).map((slot) => <td key={slot.day}>
              <div className={'shift-report-shift ' + (!slot.shift ? 'shift-report-no-shift' : '')}>{slot.shift || 'לא שובץ'}</div>
              {slot.events.length > 0 && <div className="shift-report-person-events">
                {slot.events.map((event) => <SourceEvent compact event={event} key={event.id}/>)}
              </div>}
            </td>)}
          </tr>)}</tbody>
        </table>
      </div>
    </section>)}
    <section className="shift-report-source-section">
      <div className="shift-report-team-title">
        <h3>יומן המשימות והפעילויות מהמייל</h3>
        <span>{model.allEvents.length} פעילויות מוצגות</span>
      </div>
      <p className="shift-report-caveat">כאן מופיעות כל הפעילויות שזוהו במקור, גם אם לא ניתן לשייך אותן לעובד. סינון לפי צוות אינו משנה את יומן המקור, כדי שלא יוסתרו משימות; סינון יום וחיפוש כן חלים עליו.</p>
      {!model.rawEventCount && <p className="shift-report-empty">כדי להציג משימות, הדרכות ותורנויות לצד המשמרות יש להוסיף PDF, HTML או תוכן מייל. הטבלה השבועית זמינה גם ללא קובץ נוסף.</p>}
      {model.rawEventCount > 0 && model.allEvents.length === 0 && <p className="shift-report-empty">לא נמצאו פעילויות התואמות לחיפוש או ליום שנבחר.</p>}
      {DAYS.filter((day) => visibleDays.includes(day)).map((day, index) => {
        const events = model.allEvents.filter((event) => event.dayLabel === day);
        if (!events.length) return null;
        return <section className="shift-report-day-section" key={day}>
          <h4>יום {day} <span>{events.length} פעילויות</span></h4>
          <div className="shift-report-source-grid">
            {events.map((event) => <SourceEvent event={event} key={event.id + '-' + index}/>)}
          </div>
        </section>;
      })}
    </section>
    <footer className="shift-report-footer">מקור: Excel + מידע מהמייל שהועלו בדפדפן בלבד. שיוכים אישיים מוצגים רק כאשר השם המלא נמצא במקור. יש לאמת פעילויות, שעות ושיבוצים מול הקבצים המקוריים.</footer>
  </article>;
}

export default function ShiftCenterReport({ sheet, mapping, mail, mailWeek, week, query }) {
  const [manager, setManager] = useState('');
  const [employee, setEmployee] = useState('');
  const [role, setRole] = useState('');
  const [day, setDay] = useState('');
  const paperRef = useRef(null);
  const [exportError, setExportError] = useState('');
  const [exporting, setExporting] = useState(false);
  useEffect(() => { setManager(''); setEmployee(''); setRole(''); setDay(''); }, [sheet]);
  const base = useMemo(() => buildShiftReport({ sheet, mapping, mail, mailWeek }), [sheet, mapping, mail, mailWeek]);
  const report = useMemo(() => buildShiftReport({ sheet, mapping, mail, mailWeek, manager, employee, role, day, query }), [sheet, mapping, mail, mailWeek, manager, employee, role, day, query]);
  if (!report || !base) return <p className="schedule-warning">יש לבחור גיליון משמרות מזוהה כדי להציג דוח מפורט.</p>;

  function printReport() {
    const element = paperRef.current;
    if (!element) return;
    const popup = window.open('', '_blank');
    if (!popup) { window.alert('הדפדפן חסם את חלון ההדפסה. יש לאפשר חלונות קופצים עבור DashDash.'); return; }
    popup.opener = null;
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')).map((node) => {
      if (node.tagName === 'LINK') return '<link rel="stylesheet" href="' + node.href + '">';
      return node.outerHTML;
    }).join('');
    popup.document.open();
    popup.document.write('<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><base href="' + location.href + '"><title>דוח משמרות - DashDash</title>' + styles + '<style>@page{size:A4 landscape;margin:10mm}html,body{margin:0!important;padding:0!important;background:white!important;color:#172c46!important} .shift-report-paper{box-shadow:none!important;border:0!important;max-width:none!important;margin:0!important}.shift-report-table-scroll{overflow:visible!important}.shift-report-group,.shift-report-day-section,.shift-report-event{break-inside:avoid;page-break-inside:avoid}.shift-report-source-section{break-before:auto}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>' + element.outerHTML + '</body></html>');
    popup.document.close();
    let started = false;
    const runPrint = () => { if (started || popup.closed) return; started = true; popup.focus(); popup.print(); };
    popup.addEventListener('load', runPrint, { once: true });
    // about:blank does not fire load consistently after document.write.
    popup.setTimeout(runPrint, 600);
  }
  async function saveImage() {
    setExportError(''); setExporting(true);
    try { await downloadShiftReportPng(report, week, sheet.name); }
    catch (error) { setExportError(error?.message || 'ייצוא התמונה נכשל.'); }
    finally { setExporting(false); }
  }
  return <div className="shift-report" dir="rtl">
    <div className="shift-report-actions">
      <div><b>דוח מרכז משמרות</b><small>תצוגת PDF מקצועית · כל העובדים והמשימות · ללא חיתוך של צוותים גדולים</small></div>
      <div className="shift-report-buttons"><button type="button" className="shift-report-print" onClick={printReport}>⎙ הדפס / שמור כ-PDF</button><button type="button" className="shift-report-print shift-report-image" onClick={saveImage} disabled={exporting}>{exporting ? 'מכין תמונה...' : '▧ הורד תמונה מלאה (PNG)'}</button></div>
    </div>
    <div className="shift-report-filters">
      <label>מנהל צוות<select value={manager} onChange={(e) => setManager(e.target.value)}><option value="">כל המנהלים</option>{unique(base.rows.map((row) => row.manager)).map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
      <label>עובד<select value={employee} onChange={(e) => setEmployee(e.target.value)}><option value="">כל העובדים</option>{unique(base.rows.map((row) => row.employee)).map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
      <label>תפקיד / סקיל<select value={role} onChange={(e) => setRole(e.target.value)}><option value="">כל התפקידים</option>{unique(base.rows.map((row) => row.role)).map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
      <label>יום<select value={day} onChange={(e) => setDay(e.target.value)}><option value="">כל השבוע</option>{DAYS.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
      <button type="button" className="shift-report-clear" onClick={() => {setManager('');setEmployee('');setRole('');setDay('');}} disabled={!manager&&!employee&&!role&&!day}>נקה מסננים</button>
    </div>
    {exportError && <p className="schedule-warning" role="alert">⚠ {exportError}</p>}
    <p className="shift-report-help">מוצגים {report.rows.length} מתוך {base.totalEmployees} עובדים. ניתן לגלול את טבלת המשמרות לרוחב, להוריד תמונה אחת, או לשמור PDF רב-עמודי שמכיל את כל השורות.</p>
    <div ref={paperRef}><ReportContent model={report} week={week} source={sheet.name}/></div>
  </div>;
}
