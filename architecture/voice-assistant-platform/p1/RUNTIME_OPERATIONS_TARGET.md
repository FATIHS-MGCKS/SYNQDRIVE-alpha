# VAI P1 — Runtime and operations (target)

- **NestJS** modular monolith — preserve existing modules; consolidate duplicates (COL-03/04).  
- **PM2 dual replica:** webhook ingestion **idempotent**; BullMQ `VOICE_WEBHOOK_PROCESS` with dedupe; **leader** optional for schedulers (voice-retention).  
- **PostgreSQL** SSOT for control plane; **no** new datastore unless justified.  
- **Redis:** nonce store, rate limits, optional outbox (evaluate vs existing patterns — **not provisioned** in P1).  
- **Failure:** circuit breaker on provider adapters; DLQ for poison webhooks (existing pipeline).  
- **Emergency:** platform kill switch flags (`VOICE_*`) + org suspend — ODC-VAI-002.  
- **Deploy:** align with DSRG; remediate drift finding F-P1-008 before production voice activation.