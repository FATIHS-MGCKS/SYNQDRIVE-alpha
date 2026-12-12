# VAI P1 — Owner Decision Package (21 — konsolidiert)

**Status (2026-12-12):** **21/21 Owner-Entscheidungen empfangen und konsolidiert** — siehe [`decisions/DECISION_REGISTER.md`](../decisions/DECISION_REGISTER.md) und [`OWNER_DECISION_COVERAGE_MATRIX.md`](OWNER_DECISION_COVERAGE_MATRIX.md).  
**Historische P1-Vorschläge (ungenehmigt):** unten und [`decisions/P1_HISTORICAL_RECOMMENDATIONS.md`](../decisions/P1_HISTORICAL_RECOMMENDATIONS.md).  
**Sprache:** Geschäftliche Erklärung **Deutsch**; technischer Kontext Englisch in verlinkten P1-Dokumenten.

## Konsolidierte Owner-Entscheidungen (Kurz)

| ID | Status | Option |
|----|--------|--------|
| ODC-VAI-001 | APPROVED_CONDITIONAL | F+ |
| ODC-VAI-002 | APPROVED | E (Automated Self-Service; initial EUR 0.00) |
| ODC-VAI-003..008 | APPROVED | C, B+, B, C+, B+, B+ |
| ODC-VAI-COM-01..13 | APPROVED | D+, D, C+, C+, D, D, B++, D, D, C, C+, C+, C+ |

**Implementierung / Merge / Produktion:** weiterhin **NICHT** autorisiert. **NO-GO** unverändert.

## Entscheidungsreihenfolge (Implementierung — Vorschlag)

1. **ODC-VAI-001** Topologie → 2. **ODC-VAI-003** Entitlement → 3. **ODC-VAI-005** Billing → 4. **ODC-VAI-COM-01..04** Trial-Limits → 5. **ODC-VAI-004** Master UX → 6. **ODC-VAI-007** MCP → 7. **ODC-VAI-002** Produktionsaktivierung → übrige COM/COM-Parameter

---

## Historischer P1-Entwurf (SUPERSEDED 2026-12-12)

**Bindend:** nur [`decisions/DECISION_REGISTER.md`](../decisions/DECISION_REGISTER.md) § P1 Owner decisions (consolidated). Abschnitte unten dokumentieren **Optionen und Koordinator-Empfehlungen vor Owner-Review** — nicht den aktuellen Genehmigungsstand.

## Technische Architektur

### ODC-VAI-001 — Ziel-Telefonie-Topologie

**Geschäftlich (DE):** Wie werden Telefonanrufe technisch zwischen Twilio und ElevenLabs geroutet — über SynqDrive, über ElevenLabs-nativ oder hybrid? Diese Entscheidung beeinflusst Kosten, Ausfallsicherheit, Testbarkeit und Migration bestehender Nummern.

**Optionen:** A Legacy TwiML · B EL-native Import · C SynqDrive-Orchestrierung · D Media Streams · E SIP · **F Hybrid (empfohlen, ungenehmigt)**

**Empfehlung:** **F** — schrittweise Aktivierung pro Organisation; Default sicher (A).  
**Evidenz:** **BLOCKED** bis DEFERRAL-03/04.  
**Folgen Zustimmung:** Migrationsplan + Provisioning-Guards; **Ablehnung:** nur A weiterpflegen.

### ODC-VAI-002 — Produktions-Aktivierungsgate

**Geschäftlich (DE):** Unter welchen Bedingungen dürfen Voice-Flags auf Produktion scharf geschaltet werden?

**Optionen:** Einzel-Org-Canary · Master-Schalter · gestufte Checkliste (Zertifizierung + Owner-Freigabe).

**Empfehlung:** Canary + Checkliste; NO-GO bleibt bis PSTN-Nachweis.  
**Evidenz:** DEFERRAL-01, 04.

### ODC-VAI-003 — Entitlement-Modell

**Geschäftlich (DE):** Wie wird sichergestellt, dass nur zahlende bzw. berechtigte Organisationen Voice nutzen?

**Optionen:** Nur RBAC · **Plattform-Addon `addon.voice_agent` an HTTP-Grenze (empfohlen)** · Hybrid.

**Empfehlung:** Server-seitiger Addon-Guard + RBAC (VAI-F-P1-001).  
**Cross-WS:** Billing/Pricebook.

### ODC-VAI-004 — Master-Admin-Produktform

**Geschäftlich (DE):** Professionelles **Voice Infrastructure Control Center** statt Debug-Tabellen.

**Optionen:** Incremental polish · **Dediziertes Control Center (empfohlen)** · Externes Ops-Tool.

**Empfehlung:** Control Center IA (siehe `MASTER_ADMIN_VOICE_CONTROL_CENTER.md`).  
**Evidenz:** DEFERRAL-06 für visuelle Abnahme.

### ODC-VAI-005 — Billing-Abgleich

**Geschäftlich (DE):** Wo liegt die finanzielle Wahrheit — Stripe-Abonnement oder Voice-Minutenbuch?

