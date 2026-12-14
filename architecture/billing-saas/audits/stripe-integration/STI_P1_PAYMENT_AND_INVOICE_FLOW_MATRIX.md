# STI P1 — Payment and invoice flow matrix

| Stage | Component | Finding hooks |
|-------|-----------|---------------|
| Invoice create/finalize | Webhook + mirror | Missing `invoice.updated` |
| Zero-value | Stripe + mirror | Not exhaustively fixture-tested |
| Hosted URL / PDF | Mirror fields + tenant API | INVOICE_NOT_FOUND conflation (STI-F015) |
| Pay invoice | `invoice.paid` / PaymentIntent | Ledger completeness UNVERIFIED |
| Failed pay | `invoice.payment_failed` | Dunning = Stripe default (STI-F016) |
| SEPA async | PaymentIntent + PM types | Portal-led; SetupIntent unused in tenant UI |
| Refunds/disputes | charge.refunded, dispute.* | Handlers present; financial ledger depth UNVERIFIED |
