# EMI — Domain Lifecycle Contract (target)

Per **EMI-OD-003** and **EMI-OD-004**.

## Global uniqueness

- **Canonical:** one global claim per DNS apex (and provider registration) regardless of org.  
- **Admission:** transaction-safe check before `registerDomain` + Resend API call.  
- **Conflict:** reject with Master-visible claim record; no second org binding.

## Lifecycle states

Align with `OrgEmailDomainStatus`: `PENDING_DNS` → `VERIFYING` → `VERIFIED` | `FAILED`; `NOT_CONFIGURED` for edge cases.

| Transition | Actor | Provider |
|------------|-------|----------|
| Register | Org admin (entitled) | `POST` domain → Resend create |
| Verify | Org admin / scheduled job | `POST` verify |
| Activate | Org admin | Sets active domain; may set `CUSTOM_DOMAIN` mode |
| Suspend | System (quota/reputation) or Master | Deactivate send |
| Delete | Org admin | DB + provider delete (P2 must define provider cleanup) |
| Offboard | Org termination workflow | Release global claim after cooldown |

## Capacity (Free tier)

- Track provider domain count against plan limit; block registration when at capacity unless platform priority slot reserved.  
- **Owner approval** required before Resend plan upgrade.

## Fail-closed send (OD-004)

If `CUSTOM_DOMAIN` mode and no valid active verified domain: **do not send**; surface errors in Org CC Email + Master EMC tenant view.