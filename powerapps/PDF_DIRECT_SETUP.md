# V7 – ייצוא PDF ישיר באמצעות Power Automate (אופציונלי)

הגרסה הראשית אינה מחייבת Flow. כפתור "הדפס / PDF" מפעיל Print() לדוח קצר בלבד; "ייצוא מלא PDF/PNG" משתמש בכלי המקומי. כדי ליצור קובץ PDF רב-עמודי בלחיצה מתוך Power Apps, יש לחבר Flow מאושר בארגון. אין להפעיל את הפתרון אם מדיניות הארגון אוסרת אחסון או המרה של סידורי עבודה ב-OneDrive או SharePoint.

## הקמת Flow חד-פעמית

1. ב-Power Automate צור Instant cloud flow בשם DashDashCreatePDF עם Trigger מסוג Power Apps (V2).
2. הוסף שני Text inputs בסדר הבא: filename, reportHtml.
3. ב-OneDrive for Business Create file שמור את reportHtml בתיקייה זמנית מאושרת, בשם filename.html. השתמש ב-Dynamic content של ה-trigger.
4. OneDrive for Business → Convert file: בחר את Id משלב Create file ויעד PDF. ייתכן שיידרש Delay קצר או retry אם הקובץ טרם זמין.
5. SharePoint → Create file: בחר ספריית מסמכים ארגונית מאושרת בעלת הרשאות מתאימות. שם filename.pdf ותוכן File content משלב Convert file.
6. SharePoint → Get file properties: בחר את אותה ספרייה וה-ItemId של הקובץ שנוצר.
7. OneDrive for Business → Delete file: מחק את קובץ ה-HTML הזמני לפי Id. הגדירו גם מדיניות ניקוי לשגיאות/ביטולים בהתאם לדרישות הארגון.
8. Respond to a Power App or flow: הוסף Text output בשם fileurl והעבר אליו Link to item משלב Get file properties. אין לייצר קישור אנונימי או ציבורי.
9. שמור את ה-Flow וחבר אותו לאפליקציה באמצעות Power Automate pane. ודא ששם ה-Flow באפליקציה DashDashCreatePDF ושחתימת Run כוללת את שני הטקסטים בסדר שהוגדר. אם השם או החתימה שונים, התאימו אותם לנוסחה.

## חיבור לכפתור

צור כפתור נוסף בתצוגת הדוח, בשם "צור PDF מלא", והדבק את כל הקוד מתוך DashDash_CreatePDF_OnSelect.txt במאפיין OnSelect. אין להחליף את כפתור הייצוא המקומי עד שהבדיקה הצליחה. הנוסחה שולחת את אותו HTML מסונן המשמש את הייצוא המקומי, יוצרת שם ייחודי ופותחת את הקישור המוגן שחזר. המשתמש יכול להוריד את ה-PDF מתוך SharePoint.

## בדיקות

בדוק עם נתונים פיקטיביים תחילה: עובד אחד, מנהל אחד, דוח ארוך, כותרות בעברית, התאמת צבעים, עימוד לרוחב, וכל השורות המסוננות. המרת HTML ל-PDF של Microsoft אינה מבטיחה תמיכה מלאה ב-CSS של הדפדפן; אם העיצוב או העימוד אינם תקינים, השתמש בייצוא המקומי המלא. Flow זה לא הוקם בסביבת בזק ולא נבדק בה. הגדרה והרשאות ארגוניות נדרשות. אין הורדת PNG ישירה בגרסה זו; PNG נשאר בכלי המקומי.

מקורות: https://learn.microsoft.com/en-us/connectors/onedriveforbusiness/ ; https://learn.microsoft.com/en-us/power-apps/maker/canvas-apps/how-to/trigger-flow ; https://learn.microsoft.com/en-us/power-platform/power-fx/reference/function-print
