# Independent architecture review — MOI mandatory gaps A–D

| Verdict | **APPROVE** |
|---------|-------------|

| Finding | Disposition |
|---------|-------------|
| Integration candidate cert binds ledger sha256 at exact commit | Accept |
| Intent persist limited to trusted actors + main + `intents/` paths | Accept |
| Live queue workflow uses documented concurrency group | Accept |
| Privileged merge remains disabled by default | Accept |
| `contents: write` on integration/reconcile — persist guardrails documented | Accept (Owner branch rules may still gate push) |