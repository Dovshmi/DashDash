# DashDash Shift Center V8 — full PDF / PNG export

## Installation
1. Back up your Canvas App. Replace the DashDashShiftCenter group via Paste code with the updated YAML.
2. Paste Excel and Outlook as before. Choose all employees, a team manager, a role, or an employee from the dropdowns.
3. Click "הפקת קובץ PDF/PNG". This copies **all filtered rows**, not only the visible gallery items.
4. Download DashDash_Print_Report.html once from GitHub (Download raw file). Open the local HTML file in an approved browser, paste the report, and click "הורד PDF מלא". A real .pdf file is generated and downloaded; no print dialog is required. PNG export generates separate downloadable page images. The browser print action is optional.

## Export details
- The data and image rendering remain in the local browser. No server upload, external libraries, or premium connectors are required by the local exporter.
- All selected employee rows are paginated, with repeat headers, landscape A4 pages, green activity cards and red exception cards. PDF embeds high-resolution page images, so text is not searchable/selectable. Very long single rows are scaled to fit the page.
- The Power Apps single-screen Print() button was removed because it cannot print the complete scrolling table.
- An optional organization-approved direct PDF Flow is described in PDF_DIRECT_SETUP.md; it is not connected or tested in the Bezeq tenant. Its HTML-to-PDF layout can differ from the local exporter. The local exporter does not require this Flow.
- Structural checks: identical Excel and Outlook parsers, identical filtered data expression for report and export; JavaScript syntax checked; simulated pagination of 61, 20 and 1 employee rows with all rows retained; PDF writer validated separately with an 11-page A4 file using a real JPEG and PDF renderer. Browser UI and Power Apps tenant execution still require testing.
- Follow organizational policies for handling and sharing employee schedule data.

## Rollback
[V7 YAML](https://github.com/Dovshmi/DashDash/blob/8866e9c358498bd268a2299d3bbcd6808e95392e/powerapps/DashDash_ShiftCenter_PowerApps.yaml)
