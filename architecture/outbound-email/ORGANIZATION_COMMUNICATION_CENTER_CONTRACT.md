# EMI — Organization Communication Center Contract (target)

Per **EMI-OD-008** (Owner amendment).

## Canonical surface

**Navigation:** Organization Admin → **Communication Center** → **Channels** → **Email**

**Route target (target):** `/communication-center` with channel `email` active (exact path from `routes` / Communication Center shell — implement in P2).

## Mandatory functional coverage

| Capability | Current primary location | Target |
|------------|-------------------------|--------|
| Integration overview | Split CC pane + settings tab | CC Email channel home |
| Add-on / entitlement | Missing / indirect | CC Email status card |
| Domain register/verify | `EmailVersandTab` | CC Email |
| DNS instructions | `EmailVersandTab` | CC Email |
| Sender & Reply-To | `EmailVersandTab` | CC Email |
| Branding / signature | `EmailVersandTab` | CC Email |
| Templates / events | Partial settings | CC Email |
| Test send | Org email API + UI | CC Email |
| Delivery history | `EmailVersandTab` / APIs | CC Email |
| Usage / quotas | Missing | CC Email |
| Subscription info | Billing surfaces | CC Email read + link to Billing |
| Errors / recovery | Partial | CC Email diagnostics |
| Deactivate / offboard | Domain UI | CC Email |

**Today:** `CommunicationChannelEmailPane` is read-only with deep link to settings — **must not remain** in target state.

## Prohibited competing surfaces

- Organization settings tab **`email-versand`** (`EmailVersandTab`) — retire after parity  
- Duplicate menu entries under Settings → Email

## Permissions

Preserve `organization:email:read` / write splits per existing API guards; no credential endpoints exposed to frontend.