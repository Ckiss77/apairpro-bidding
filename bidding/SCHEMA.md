# AP Air Bidding — `projects.json` schema

**Status:** canonical schema for `bidding/projects.json`. The page loads this file and overlays CRM fields from the browser.  
**Date:** 23 December 2026 (Asia/Bangkok, UTC+7)  
**Canonical file:** `bidding/projects.json`  
**Documents:** `bidding/files/<egpProjectNumber>/`  
**How to add a project:** `bidding/README-DATA.md`

This schema extends the portal record already used in `bidding/index.html`. Existing field names and value styles are kept. New fields are additive. Unknown values are JSON `null` (or omitted only for arrays that would be empty and unused). Do not invent numbers.

`bidding/index.html` fetches `./projects.json?v=` plus `Date.now()` and treats this file as the shared source of truth, overlaying only CRM fields from `localStorage`. A browser that already opened the old one-project snapshot still sees projects added here later.

---

## 1. File envelope

```json
{
  "version": 1,
  "updatedAt": "2026-12-01T17:30:00+07:00",
  "projects": [ /* project objects */ ]
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `version` | number | Schema version. Start at `1`. |
| `updatedAt` | string | ISO-8601 with offset, Asia/Bangkok. |
| `projects` | array | All official jobs. Unique on `egpProjectNumber` and on `id`. |

---

## 2. Source-of-truth vs CRM-owned fields

**Source of truth (this file; the daily 10:00 job may update these):**  
`id`, `runCode`, `egpProjectNumber`, `title`, `agency`, `province`, `jobCategory`, `procurementMethod`, `announce`, `announceMeta`, `deadline`, `bidSubmission`, `qty`, `budget`, `referencePrice`, `referencePriceMeta`, `budgetMeta`, `documentPrice`, `tenderNo`, `contact` (from the announcement), `govContact`, `standard`, `equipmentGroups`, `systemItems`, `skuRequirements`, `skuMatches`, `docs`, `folder`, `source`, `specs`, `qual`, `eval`, `security`, `delivery`, `otherTerms`, `sources`, `confidence` (extraction confidence), `lastUpdated`, `trashed`, `trashedAt`, `trashedReason`.

**CRM-owned (never overwritten by the daily job once a human or the sales UI has set them):**  
`stage`, `owner`, `state` (when staff changed it from the extracted default), `next`, staff-written `notes` / `risk`, `competitorName`, `competitorTaxId`, `winningPrice`.

On first insert, CRM fields may be defaulted (`stage: "new"`, `owner: "unassigned"`, `state: "active"` or `"verify"` for drafts). A later extract updates TOR/dates/matches/docs only and leaves CRM values in place (approved option 6A).

Load rule after the code change:

1. Load `projects.json`.
2. Overlay CRM fields from `localStorage` (`ap-air-radar-v2`), keyed by `id` or `egpProjectNumber`.
3. Do not let a stale local snapshot hide a new e-GP number that is in this file.

---

## 3. Project object — identity and classification

| Field | Type | Existing portal? | Rules |
| --- | --- | --- | --- |
| `id` | string | yes | Stable. New jobs: `EGP-<11-digit number>`. Keep APB-003 as `AP-REAL-03`. |
| `runCode` | string | yes | Display / share code `APB-NNN`. Never recycle. APB-003 is taken; new trial jobs start at APB-004. Share URLs use `?project=<runCode>`. |
| `egpProjectNumber` | string | **new** | Exactly 11 digits, e.g. `"69119204100"`. **Dedup and daily upsert key.** |
| `title` | string | yes | Project name from the announcement / TOR. |
| `agency` | string | yes | Procuring entity. |
| `province` | string | yes | Thai province name, e.g. `"บุรีรัมย์"`. |
| `jobCategory` | string | **new** | `"buy-install"` or `"repair-clean"`. UI label: ซื้อและติดตั้ง / ซ่อมหรือล้าง. |
| `procurementMethod` | string | **new** | Short machine value plus optional Thai in the string, e.g. `"e-bidding"`. |
| `tenderNo` | string | yes | Human announcement string (document number, department code). Always also set `egpProjectNumber`. |
| `contact` | string | yes | Contact from the announcement, or `null`. |
| `govContact` | object | **new** | Government-side officers copied from the bid documents. See below. Not a CRM field. |
| `source` | string | yes | Provenance label, e.g. `"e-GP 69119204100"`. |
| `lastUpdated` | string | **new** | ISO-8601 +07:00 when this record was last written to the file. |

### `govContact`

Officers and the agency desk named in the bid documents. The daily 10:00 job upserts this object. When a TOR or announcement changes, refresh `govContact` from those documents. That refresh must not overwrite CRM-owned fields (`stage`, `owner`, staff `state`, `next`, staff `notes` / `risk`, `competitorName`, `competitorTaxId`, `winningPrice`).

`null` means the documents did not contain that value. Do not invent a name, phone, email, address, or website. Every entry in `contacts` must come from the bid documents (announcement, bidding document, TOR, price form, notice, quotation, bond, contract, definition). Do not add people from the e-GP website, and do not treat `www.gprocurement.go.th` as an agency contact. A string the announcement calls a website stays in `agencyWebsite` even when it contains `@`. Nakhon Phanom prints `Store@npu.ac.th` as a website, so it stays in `agencyWebsite` and `agencyEmail` stays `null`.

`govContact.notes` is an extraction note. It is not the CRM `notes` field.

```json
"govContact": {
  "agency": "สำนักงานศึกษาธิการจังหวัดกาฬสินธุ์",
  "agencyPhone": "043-019755 ต่อ 0",
  "agencyEmail": "ksed.go@gmail.com",
  "agencyAddress": "๗๒/๑ ถนนเกษตรสมบูรณ์ ตำบลกาฬสินธุ์ อำเภอเมืองกาฬสินธุ์ จังหวัดกาฬสินธุ์ ๔๖๐๐๐",
  "agencyWebsite": "http://www.ksed.go.th",
  "contacts": [
    {
      "name": "นางอรัญญา อินอ่อน",
      "position": "ศึกษาธิการจังหวัดกาฬสินธุ์",
      "phone": null,
      "email": null,
      "role": "ผู้ลงนามร่างประกาศ",
      "source": { "file": "69119525495/x/draft_01122569/annoudoc_2000201142_69119525495.pdf", "page": "1-2" }
    }
  ],
  "notes": "…"
}
```

| Field | Type | Rules |
| --- | --- | --- |
| `agency` | string or null | Agency name as printed for this contact block. |
| `agencyPhone` | string or null | Agency phone as printed. Do not reformat. |
| `agencyEmail` | string or null | Agency email as printed. A website is not an email. |
| `agencyAddress` | string or null | Address as printed, including a note when the document gives only a delivery place. |
| `agencyWebsite` | string or null | Website as printed. |
| `contacts` | array | People, and office desks with no personal name, taken only from the bid documents. |
| `contacts[].name` | string or null | `null` when the line is a desk with no person. |
| `contacts[].position` | string or null | Job title as printed. |
| `contacts[].phone` | string or null | Phone as printed. |
| `contacts[].email` | string or null | Email as printed. |
| `contacts[].role` | string or null | Why the document names them (signer, web publisher, TOR committee, and so on). |
| `contacts[].source` | object | `{ "file", "page", "note" }`. Omit `note` when the extract has none. `page` may be a number or a range string such as `"1-2"`. |
| `notes` | string or null | What the documents did and did not contain. |

The page shows this block read-only. It is not written to `localStorage` and is not overlaid from the CRM store.

### `contactChannels` (display only)

Not a field in `projects.json`. The page computes it at render time from `govContact`. No extra data is stored.

Show a block titled `ช่องทางการติดต่อ` when no `contacts` entry has a non-null `name` together with a non-null `phone` or `email`. Build that block only from these values:

| Row | Source | Empty |
| --- | --- | --- |
| โทรศัพท์ | `agencyPhone`, as a `tel:` link. The visible text stays as printed. | ไม่พบในเอกสาร |
| อีเมล | `agencyEmail`, as a `mailto:` link. | ไม่พบในเอกสาร |
| ที่อยู่ | `agencyAddress` | ไม่พบในเอกสาร |
| เว็บไซต์ | `agencyWebsite` | ไม่พบในเอกสาร |
| การสอบถาม | The fixed text `สอบถามผ่านระบบ e-GP (ตามประกาศ)` only when `notes` say inquiries go through the e-GP website. | ไม่พบในเอกสาร |

A download mention of `www.gprocurement.go.th` is not an inquiry channel. The inquiry row is shown only when `notes` contain `สอบถาม` followed by `e-GP` or `www.gprocurement.go.th` (the notes for `69119280863`, `69119413089`, and `69119525495`). The notes for `69119383231` and `69119204100` mention that site only as a place to download documents, so their inquiry row stays ไม่พบในเอกสาร.

If `agencyWebsite` contains `@`, show the string as printed text with the label `ตามที่พิมพ์ในประกาศ` and do not use `mailto:`. Nakhon Phanom prints `Store@npu.ac.th` as a website. An `http://` or `https://` value may be a link to that exact string. Do not add a scheme to a `www.` value.

