# Agreement A4 Single-Page Print Implementation Plan

**Goal** Improve owner and tenant agreement printing so typical agreements fit one A4 portrait page with complete content and the existing typography and styling.

**Architecture** Extend the shared Angular print sheet with a compact unit text section, better field mapping and a print preview fit check. Both agreement detail screens already use this component. Keep API and payment lifecycle behavior unchanged unless a verified missing data field requires a separately scoped change.

**Tech stack** Angular 21, TypeScript, CSS print media, Vitest via Angular CLI, browser PDF printing.

**Baseline** Frontend `dev-release` at `6413678999e9095ed2da09e1db1f4a32e2134c19`. Old owner and tenant scanned PDFs are the section and content reference. Do not commit the supplied scans or personal data.

## Requirements

- Preserve Noto Sans Arabic, existing font sizes, black borders, bilingual text and current visual style.
- Retain the 35 mm letterhead clearance until stationery is verified. Use A4 portrait and preserve signature space.
- Replace the units/rooms table with compact text grouped by property. Show all selected unit numbers, relevant per-unit details, utility payer and available account information.
- Keep owner/lessor and tenant details, property identifiers, area, utilities, lease period, payment terms, purpose/furniture when present, complete clauses and signatures.
- Target one page for typical limited-unit agreements. Never silently clip, truncate, drop clauses or shrink fonts to force a fit.
- Keep agreement editing, posting, permissions and lifecycle logic unchanged.

## Review focus

1. Tenant selects only some units from a property. Print only those units and their count.
2. Different unit utilities or details. Keep differences attached to the correct unit.
3. Long Arabic/English names, multiline furniture and clauses. Preserve text and reading order.
4. Large multi-property agreements exceed A4. Show an overflow warning and offer explicit multipage printing.
5. Missing or permission-restricted data. Use appropriate placeholders and never bypass authorization.

## Files

- Modify `src/app/shared/components/bm-agreement-print-sheet/bm-agreement-print-sheet.component.ts` for markup, print CSS and popup preparation.
- Modify `src/app/shared/components/bm-agreement-print-sheet/bm-agreement-print-sheet.component.spec.ts` for rendering and print behavior.
- Create `src/app/shared/components/bm-agreement-print-sheet/agreement-print-units.ts` and its `.spec.ts` for pure unit mapping.
- Modify owner and tenant agreement detail components only if existing print inputs lack selected unit or branch data.
- Review `src/app/shared/models/agreement.models.ts` and `property.models.ts` for typed data. Change only if the API already exposes a missing typed field.

## Task 1 — Capture the current layout and data contract

- [ ] Read the shared print component and both detail component bindings. Record which property objects include `room_ids` and `rooms`, and where branch and customer details originate.
- [ ] Capture baseline A4 PDFs with synthetic owner and tenant data. Record current font sizes, 35 mm top clearance, and any clipped text.
- [ ] Record the old PDF section order and compare fields. Note that `room.details` is currently used as an account display while `room.utilities` is not printed. Confirm the stored meaning of each before remapping.
- [ ] Confirm utility mode and account sources. Existing fields include `utilities_paid_by`, unit `details` and `utilities`. No dedicated mode/account fields are established by the current property model. Do not invent values or treat free text as a verified account number.

## Task 2 — Map compact unit text

**Interface** Export `buildPrintableUnits(properties: PrintableProperty[], isOwnerAgreement: boolean, utilitiesPaidBy?: UtilitiesPaidBy | null): PrintableUnitGroup[]` from the new helper. Move the existing `PrintableProperty` type into the helper and re-export it from the component if consumers require it. Define `PrintableUnitGroup` with property label, unit entries and resolved payer. Each unit entry carries its number, optional type, details and utilities text.

- [ ] Add helper tests for owner units, tenant `room_ids` selection, wrapped property objects, duplicate IDs and missing selections.
- [ ] Run `npm test -- --watch=false --include=src/app/shared/components/bm-agreement-print-sheet/agreement-print-units.spec.ts`. Expect failure before implementation.
- [ ] Implement the helper. Preserve property order, use agreement payer before property payer, and include only selected tenant units. If selection data is absent, show an explicit unavailable indication rather than all units.
- [ ] Run the helper spec and confirm it passes.
- [ ] Commit the helper and tests.

## Task 3 — Replace the units table

- [ ] Update the component spec to assert a bilingual Units section, property grouping, selected numbers and counts, and distinct per-unit details.
- [ ] Run the component spec and confirm the new assertions fail.
- [ ] Replace the property rooms table with compact text using the helper. Use inline lists for short numbers and wrap naturally. Put shared utility data on one line and show differing values beside each unit. Preserve meaningful notes once.
- [ ] Retain property category, unit identifier, area, plot, file number, usage and landmark in compact property rows. Do not confuse total property units with selected tenant units.
- [ ] Run the component spec. Commit the template and tests.

## Task 4 — Align payment and agreement sections

- [ ] Add component cases for payment count plus frequency, deposit, purpose, furniture with line breaks, additional payments and absent optional fields.
- [ ] Implement count/frequency display using existing payment fields. Label `total_amount` as total rent; show yearly rent only when explicitly available or reliably derived and labelled as such. Keep currency and amount in words consistent.
- [ ] Keep purpose and furniture conditional. Deduplicate identical notes across remarks and property details without deleting distinct terms.
- [ ] Preserve existing bilingual clauses. Compare owner cancellation wording with the reference and flag any legal wording differences for business review before changing them.
- [ ] Confirm branch legal name, license, address and contact mapping. Avoid substituting a different branch's identity when data is missing.
- [ ] Run the component spec and commit.

## Task 5 — Fit A4 without clipping

- [ ] Add print CSS assertions for A4 portrait and absence of hidden overflow on contractual content. Add popup tests for font readiness, overflow warning and blocked popup.
- [ ] Keep current font families and sizes. Reduce only section spacing, cell padding and unused column width. Maintain letterhead clearance and avoid splitting signatures.
- [ ] Prepare the popup document, wait for load and `document.fonts.ready` with a bounded fallback, then measure the rendered print layout against the usable A4 height. Account for margins and letterhead space.
- [ ] Use normal spacing first, then compact spacing if required. If content still overflows, show a warning before printing and allow an explicit multipage output. Multipage mode must remove fixed height and hidden overflow and permit content to flow.
- [ ] Handle a blocked popup with a visible message and a usable print view. Do not invoke the main application print layout blindly.
- [ ] Run the component spec and commit.

## Task 6 — Verify real PDFs

- [ ] Run `npm ci`, `npm test -- --watch=false` and `npm run build` with Node 22.12+ or 24.
- [ ] Print synthetic owner and tenant examples with one and several selected units, mixed utility values, long bilingual names, furniture, additional payments and long clauses.
- [ ] Use browser A4 portrait at 100% with browser headers/footers disabled. Verify page count, text visibility, Arabic shaping, alignment, signature clearance and letterhead placement in rendered PDFs.
- [ ] Confirm a representative short agreement fits one page. Verify an intentionally oversized agreement shows the overflow warning and prints completely in multipage mode.
- [ ] Review the PDFs visually and compare section content with the supplied references. Record any unresolved field gaps and stationery assumptions.
- [ ] Commit verification changes, open a frontend PR targeting `dev-release`, and review CI before integration. Update the parent submodule pointer only after the frontend change is approved for integration.

## Acceptance criteria

Both agreement types retain all available required content and existing typography. Unit text reflects actual selections and differing utility details. Representative limited-unit examples print on one A4 page with visible signatures. Oversized content remains fully printable with a clear warning. No change to financial posting, agreement lifecycle or access control.
