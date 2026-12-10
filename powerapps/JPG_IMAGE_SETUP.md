# DashDash — JPG image export add-on

This is an optional add-on to the working V9 Canvas app, not a replacement. The existing PDF flow and parser are unchanged.

## 1. Duplicate the working cloud flow
In the same organizational environment, open the existing dashdash flow. Use Save as (or create a duplicate manually if unavailable). Name the new flow dashdashimage. Do not edit the original.

The duplicate keeps its two Text inputs in the same order (filename, reportHtml), the temporary .html Create file, and the two Text response outputs fileurl and downloadurl. Make the following three changes only:
- Convert file: set Target type to JPG, if available. If the tenant does not expose it or rejects it, stop; do not just rename a PDF to .jpg.
- Create file 1: replace the .pdf filename suffix with .jpg. File content must still be the binary output of Convert file.
- Respond to a Power App or flow: edit both existing fx expressions, replacing the .pdf suffix with .jpg. Keep the existing organizational OneDrive path and permissions.

Save and test the new flow with a short synthetic HTML document. Confirm the produced file opens as a JPEG, not a PDF or an error page. No public sharing links.

## 2. Add the controls to Power Apps
Back up the working app. Open Power Automate pane → Add flow → dashdashimage. Confirm the actual Power Fx name is dashdashimage and both response properties are available. If not, replace the flow reference in the add-on before pasting.

Open Tree view, select ddReportOverlay (the group containing ddCreatePDF). Use Paste code to paste the contents of DashDash_ImageExport_Addon.yaml into this group, as siblings of ddCreatePDF. Do not delete any existing controls. If multi-control paste is unavailable, paste the first top-level control (ddCreateImages) and then the second (ddImagesPanel) separately. Ensure the results panel is last in z-order. The small JPG button is positioned at x=16, y=98; it can be moved if it overlaps the report help label.

## 3. Use
Choose all employees, a manager, role or employee. Click the new JPG button. It uses exactly the same filtered source and the same formatted HtmlRow as the PDF button. The formula partitions rows into small groups based on estimated heights and calls the image flow for each group. A results panel displays a download link for every returned image, with failed groups visible. A single successful image opens automatically. For multiple images, click each download link. The original PDF button remains unchanged.

## Limitations and tests
OneDrive JPG conversion is a rendering/preview conversion, not a guaranteed full-resolution multi-page rasterizer. The row grouping reduces the chance of clipping but does not prove that each returned image includes all its content; a very tall employee row can still be clipped, the service may downscale, and large batches may hit connector throttling or timeouts. Test a fictitious row, then a team with several long activities, and then a full schedule; compare the names and activities in each actual JPEG with the source. Use the existing PDF export when image completeness or resolution is inadequate. For guaranteed PNG/page rendering, an approved dedicated renderer or PCF would be needed. No third-party connector is used by this add-on.

Code structural checks only; the flow has not been created or run in the organizational tenant. Keep generated reports in approved folders, configure retention/cleanup, and restrict access to authorized users.