The person list still renders. A null phone or email on a person is ไม่พบในเอกสาร. `contactChannels` is what keeps that case from being only nulls.

---

## 4. Dates, money, status

Portal dates are **Gregorian ISO**. Convert พ.ศ. by subtracting 543 (พ.ศ. 2569 → 2026).

| Field | Type | Existing? | Rules |
| --- | --- | --- | --- |
| `announce` | string or null | yes | `YYYY-MM-DD`. Prefer the announcement document date. |
| `announceMeta` | object | **new** | `{ "documentDate", "publishedOnWeb", "documentNumber", "sources" }`. Dates may be Thai strings as found, or ISO; do not invent. |
| `deadline` | string or null | yes | ISO datetime for the **end** of the bid window (APB-003 uses `2026-11-27T12:00:00` for 09:00–12:00). A value with no timezone offset is Asia/Bangkok local time (UTC+7). `null` when the bid date is not yet announced (draft). A project whose `deadline` is strictly before now is expired and belongs in Trash. |
| `trashed` | boolean | **new** | `true` when the daily job has moved this project to Trash because the bid `deadline` has passed. Keep the project in this file so `egpProjectNumber` dedup still works. Omit or `false` for drafts and upcoming bids. |
| `trashedAt` | string or null | **new** | ISO-8601 with offset, Asia/Bangkok, when the project was marked trashed. |
| `trashedReason` | string or null | **new** | Machine reason. Use `"deadline-passed"` for the daily auto-trash rule. |
| `bidSubmission` | object | **new** | `{ "date", "time", "place", "isDraft": bool, "sources" }`. `isDraft: true` when date/time are blank. |
| `qty` | string | yes | Free-text quantity summary for the list column. |
| `budget` | number or null | yes | วงเงินงบประมาณ (THB). The table column “วงเงิน” uses this. |
| `budgetMeta` | object | **new** | `{ "amount", "currency": "THB", "sources" }`. |
| `referencePrice` | number or null | **new** | ราคากลาง (THB), which may differ from `budget` (e.g. Khon Kaen 524,700 vs 520,000). |
| `referencePriceMeta` | object | **new** | `{ "amount", "currency", "determinedOn", "sources" }`. |
| `documentPrice` | object | **new** | `{ "amount": number\|null, "currency": "THB", "status": "found"\|"not found", "note", "sources" }`. |
| `state` | string | yes | e-GP status: `active`, `awaiting`, `closed`, `verify` (รอยืนยันสถานะ). Default list filter hides `closed`. Drafts without a bid date start as `verify`. |
| `stage` | string | yes | Sales: `new`, `screening`, `preparing`, `submitted`, `won`, `lost`. First insert: `new`. CRM-owned after that. |
| `owner` | string | yes | Default `"unassigned"`. The current UI only allows this value. CRM-owned. |
| `competitorName`, `competitorTaxId`, `winningPrice` | string / string / number | yes | Required together when `stage` is `lost` (tax id 13 digits, price ≥ 0). CRM-owned. |

