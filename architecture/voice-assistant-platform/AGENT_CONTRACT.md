# Voice Assistant Platform — Agent Contract

- **Domain:** Core — inject `VOICE_BOOKING_READ_PORT` in MCP gateway consumers, not `BookingsService`.
- **Writes:** MCP write tools remain approval/confirmation gated; business mutations must go through domain services.
- **Communication:** Org conversation UX is canonical in **Communication Center**; do not revive parallel voice conversation lists.
- **Providers:** Use DIMO MCP for DIMO work only; Twilio/ElevenLabs — no ad-hoc fallback when integrated path exists; respect feature flags and staging gates.
- **P0 baseline:** Read [CURRENT_STATE.md](CURRENT_STATE.md) and [FINDINGS_REGISTER.md](FINDINGS_REGISTER.md) before substantive voice work.
- **Promotion:** Remains `AUDIT_IN_PROGRESS` until `MODULE_AUTHORITY_STANDARD.md` gate met (full Production voice baseline + closed NO-GO).