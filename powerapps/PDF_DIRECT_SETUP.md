# DashDash V9 — יצירת PDF והורדה מתוך Power Apps

## מה מוכן ומה נדרש

הגרסה DashDash_ShiftCenter_V9_DirectPDF.yaml כוללת כפתור "הורד PDF מלא", חיווי עבודה, מניעת לחיצה כפולה וקישור לפתיחת הקובץ האחרון. היא שולחת את כל העובדים שעומדים בסינון, לא רק שורות גלויות בגלילה. מנגנוני Excel, Outlook ועיצוב הטבלה נשארו מ-V8.

לפני הדבקת V9 יש ליצור ולחבר Flow בשם DashDashCreatePDF בסביבת Power Platform הארגונית. זהו חיבור תלוי סביבה, חשבון, ספרייה והרשאות, שאינו ניתן להגדרה מתוך YAML. V8 נשאר זמין ללא שינוי. לא נדרשת תוכנה מקומית או העתקה ידנית בשימוש השוטף לאחר החיבור.

## 1. הגדרת Flow (פעם אחת)

פתח https://make.powerautomate.com ובחר את אותה Environment של האפליקציה. Create → Instant cloud flow → Power Apps (V2). שם: DashDashCreatePDF.

הוסף שני Text inputs ל-trigger בסדר הבא: filename, reportHtml. בחר ערכים באמצעות Dynamic content; אין להניח שהמפתחות הפנימיים של ה-trigger זהים לשם התצוגה.

הוסף את הפעולות בסדר זה:

| פעולה | הגדרה |
|---|---|
| Compose, שנה שם ל-FileName | Dynamic content: filename |
| Compose, שנה שם ל-SiteUrl | כתובת האתר הארגוני המאושר ללא / בסוף |
| Compose, שנה שם ל-FolderPath | הנתיב היחסי לשרת של תיקיית PDF מאושרת, ללא / בסוף. למשל /sites/YourSite/Shared Documents/DashDash |
| OneDrive for Business – Create file | תיקייה זמנית מאושרת. File name: concat(outputs('FileName'), '.html'). File content: reportHtml |
| Delay (רק אם נדרש) | אם ההמרה מחזירה resource not found, נסה מספר שניות והגדר retry |
| OneDrive for Business – Convert file | File: Id משלב Create file; Target type: PDF |
| SharePoint – Create file | Site Address: האתר המאושר; Folder Path: בחר אותה תיקייה שמשמשת ב-FolderPath (באמצעות בורר התיקיות); File Name: concat(outputs('FileName'), '.pdf'); File Content: File content מההמרה |
| SharePoint – Get file properties | אותו Site ואותה ספרייה; Id: ItemId משלב SharePoint Create file |
| Respond to a Power App or flow | שני Text outputs: fileurl ו-downloadurl |

ל-fileurl בחר Link to item מהפעולה Get file properties.

ל-downloadurl השתמש בביטוי הבא (Expression):
```
concat(outputs('SiteUrl'), '/_layouts/15/download.aspx?SourceUrl=', uriComponent(concat(outputs('FolderPath'), '/', outputs('FileName'), '.pdf')))
```
ודא שהנתיב FolderPath מדויק: זהו הנתיב היחסי לשרת של התיקייה, לא שם תצוגה של ספריית SharePoint בלבד. SiteUrl ו-FolderPath הם ערכים שמגדירים פעם אחת, לא כתובות ציבוריות ולא קישור אנונימי.

הוסף מחיקת קובץ ה-HTML הזמני לפי Id של OneDrive Create file. ניתן לבצע אותה לפני התגובה עם Run after מתאים כך שכשל בניקוי לא ימנע החזרת קובץ שכבר נוצר; הגדר גם ניקוי במקרה כשל בהמרה. אין למחוק את ה-PDF לפני שהמשתמש הספיק להוריד אותו. מדיניות שמירה וניקוי של קבצים והיסטוריית ריצות תיקבע לפי הארגון. השתמש ב-Secure inputs/outputs כאשר הארגון מאפשר והמידע רגיש.

חשוב: חבר חשבונות ארגוניים מאושרים בלבד. הגדר Run-only users והרשאות ספרייה כך שכל משתמש יוכל לגשת רק לנתונים ולקבצים שהוא מורשה לראות. אל תשתמש בקישור Anyone או בהרחבת הרשאות כללית. אישור מנהל עשוי להידרש.

## 2. חיבור האפליקציה

שמור את ה-Flow. פתח את האפליקציה הקיימת, גבה אותה, ובצד שמאל Power Automate → Add flow → DashDashCreatePDF. ודא שהשם בנוסחה הוא בדיוק DashDashCreatePDF, ושני הקלטים ושני הפלטים קיימים. אם ה-Flow השתנה, Refresh או הסר והוסף מחדש לפני ההדבקה.

אפשרות א (מומלצת לשמירת האפליקציה הקיימת): בחר את כפתור הייצוא הקיים, ושנה את OnSelect לקוד מתוך DashDash_CreatePDF_OnSelect.txt. שנה את Text ל- "הורד PDF מלא". לצורך חיווי עבודה ניתן לשנות Text ל- If(Coalesce(ddPdfBusy,false),"מפיק PDF...","הורד PDF מלא") ואת DisplayMode ל- If(Coalesce(ddPdfBusy,false),DisplayMode.Disabled,DisplayMode.Edit). פתח PDF אחרון באמצעות כפתור נוסף עם OnSelect: Launch(Coalesce(ddPdfViewUrl,ddPdfDownloadUrl)).

אפשרות ב: לאחר חיבור ה-Flow, החלף את קבוצת DashDashShiftCenter ב-YAML המלא V9. כפתורי ההורדה והפתיחה האחרונה כבר כלולים.

## 3. בדיקות בסביבה הארגונית

התחל עם נתונים פיקטיביים. בדוק עובד אחד, מנהל אחד וכל 61 העובדים; בדוק מספר שורות, צבעים, כותרות, טווח תאריכים ועימוד. בדוק שהורדה פותחת קובץ מקומי תקין ושהגישה חסומה למשתמש שאינו מורשה. אם הורדה אוטומטית נחסמת, לחץ "פתח PDF אחרון" ובחר Download מתוך SharePoint או מציג PDF.

המרת HTML של OneDrive תומכת ב-PDF אך עשויה להתנהג אחרת מדפדפן מבחינת CSS, רוחב, כותרות חוזרות וחלוקה לעמודים. אין הבטחה לעיצוב זהה או לרוחב A4 לפני בדיקה בפועל. ההמרה אינה מדפיסה את הגלריה אלא מקבלת את כל שורות HTML. אם הקובץ גדול ממגבלות ההמרה או ה-Flow מסתיים ב-timeout, יש לפצל את הייצוא או להשתמש בפתרון ארגוני מאושר אחר. PNG ישיר אינו כלול ב-V9.

הקוד וההוראות נבדקו מבנית בלבד; אין גישה לסביבת בזק ולכן ה-Flow לא נוצר, לא חובר ולא נבדק בהרצה. הגרסה V8 נשארה ללא שינוי כדי לאפשר חזרה לגרסה עובדת.

## Microsoft documentation

- https://learn.microsoft.com/en-us/connectors/onedriveforbusiness/
- https://learn.microsoft.com/en-us/graph/api/driveitem-get-content-format
- https://learn.microsoft.com/en-us/power-apps/maker/canvas-apps/working-with-flows
- https://learn.microsoft.com/en-us/power-platform/power-fx/reference/function-download