---

## 5. Long TOR / process text (existing portal fields)

All strings; use `""` or `null` if not found — do not invent.

| Field | Meaning |
| --- | --- |
| `standard` | Industry / energy-label standards summary. |
| `qual` | Bidder qualifications. |
| `eval` | Evaluation rules (including SME / Made in Thailand preferences). |
| `security` | Performance bond / bid bond as found. |
| `delivery` | Place and delivery period. |
| `next`, `risk`, `confidence`, `notes` | Analyst / CRM text. `confidence` may be filled by extraction; `next` / staff `notes` / `risk` are CRM-owned once edited. |
| `specs` | Map of the 13 Thai labels already used in the UI: ประเภทแอร์, BTU, สายไฟ, ค่า SEER, ระยะท่อน้ำยา, ฉนวนหุ้มท่อน้ำยา, ลูก circuit ควบคุมแอร์, แรงลม, Remote, อุณหภูมิ, การควบคุมอุณหภูมิ, บาน swing / Auto, ระบบฟอกอากาศ. Missing labels may be `"ไม่ระบุในเอกสาร"`. |
| `otherTerms` | **new** structured extras: `priceValidityDays`, `deliveryDaysAfterContract`, `defectWarranty`, `compressorWarrantyYears`, `penalty`, `deliveryPlace`, `selection`, plus any extra keys found. |
| `sources` | **new** array of `{ "file", "page", "note" }` at project level. |