**Optionen:** Stripe allein · **Pricebook + Stripe + Voice-Ledger Abgleich (empfohlen)**.

**Evidenz:** DEFERRAL-05.

### ODC-VAI-006 — Aufbewahrung Aufzeichnung/Transkript

**Geschäftlich (DE):** GDPR-konforme Aufbewahrung und Löschfristen.

**Optionen:** Kurz · Standard 90d · Org-konfigurierbar mit Maxima.

**Empfehlung:** ODC mit Legal Review; technische Hooks in `voice-retention`.

### ODC-VAI-007 — MCP-Schreibzugriff

**Geschäftlich (DE):** Dürfen Agenten Buchungen ändern oder nur lesen?

**Optionen:** Read-only · **Write mit Bestätigung (empfohlen für Phase 2+)** · Volle Writes.

**Empfehlung:** Read-only Produktionsstart; Writes nach ODC + Rental-Ports.

### ODC-VAI-008 — i18n Master Control Plane

**Geschäftlich (DE):** Neun Sprachen auch für Master Voice UI.

**Optionen:** DE-only · **9 Locales (empfohlen)** · EN-only Master.

---

## Kommerziell (ODC-VAI-COM-01 .. 13)

| ID | Titel (DE) | Kernfrage | Empfehlung (ungenehmigt) |
|----|------------|-----------|--------------------------|
| ODC-VAI-COM-01 | Trial vs Testkontingent | Zeit vs Minuten vs Simulation | **Hybrid: Simulation + begrenzte Minuten** |
| ODC-VAI-COM-02 | Trial-Berechtigung | Wer darf testen? | Aktive Org + kein Missbrauch-Flag |
| ODC-VAI-COM-03 | Trial-Dauer/Minuten | Parameter | **Owner legt in Pricebook fest — keine Werte in P1** |
| ODC-VAI-COM-04 | Provider-Kostenlimit | Cap pro Org Trial | **Pflicht** — kein unbegrenztes Provider-Spending |
| ODC-VAI-COM-05 | Preismodell | Fix vs Usage | Basis + Inklusivminuten + Overage |
| ODC-VAI-COM-06 | Nummerngebühren | Durchreichen? | Transparent ausgewiesen optional |
| ODC-VAI-COM-07 | Aktivierung / Conversion | Stripe Flow | Billing-Standard-Checkout |
| ODC-VAI-COM-08 | Sperre nach Limit | Verhalten | Grace read-only + block neue Calls |
| ODC-VAI-COM-09 | Usage-Abgleich | Abgebrochene Calls | Klare Regeln in Target Metering Doc |
| ODC-VAI-COM-10 | Stripe/Pricebook | Mapping | **Kanonische Billing-Authority** |
| ODC-VAI-COM-11 | Master-Preis-UI | OR-VAI-CR-03 | Pricebook-Editor — kein paralleles Store |
| ODC-VAI-COM-12 | Margen-Sicht | Master Reporting | Geschätzt vs reconciled kennzeichnen |
| ODC-VAI-COM-13 | Missbrauch Free-Test | Concurrency/Destinations | Rate limits + destination policy |

**OR-VAI-CR-01..03** bleiben bindende Produktanforderungen; **keine** numerischen Preise genehmigt.

### ODC-VAI-COM-01 — Free Trial vs Free-Test-Kontingent

**Geschäftlich (DE):** Soll Kunden ein zeitlich begrenzter Test, ein Minutenkontingent, reine Browser-Simulation oder eine Kombination angeboten werden — ohne unbegrenzte Provider-Kosten?  
**Optionen:** Nur Zeit · Nur Minuten · Nur Simulation · Hybrid. **Empfehlung:** Hybrid (Simulation + optional begrenzte PSTN-Minuten). **Evidenz:** EVIDENCE_SUFFICIENT für Architektur; Parameter **ungenehmigt**. **Folge Genehmigung:** OR-VAI-CR-02 erfüllbar mit Spend-Cap (COM-04). **Ablehnung:** Risiko Missbrauch oder zu schwacher Produkt-Test.

### ODC-VAI-COM-02 — Trial-Berechtigung

**Geschäftlich (DE):** Welche Organisationen dürfen den kostenlosen Test starten (Tarif, Allowlist, Status)?  
**Empfehlung:** Aktive Org + kein Missbrauch-Flag; Master-Override für Support. **Sicherheit:** Trial ohne Entitlement darf keine Writes auslösen.

### ODC-VAI-COM-03 — Trial-Dauer und Inklusivminuten

**Geschäftlich (DE):** Konkrete Zahlen für Dauer und Freiminuten.  
**Empfehlung:** Konfiguration ausschließlich über **Pricebook** (OR-VAI-CR-03); P1 definiert **keine** Werte.

### ODC-VAI-COM-04 — Provider-Kostenlimit im Trial

**Geschäftlich (DE):** Harte Obergrenze für Twilio/ElevenLabs-Kosten pro Trial-Organisation.  
**Empfehlung:** **Pflicht** — technische Budget-Policy + Abbruch bei Cap. **Evidenz:** EVIDENCE_SUFFICIENT.

