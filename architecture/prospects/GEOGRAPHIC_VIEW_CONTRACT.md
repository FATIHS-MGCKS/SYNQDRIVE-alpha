# PRS — geographic view contract

**Owner:** PRS-OD-017

## Existing infrastructure (verified)

| Capability | Location |
|------------|----------|
| Mapbox token resolution | `backend` station/vendor mapbox services; env `MAPBOX_*` / `VITE_*` chain |
| Forward geocoding pattern | `stations.service` geocode helper (relevance threshold, country filter) |
| Frontend Mapbox GL | Master/rental maps; glass control styling in `theme.css` |

**PRS approach:** Reuse Mapbox stack via shared geocoding utility (new thin PRS geocode service in P5 — not new paid provider).

## Prospect location model

- `ProspectLocation` with `latitude`, `longitude`, `geocodeSource`, `geocodeAccuracy`, `verifiedAt`, `unlocatedReason`.
- **No fabricated coordinates** — null until geocode succeeds or manual pin with audit.

## Behaviors

- Re-geocode on admitted address change (async job).
- Map clustering client-side with server-filtered prospect lists (bbox + status filters).
- Privacy: map view requires `prospects.read`; no public embed.

## Open parameters

Geocoding rate limits, cache TTL — [OPEN_PARAMETERS_REGISTER.md](OPEN_PARAMETERS_REGISTER.md).