---

## 6. `equipmentGroups[]` — line items (existing shape, extended)

This is how per-line TOR items are shown and how the live matcher works. Map each air-con `line_item` to one group.

**Existing keys (keep):**

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | e.g. `fc36-fixed`, or `item-1`. Stable within the project. |
| `label` | string | UI heading, e.g. `"กลุ่ม 1 · Floor/Ceiling"`. |
| `formFactor` | string | `floor-ceiling` \| `cassette` \| `wall`. แขวน / ตั้งพื้นหรือแขวน / ceiling suspended → `floor-ceiling` (the live matcher already treats “แขวนใต้ฝ้า” as floor-ceiling). |
| `mode` | string or null | `fixed` \| `inverter`. Use `null` when the TOR does not require one or the other (do not force `fixed`). |
| `minBtu` | number | Minimum cooling capacity. |
| `minSeer` | number or null | Numeric SEER floor when the TOR states one; `null` if only เบอร์ 5 is required. |
| `minAirflowCfm` | number or null | Only when the TOR states CFM. The live matcher currently treats a missing value as a fail — stored `skuMatches` are the primary display (option 3C). |
| `quantity` | number | Count of indoor units. |
| `capabilities` | object | As used today: `remote`, `temperatureRange` `{min,max}`, `temperatureStep`, `fanLevelsMin`, `compressorDelayMin`, `autoSwing`, `filter` (`wire-mesh` \| `pm25`), optional `wifiControl`. Include only what the TOR states. |

**New keys on each group (optional, additive):**

| Field | Type | Notes |
| --- | --- | --- |
| `itemNo` | number | Line number in the ราคากลาง / TOR table. |
| `description` | string | Full line description. |
| `typeNote` | string | Type wording and any conflict (title vs TOR). |
| `inverterRequired` | boolean or null | `true` / `false` / `null` (not specified). |
| `refrigerant` | string or null | e.g. `"R-32"`. |
| `voltagePhase` | string or null | |
| `certifications` | array of strings | |
| `warranty` | object or string or null | |
| `installation` | string or null | |
| `pipeLength` | string or null | |
| `unitReferencePrice` | object | `{ "amount": number\|null, "lineTotal": number\|null, "calculatedIfEqualSplit": number\|null, "status", "note", "sources" }`. Put calculated splits only in `calculatedIfEqualSplit`, never as `amount`, when the document has no unit price. |
| `sources` | array | `{ "file", "page", "note" }`. |

`systemItems[]` stays `{ "label", "quantity" }` and may add `unitReferencePrice` the same way (dashboard, power system, etc.).

`skuRequirements` stays the shared factory/label block when the TOR applies it to all groups:

```json
{
  "standards": ["มอก. 1529-2561", "มอก. 2134-2553"],
  "energyLabelStars": 5,
  "energyLabelVersion": "2567",
  "factoryCertificates": ["ISO 9001", "ISO 14001"],
  "factoryCountry": "ไทย"
}
```

Use `null` / omit keys that the TOR does not state.

---

## 7. `skuMatches` — catalog-verified top 3 first (option 3C)

This is stored on the project. The UI should render it **first**. The live `products.json` matcher stays as a secondary “sheet screening” panel.

```json
"skuMatches": {
  "generatedAt": "2026-12-01T17:05:00+07:00",
  "method": "catalog-verified",
  "skuSource": { "spreadsheetId": "...", "tab": "Products", "gid": "2112783391" },
  "rankingCriteria": "TOR compliance first (type, BTU ≥ min, SEER/label, inverter if required), verified from cat1–cat4 or an opened catalog; then lowest sheet price.",
  "groups": [
    {
      "itemNo": 1,
      "equipmentGroupId": "fc36-fixed",
      "requirementSummary": "…",
      "fullyCompliantCount": 1,
      "top3": [ /* up to 3 catalog-verified objects */ ],
      "nearMisses": [ /* failed a required TOR point, with reason */ ],
      "closestNonCompliant": [ /* used when top3 is empty */ ],
      "note": "…"
    }
  ]
}
```