### ODC-VAI-COM-05 — Preismodell Paid Add-on

**Geschäftlich (DE):** OR-VAI-CR-01 — Abrechnungsmodell für das kostenpflichtige Voice-Add-on.  
**Empfehlung:** Monatsbasis + Inklusivminuten + Overage (siehe `COMMERCIAL_TARGET_ARCHITECTURE.md`). **Ablehnung Fix-only:** schlechte Passung zu Minutenverbrauch.

### ODC-VAI-COM-06 — Nummerngebühren

**Geschäftlich (DE):** Werden laufende Nummernkosten separat ausgewiesen oder eingepreist?  
**Empfehlung:** Transparente optionale Pass-through-Zeile; keine parallele Preisautorität.

### ODC-VAI-COM-07 — Aktivierung und Trial-zu-Bezahlt

**Geschäftlich (DE):** Wie läuft Übergang von Trial zu bezahltem Abo über kanonisches Billing?  
**Empfehlung:** Standard-Stripe-Checkout über Billing-Modul; Trial-Daten bleiben erhalten.

### ODC-VAI-COM-08 — Sperre nach Limit / Zahlungsausfall

**Geschäftlich (DE):** Verhalten bei Limit oder Nichtzahlung.  
**Empfehlung:** Neue Calls blockieren; Admin-Lesezugriff und Abrechnungskorrektur bleiben.

### ODC-VAI-COM-09 — Usage-Abgleich

**Geschäftlich (DE):** Wie werden abgebrochene, fehlgeschlagene oder weitergeleitete Anrufe abgerechnet?  
**Empfehlung:** Regeln in Metering-Target; einheitliche Billable-Seconds-Definition.

### ODC-VAI-COM-10 — Währung, Steuer, Stripe/Pricebook

**Geschäftlich (DE):** Anbindung an kanonische Billing- und Pricebook-Autorität (kein Voice-eigenes SKU-SSOT).  
**Empfehlung:** **Kanonische Billing-Authority**; **Evidenz:** DEFERRAL-05 bis Mapping verifiziert.

### ODC-VAI-COM-11 — Master-Admin Preis-UI

**Geschäftlich (DE):** OR-VAI-CR-03 — Owner-konfigurierbare Voice-Preise im Master Admin.  
**Empfehlung:** Pricebook-Editor im Control Center; keine parallele Datenbank für Preise.

### ODC-VAI-COM-12 — Kosten- und Margen-Sicht

**Geschäftlich (DE):** Sichtbarkeit Provider-Kosten vs. Kundenumsatz für Platform-Betrieb.  
**Empfehlung:** Geschätzt vs. abgeglichen kennzeichnen; keine Zertifizierung ohne Reconciliation-Evidenz.

### ODC-VAI-COM-13 — Missbrauchsprävention Free-Test

**Geschäftlich (DE):** Begrenzung paralleler Anrufe und Zielrufnummern im Trial.  
**Empfehlung:** Rate Limits + Destination-Policy + Wiederholungs-Trial-Schutz.

---

## Technische ODC — Pflichtfelder (Kurzmatrix)

| ID | P0 Findings | Sicherheit | Kommerziell | Evidenz | Empfehlung | Akzeptanznachweis (künftig) |
|----|-------------|------------|-------------|---------|------------|------------------------------|
| ODC-VAI-001 | F-P0-002, F-P1-005 | Webhook-Auth, Isolation | Provider-Kosten | DEFERRAL-03/04 | Hybrid F | PSTN-Canary + Inventory |
| ODC-VAI-002 | F-P0-001/002/003 | Kill-Switch | Umsatzrisiko | DEFERRAL-01/04 | Canary+Checkliste | Prod-Flag-Policy + E2E |
| ODC-VAI-003 | F-P1-001, F-P2-009 | Fail-closed | Paid gate | EVIDENCE_SUFFICIENT | Addon-Guard | Entitlement-Tests |
| ODC-VAI-004 | F-P1-006 | MFA für Secrets | — | DEFERRAL-06 | Control Center | UX-Abnahme 9 Locales Master |
| ODC-VAI-005 | F-P2-009, COL-02 | — | SKU/Minuten | DEFERRAL-05 | Reconciliation | Billing integration tests |
| ODC-VAI-006 | Compliance audit | PII/Retention | — | Legal review | Org-Max + Default | Retention-Tests |
| ODC-VAI-007 | F-P1-002, COL-06 | Tool auth | Haftung Writes | EVIDENCE_SUFFICIENT | Read-only Start | MCP security suite |
| ODC-VAI-008 | F-P3-001 | — | — | EVIDENCE_SUFFICIENT | 9 Locales Master | i18n:check master.voice |

---

## Zusammenfassung

| Metrik | Wert |
|--------|------|
| Kandidaten gesamt | **21** |
| In Konsolidierung 2026-12-12 genehmigt | **21** (1× conditional: ODC-VAI-001) |
| P1-Entwurfsoperation (historisch) genehmigt | **0** |
| Neue IDs erfunden | **0** |