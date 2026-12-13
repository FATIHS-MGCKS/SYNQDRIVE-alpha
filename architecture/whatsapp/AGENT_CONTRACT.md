# WhatsApp Business — Agent Contract (WBI)

**Status:** `AUDIT_IN_PROGRESS` — P0 closeout complete; **not** `AUTHORITY_ACTIVE`.

**Binding Owner decisions (2026-12-12):** [`decisions/WBI_OWNER_DECISION_REGISTER.md`](decisions/WBI_OWNER_DECISION_REGISTER.md) — **7 / 7 APPROVED**.

**P1 target (2026-12-12):** [`p1/TARGET_ARCHITECTURE.md`](p1/TARGET_ARCHITECTURE.md) + `p1/*_CONTRACT.md` — design contracts only.

**P2 master plan (2026-12-13):** [`MASTER_IMPLEMENTATION_PLAN.md`](MASTER_IMPLEMENTATION_PLAN.md) merged #2649 @ `2eeb0393…` — phases WBI-P3…P13 + RELEASE; normative bundle digest pinned.

**Owner Plan Admission (2026-12-13):** [`plans/WBI_OWNER_PLAN_ADMISSION_RECORD.md`](plans/WBI_OWNER_PLAN_ADMISSION_RECORD.md) — **EFFECTIVE** (#2673 merged @ `5d6ec03c…`); **`AUTONOMOUS_EXECUTION_ACTIVE=YES`**; autonomous impl/merge for **WBI-P3…P13** per matrix + gates; **WBI-RELEASE** excluded. Evidence: [`evidence/WBI_OWNER_PLAN_ADMISSION_MERGE_ACTIVATION_EVIDENCE.md`](evidence/WBI_OWNER_PLAN_ADMISSION_MERGE_ACTIVATION_EVIDENCE.md).

**P2 plan (2026-12-12):** [`p2/`](p2/) registers — [`p2/PROPOSED_AUTONOMOUS_ADMISSION_RECORD.md`](p2/PROPOSED_AUTONOMOUS_ADMISSION_RECORD.md) remains **`PROPOSED` / NOT ACTIVE**; execution authority is the **Owner Plan Admission** record when merged.

## Binding domain rules

1. **Core domain** — WhatsApp module lives in Core; **do not** import Rental `BookingsService` or `BookingDocumentBundleService` directly into `backend/src/modules/whatsapp/`.
2. **Ports (mandatory)**  
   - `WHATSAPP_BOOKING_OPERATIONAL_READ_PORT` — limited operational booking fields for WhatsApp/reminders/AI-tools.  
   - `CORE_BOOKING_DOCUMENT_BUNDLE_VIEW_PORT` — document bundle views.  
   - Rental wiring: `bookings/whatsapp-booking-operational-read/` (in-process DI).
3. **Customer contact on port** — phone / fullName / customerId for **proactive reminders**; do not widen DTO without governance review.
4. **No Mistral / no central AI in WBI** — future LLM belongs in separate Core AI workstream behind provider ports; WhatsApp must operate with `aiMode=OFF` and human/template paths.
5. **No duplicate authorities** — do not create parallel conversation, billing, IAM, or voice infrastructure under `architecture/whatsapp/`.
6. **Communication Center** — canonical operator inbox/reply; extend adapters/projections rather than second inbox.
7. **Production** — no VPS mutation without explicit Owner deploy authorization (DSRG).

## Allowed dependencies

| Dependency | Classification |
|------------|----------------|
| `DamagesService` (vehicle-intelligence) | Core VI — allowed |
| `prisma.booking` (direct) | **Technical debt** — prefer port extension in future PRs |
| Communication module (projection, reply adapters) | Core shared infrastructure |
| Meta Cloud API via `MetaWhatsAppCloudProvider` | Intended provider path |

## Prohibited (without Owner decision)

- Implementing Mistral or a second AI intelligence authority inside WBI.
- Inventing non-Meta fallback providers when Cloud API path exists.
- Promoting registry to `AUTHORITY_ACTIVE` without Production read-only audit per `MODULE_AUTHORITY_STANDARD.md`.
- Broadening `WHATSAPP_BOOKING_OPERATIONAL_READ_PORT` to full rental booking workflows.

## P0 documentation obligations (substantive runtime work)

Same PR as code changes: update this authority, append `research/CHANGE_LEDGER.md`, and append platform `PROGRESS_LEDGER.md` when platform-scoped.

## FEUX / i18n (frontend touching WhatsApp UI)

- Read FEUX governance before UI edits.
- User-visible copy: 9 locales — prefer `communication.*` keys for CC-embedded surfaces; eliminate hardcoded English in wizard/KPI/readiness when changing those files.