Each entry in `top3` / `closestNonCompliant`:

| Field | Type | Notes |
| --- | --- | --- |
| `rank` | number or null | 1–3 for verified top 3. |
| `compliant` | boolean | `true` only when every required TOR point was verified. |
| `apid` | string | e.g. `"APID-2329"`. |
| `name` | string | Sheet name. |
| `sheetBtu`, `sheetSeer`, `sheetPrice` | number or null | As in the sheet (`sheetSeer` may be null). |
| `cat1`–`cat4` | string or null | Catalog URLs from the sheet. |
| `verifiedFrom` | object | `{ "name", "driveId", "url", "pagesUsed" }`. |
| `verifiedSpecs` | object | Type, BTU, SEER, stars, inverter, refrigerant, voltage, etc. actually read. |
| `checklist` | array | `{ "requirement", "result", "ok", "evidence" }`. |
| `margin` | object | See below. |
| `verified` | boolean | Same sense as `compliant` for UI badges. |

`margin` (ส่วนต่าง = ราคากลาง − ราคาชีท × จำนวน; positive means the sheet is under the reference):

```json
{
  "sheetPricePerUnit": 37300,
  "referencePricePerUnitUsed": 40900,
  "referenceLineTotalUsed": 981600,
  "sheetLineTotal": 895200,
  "marginPerUnit": 3600,
  "marginTotal": 86400,
  "note": "Sheet price may be equipment-only; reference prices usually include installation."
}
```

If no SKU is fully compliant, `top3` is `[]`, `fullyCompliantCount` is `0`, and the reason plus closest models go in `note` / `closestNonCompliant`. Do not invent a compliant match.

---

## 8. Documents

| Field | Type | Notes |
| --- | --- | --- |
| `folder` | string | Base URL or path ending with `/`. After the move: `files/<egpProjectNumber>/` (relative to `/bidding/`). |
| `docs` | string[] | File names only; the UI builds `folder + encodeURIComponent(name)`. |

Stage only useful bid PDFs and spreadsheets. Skip zip wrappers, byte-identical duplicates, and files over ~20 MB. See `FILES_MANIFEST.md`.

---

## 9. Daily 10:00 upsert (approved 6A)

1. Search e-GP (Isan, all methods, no budget floor; buy+install and repair/clean).
2. Key = `egpProjectNumber` (11 digits). If present, do not assign a new `runCode` or `id`.
3. New: extract, match, append, assign the next `APB-NNN`, commit `projects.json` and new files.
4. Existing: update source-of-truth fields (TOR, dates, docs, `skuMatches`, `govContact`). When a TOR or announcement changes, refresh `govContact` from those documents. **Never reset** `stage`, `owner`, staff `state`, `next`, staff `notes` / `risk`, or lost-competitor fields. `null` inside `govContact` means the documents had no value; contacts must come only from the bid documents.
5. If a draft later gets a bid date, fill `deadline`, set `bidSubmission.isDraft` to `false`, and move `state` from `verify` to `active` only if staff have not already set `state`.
6. After upserts, check every project in this file. If `deadline` is a parseable datetime strictly before now (Asia/Bangkok), set `trashed: true`, `trashedAt`, and `trashedReason: "deadline-passed"`. Keep the record in this file. Do not change CRM fields. Do not auto-trash a draft whose `deadline` is `null` or unparseable. Report newly auto-trashed `runCode` values in the daily Thai summary.
7. Skip the commit when nothing changed.

---

## 10. `runCode` assignment in the staged file

| runCode | id | egpProjectNumber | Notes |
| --- | --- | --- | --- |
| APB-003 | `AP-REAL-03` | `69119280863` | Kept from the live portal. |
| APB-004 | `EGP-69119413089` | `69119413089` | ขอนแก่น, published 25 Nov 2026. |
| APB-005 | `EGP-69119383231` | `69119383231` | อุดรธานี, announced 30 Nov 2026. |
| APB-006 | `EGP-69119204100` | `69119204100` | บุรีรัมย์, announced 1 Dec 2026. |
| APB-007 | `EGP-69119525495` | `69119525495` | กาฬสินธุ์, published 1 Dec 2026. |

