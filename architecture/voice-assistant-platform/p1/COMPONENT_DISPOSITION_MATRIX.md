# VAI P1 — Component disposition matrix (100)
**COMPONENT_DISPOSITION_COVERAGE=100/100**

| ID | Name | Layer | Location | P0 | Target disposition | Target authority | Notes |
|----|------|-------|----------|-----|-------------------|------------------|-------|
| B01 | VoiceAssistantModule | Backend | backend/modules | IU | **RETAIN** | Voice Core |  |
| B02 | VoiceAssistantService | Backend | backend/modules | IU | **REFACTOR** | Voice Core | F-P2-002 |
| B03 | Voice domain utilities | Backend | backend/modules | IU | **RETAIN** | Voice Core |  |
| B04 | Voice permissions | Backend | backend/modules | PI | **HARDEN** | Voice Core |  |
| B05 | Agent deployment | Backend | backend/modules | IU | **RETAIN** | Voice Provisioning |  |
| B06 | CP repository | Backend | backend/modules | IU | **RETAIN** | Voice Control Plane | COL-05 |
| B07 | Audit persistence | Backend | backend/modules | IU | **CONSOLIDATE** | Voice Audit | COL-03 |
| B08 | CP admin service | Backend | backend/modules | IU | **REFACTOR** | Voice Control Plane | COL-05 |
| B09 | EL ProviderAdapter | Backend | backend/modules | IU | **RETAIN** | ElevenLabs | COL-04 |
| B10 | EL legacy service | Backend | backend/modules | LEG | **RETIRE** | ElevenLabs | COL-04 |
| B11 | EL Twilio import | Backend | backend/modules | IU | **HARDEN** | Voice Provisioning | ODC-001 |
| B12 | Twilio module | Backend | backend/modules | IU | **RETAIN** | Twilio |  |
| B13 | Twilio telephony | Backend | backend/modules | IU | **RETAIN** | Twilio |  |
| B14 | TwiML bridge | Backend | backend/modules | LEG | **REPLACE** | Twilio | ODC-001 |
| B15 | Twilio provision | Backend | backend/modules | IU | **HARDEN** | Twilio |  |
| B16 | Twilio webhook svc | Backend | backend/modules | VA | **HARDEN** | Twilio | F-P2-011 |
| B17 | Call orchestration | Backend | backend/modules | DIS | **HARDEN** | Voice Runtime | F-P0-002 |
| B18 | Staging matrix | Backend | backend/modules | IU | **RETAIN** | Voice QA |  |
| R01 | Tenant voice HTTP | HTTP | controllers | IU | **HARDEN** | Voice HTTP | F-P1-001 |
| R02 | Legacy admin HTTP | HTTP | controllers | IU | **RETIRE** | Voice HTTP | COL-05 |
| R03 | CP admin HTTP | HTTP | controllers | IU | **RETAIN** | Voice Control Plane |  |
| R04 | Agent deploy HTTP | HTTP | controllers | IU | **RETAIN** | Voice Provisioning |  |
| R05 | Twilio prov HTTP | HTTP | controllers | IU | **HARDEN** | Twilio |  |
| R06 | EL import HTTP | HTTP | controllers | IU | **HARDEN** | ElevenLabs |  |
| R07 | Billing HTTP | HTTP | controllers | IU | **CONSOLIDATE** | Commercial | COL-02 |
| R08 | Protection HTTP | HTTP | controllers | IU | **RETAIN** | Protection |  |
| R09 | Twilio webhook HTTP | HTTP | controllers | VA | **HARDEN** | Twilio | F-P0-003 |
| R10 | EL webhook HTTP | HTTP | controllers | IU | **HARDEN** | ElevenLabs | F-P0-003 |
| R11 | MCP gateway HTTP | HTTP | controllers | DIS | **HARDEN** | Voice MCP | F-P1-002 |
| R12 | MCP approval HTTP | HTTP | controllers | IU | **RETAIN** | Voice MCP |  |
| P01 | Prisma VoiceAssistant | Persistence | schema | VA | **RETAIN** | Voice Data |  |
| P02 | Prisma VoiceConversation | Persistence | schema | VA | **HARDEN** | Voice Data | COL-01 |
| P03 | Prisma VoiceSubscription | Persistence | schema | VA | **HARDEN** | Voice Data | COL-02 |
| P04 | Prisma VoiceProviderAccount | Persistence | schema | VA | **RETAIN** | Voice Data |  |
| P05 | Prisma VoicePhoneNumber | Persistence | schema | VA | **RETAIN** | Voice Data |  |
| P06 | Prisma VoiceAgentDeployment | Persistence | schema | VA | **RETAIN** | Voice Data |  |
| P07 | Prisma VoiceProvisioningJob | Persistence | schema | VA | **RETAIN** | Voice Data |  |
| P08 | Prisma VoiceProviderWebhookEvent | Persistence | schema | VA | **RETAIN** | Voice Data | COL-03 |
| P09 | Prisma VoiceUsageEvent | Persistence | schema | VA | **HARDEN** | Voice Data |  |
| P10 | Prisma VoiceBillingPeriod | Persistence | schema | VA | **RETAIN** | Voice Data |  |
| P11 | Prisma VoiceBudgetPolicy | Persistence | schema | VA | **RETAIN** | Voice Data |  |
| P12 | Prisma VoiceProtectionOverride | Persistence | schema | VA | **RETAIN** | Voice Data |  |
| P13 | Prisma VoiceProtectionAuditEvent | Persistence | schema | VA | **RETAIN** | Voice Data |  |
| P14 | Prisma VoiceBudgetWarningState | Persistence | schema | VA | **RETAIN** | Voice Data |  |
| P15 | Prisma VoiceToolExecution | Persistence | schema | VA | **RETAIN** | Voice Data |  |
| P16 | Prisma VoiceApprovalRequest | Persistence | schema | VA | **RETAIN** | Voice Data |  |
| P17 | Prisma VoiceTestRun | Persistence | schema | VA | **RETAIN** | Voice Data |  |
| A01 | Adapter slice A01 | Adapter | integration | IU | **RETAIN** | Provider |  |
| A02 | Adapter slice A02 | Adapter | integration | IU | **RETAIN** | Provider |  |
| A03 | Adapter slice A03 | Adapter | integration | IU | **RETAIN** | Provider |  |
| A04 | Adapter slice A04 | Adapter | integration | IU | **RETAIN** | Provider |  |
| A05 | Adapter slice A05 | Adapter | integration | IU | **RETAIN** | Provider |  |
| A06 | Adapter slice A06 | Adapter | integration | IU | **RETAIN** | Provider |  |
| A07 | Adapter slice A07 | Adapter | integration | IU | **CONSOLIDATE** | Provider |  |
| A08 | Adapter slice A08 | Adapter | integration | IU | **RETIRE** | Provider |  |
| A09 | Adapter slice A09 | Adapter | integration | IU | **RETAIN** | Provider |  |
| A10 | Adapter slice A10 | Adapter | integration | IU | **RETAIN** | Provider |  |
| A11 | Adapter slice A11 | Adapter | integration | IU | **RETAIN** | Provider |  |
| A12 | Adapter slice A12 | Adapter | integration | IU | **RETAIN** | Provider |  |
| A13 | Adapter slice A13 | Adapter | integration | IU | **RETAIN** | Provider |  |
| A14 | Adapter slice A14 | Adapter | integration | IU | **RETAIN** | Provider |  |
| Q01 | Worker Q01 | Workers | workers | VA | **RETAIN** | Voice Runtime |  |
| Q02 | Worker Q02 | Workers | workers | VA | **RETAIN** | Voice Runtime |  |
| Q03 | Worker Q03 | Workers | workers | VA | **RETAIN** | Voice Runtime |  |
| Q04 | Worker Q04 | Workers | workers | IU | **RETAIN** | Voice Runtime |  |
| M01 | Master FE M01 | Master FE | frontend/master | IU | **REPLACE** | Master UX | F-P1-006 |
| M02 | Master FE M02 | Master FE | frontend/master | IU | **REFACTOR** | Master UX | F-P1-006 |
| M03 | Master FE M03 | Master FE | frontend/master | IU | **RETAIN** | Master UX | F-P1-006 |
| M04 | Master FE M04 | Master FE | frontend/master | IU | **RETAIN** | Master UX | F-P1-006 |
| M05 | Master FE M05 | Master FE | frontend/master | IU | **REFACTOR** | Master UX | F-P1-006 |
| M06 | Master FE M06 | Master FE | frontend/master | IU | **HARDEN** | Master UX | F-P1-006 |
| M07 | Master FE M07 | Master FE | frontend/master | IU | **RETAIN** | Master UX | F-P1-006 |
| M08 | Master FE M08 | Master FE | frontend/master | IU | **RETAIN** | Master UX | F-P1-006 |
| O01 | Org voice O01 | Org FE | frontend/rental | IU | **REFACTOR** | Org Voice | X-02 |
| O02 | Org voice O02 | Org FE | frontend/rental | IU | **RETAIN** | Org Voice | X-02 |
| O03 | Org voice O03 | Org FE | frontend/rental | IU | **RETAIN** | Org Voice | X-02 |
| O04 | Org voice O04 | Org FE | frontend/rental | IU | **RETAIN** | Org Voice | X-02 |
| O05 | Org voice O05 | Org FE | frontend/rental | IU | **REFACTOR** | Org Voice | X-02 |
| O06 | Org voice O06 | Org FE | frontend/rental | IU | **RETAIN** | Org Voice | X-02 |
| O07 | Org voice O07 | Org FE | frontend/rental | IU | **RETAIN** | Org Voice | X-02 |
| O08 | Org voice O08 | Org FE | frontend/rental | IU | **RETAIN** | Org Voice | X-02 |
| O09 | Org voice O09 | Org FE | frontend/rental | IU | **RETAIN** | Org Voice | X-02 |
| H01 | Cross util H01 | Cross-cutting | config/auth | IU | **RETAIN** | Platform |  |
| H02 | Cross util H02 | Cross-cutting | config/auth | IU | **CONSOLIDATE** | Platform | F-P2-005 |
| H03 | Cross util H03 | Cross-cutting | config/auth | IU | **RETAIN** | Platform |  |
| X01 | Cross util X01 | Cross-cutting | config/auth | IU | **HARDEN** | Platform | F-P0-002 |
| X02 | Cross util X02 | Cross-cutting | config/auth | IU | **RETAIN** | Platform |  |
| X03 | Cross util X03 | Cross-cutting | config/auth | IU | **HARDEN** | Platform | F-P1-001 |
| C01 | CC slice C01 | Communication | communication | IU | **RETAIN** | Communication | COL-01 |
| C02 | CC slice C02 | Communication | communication | IU | **RETAIN** | Communication | COL-01 |
| C03 | CC slice C03 | Communication | communication | IU | **RETAIN** | Communication | COL-01 |
| C04 | CC slice C04 | Communication | communication | IU | **RETAIN** | Communication | COL-01 |
| G01 | MCP slice G01 | MCP | mcp | IU | **HARDEN** | Voice MCP | COL-06 |
| G02 | MCP slice G02 | MCP | mcp | IU | **HARDEN** | Voice MCP | COL-06 |
| G03 | MCP slice G03 | MCP | mcp | IU | **HARDEN** | Voice MCP | COL-06 |
| G04 | MCP slice G04 | MCP | mcp | VA | **RETAIN** | Voice MCP | COL-06 |
| MISSING-01 | Media Streams | — | n/a | MISSING | **CREATE** | Voice Provider | ODC-001 |
| MISSING-02 | EL Node SDK | — | n/a | MISSING | **CREATE** | Voice Provider | ODC-001 |
| MISSING-03 | Browser Twilio SDK | — | n/a | MISSING | **CREATE** | Voice Provider | ODC-001 |
| MISSING-04 | SIP trunk | — | n/a | MISSING | **CREATE** | Voice Provider | ODC-001 |

## Totals
| Disposition | Count |
|-----------|------:|
| RETAIN | 61 |
| HARDEN | 20 |
| REFACTOR | 6 |
| CONSOLIDATE | 4 |
| REPLACE | 2 |
| RETIRE | 3 |
| CREATE | 4 |
