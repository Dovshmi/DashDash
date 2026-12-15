# DashDash V28 — manager-approved publication with validation warnings

**Target:** the separate `DashDash_V28_Purple_Publish_Paste.yaml` Canvas App revision.
**Status:** manual patch instructions, not a full replacement YAML. The purple revision is not present in this repository at the time of writing; the V28 Quality YAML is an earlier revision without the publish control. Do not replace your installed purple app with the older YAML.

## 1. Publish button — DisplayMode and Visible
Keep the original manager/authorization, report-ready, busy and data-source checks. Remove only the condition that disables or hides publishing because of overridable validation/name warnings. Do not set DisplayMode to Edit unconditionally.

## 2. Publish button — OnSelect
Locate the existing validation-only branch that stops publishing and calls Notify. Keep its original validation expression and all other guards. Replace **only its condition** using this pattern:

```powerfx
If(
    ORIGINAL_VALIDATION_BLOCKER_EXPRESSION,
    !Confirm(
        "קיימים חסמי שמות ותקינות בסידור העבודה. האם לפרסם בכל זאת?",
        {
            Title: "אישור פרסום חריג",
            ConfirmButton: "פרסם בכל זאת",
            CancelButton: "ביטול"
        }
    ),
    false
)
```

`ORIGINAL_VALIDATION_BLOCKER_EXPRESSION` is a placeholder: substitute the existing Boolean blocker condition before pasting. The condition remains true if the manager cancels, and false if they confirm. The existing successful publication branch must follow as before. This pattern assumes the original condition is true when publication should be blocked; invert accordingly if the existing guard uses the opposite polarity. If there are multiple validation-only guards, combine the overridable conditions into one confirmation branch. Do not bypass authorization, missing data, failed writes, or connection checks.

Keep the original SharePoint writing logic, error handling, warning/unresolved counts, name matching, filters, PDF/SVG export and styling unchanged. A cancelled confirmation must never write or change the active published batch.

## 3. Test in a test app before publishing
- Manager, no blockers: normal publish.
- Manager, blockers: cancel = no write; confirm = publish with existing counts.
- Non-manager: no publish even with confirmation.
- Missing schedule or failed SharePoint write: no successful publish notification.
- Reader in a separate session: only a fully saved batch is displayed.
- Check the published schedule against the source; unresolved names may leave activities unassigned or incorrectly assigned.

Power Fx Confirm documentation: https://learn.microsoft.com/en-us/power-platform/power-fx/reference/function-confirm

A ready-to-paste complete revision requires the exact current purple YAML (or the current publish control formulas). No runtime testing has been performed.