---

## 11. Compatibility notes for the later HTML patch

- List/detail already read `title`, `agency`, `province`, `budget`, `deadline`, `announce`, `qty`, `tenderNo`, `state`, `stage`, `owner`, `equipmentGroups`, `docs`, `folder`, `specs`.
- Show `egpProjectNumber`, `referencePrice` next to `budget`, `jobCategory`, and a draft badge when `bidSubmission.isDraft` or `deadline` is null.
- If `skuMatches` is present, render it above the live matcher.
- Render `govContact` read-only (agency, phone, email, address, website, then each person with position, role, phone, email, and source file/page). `null` is shown as ไม่พบในเอกสาร. Do not overlay `govContact` from `localStorage`. Compute `contactChannels` at render time when no named person has a phone or email. Do not store it.
- Import JSON, if kept, must merge by `egpProjectNumber` and must not remain the official publish path.
- `products.json` stays a public sheet snapshot (approved 4A: prices stay public).

---

## 12. Loader behaviour (implemented)

The daily job only edits this file and adds files under `bidding/files/<egpProjectNumber>/`. It cannot see `localStorage`. The page applies the merge on every load.

**Browser keys**

| Key | Role |
| --- | --- |
| `ap-air-radar-v2-crm` | Staff overrides, keyed by `id` (alias by `egpProjectNumber`). |
| `ap-air-radar-v2-local` | Projects imported in this browser that are not in this file. |
| `ap-air-radar-v2-trash` | Projects this browser moved to the trash, including items auto-trashed after load. |
| `ap-air-radar-v2-deleted` | Permanent-delete tombstones (`id` and `egp:<egpProjectNumber>`). Never resurrect these into Active or Trash. |
| `ap-air-radar-v2-restore` | Restore overrides for items the user recovered with **กู้คืน**. Reload must not auto-trash these again until the user clicks **ลบ**. |
| `ap-air-radar-v2` | Last merged list. Not the project list. A snapshot from before this loader is read once, to copy staff edits, then ignored as a list. |

**Overlay rules**

- Source-of-truth fields always come from this file. A stale snapshot cannot hide a new `egpProjectNumber`.
- On load, a project with `trashed: true`, or with a parseable `deadline` strictly before now in Asia/Bangkok, is shown in Trash rather than the Active table, unless this browser has a restore override or a permanent-delete tombstone. `deadline: null` and unparseable deadlines are never auto-trashed.
- Auto-trash must not duplicate an item already in `ap-air-radar-v2-trash`. CRM overlays still apply to trashed projects.
- CRM fields are overlaid only after the sales UI or **นำเข้า JSON** has set a different value: `stage`, `owner`, `next`, `risk`, `notes`, `competitorName`, `competitorTaxId`, `winningPrice`, and `state`.
- `state` in this file is the extracted e-GP status. The page shows that status until someone changes it in the sales UI. A later edit that moves a draft from `verify` to `active` is visible to browsers that have not changed `state`.
- On an update, copy the existing CRM fields forward unchanged. Do not blank them. Browsers that have never edited those fields still display whatever is in this file.
- `owner` value `unassigned` is the UI sentinel (“รอมอบหมาย”). Any other string is displayed and kept. The roster still cannot assign a new person; staff can only switch a project to `unassigned`. APB-003 keeps `ทีมขาย — รอมอบหมาย`. The old page wrote `unassigned` for every row; that forced value is not treated as a staff edit.

**Shapes the page accepts**

Canonical keys are in the sections above. Records already in this file also use:

- `source` (one object, or a string) as well as `sources` (array of `{file, page, note}`)
- `referencePriceMeta.date` as well as `determinedOn`
- extra informational keys such as `sources_of_price` / `source_of_price`

New writes should prefer the canonical keys. The page reads both. Citation `file` values may be the original extract path; download links are `folder` + each name in `docs`. `folder` is `files/<egpProjectNumber>/` relative to `/bidding/`.

`minSeer`, `minAirflowCfm`, and `mode` may be `null` when the TOR does not state them. The page shows “ไม่ระบุ” and does not treat `null` as zero. Catalog-verified `skuMatches` are rendered first. The live `products.json` panel stays a preliminary check.
