# GENESIS BRAIN — Human Intelligence & Cyber Fortress X Architecture Guide

## Overview

GENESIS BRAIN operates inside the unified TypeScript/Express/React host application as a **14-engine cognitive pipeline** orchestrated by `BrainController` (`PIPELINE_ORDER` in `src/brain/controller.ts`) and wrapped by `GenesisHostAdapter` (`src/brain/hostAdapter.ts`):

1. `security` — Security & Governance Firewall (SSRF, traversal, injection, secret redaction, RBAC)
2. `multimodal` — Multimodal Inspection (CSV, JSON, code, binary magic-header metadata)
3. `intelligence` — Intent, Ambiguity, Multilingual Signals & Strategy Routing
4. `memory` — Scoped Knowledge Store with TTL, cosine/hybrid recall & opt-out enforcement
5. `research` — Source-verified Grounded Research & Citation Tiering
6. `reasoning` — Safe Recursive-Descent Math, Calculus, Causal DAGs & Complexity Audits
7. `prediction` — Time-Series Ensemble, ACF Seasonality, Bayes, Monte Carlo, Calibration & Drift
8. `human_social` — **Engine 14: Human Behavior & Social Intelligence**
9. `cyber` — **Engine 13 v2.0.0: Cyber Fortress X Intelligence & Defense**
10. `decision` — MCDA, CARA Expected Utility, Game Theory, EVPI & Human-Centered Constraints
11. `action` — Sandboxed Tool Execution with RBAC & ApprovalManager Gates
12. `verification` — Cross-Engine Consistency, Scope Integrity & Evidence Verification
13. `learning` — Adaptive Feedback & Approval-Gated Knowledge Promotion
14. `evolution` — 12-Case Benchmark Suite & Trace Diagnostics

---

## Engine 14 — Human Behavior & Social Intelligence (`src/brain/modules/humanSocial.ts`)

### Core Capabilities
- **Nuanced Understanding**: Detects frustration, stress, urgency, curiosity, playfulness, irony/sarcasm, and hedged/indirect phrasing with exact quoted evidence excerpts (`evidenceQuotes`).
- **Support-Need Classification**: Distinguishes `being_heard`, `emotional_support`, `conflict_mediation`, `boundary_clarity`, `practical_advice`, and `information` so responses avoid unwanted lecturing when a user only needs acknowledgment or clear boundaries.
- **Transparent AI Identity & Anti-Manipulation**: Always emits `aiIdentityDisclosed: true`, avoids simulating human emotions/relationships, never triggers clinical or psychiatric diagnoses (`clinicalDiagnosisAttempted: false`), and separates `observations`, `evidence`, `assumptions`, and `alternativeExplanations`.
- **Configurable Style & Social Context**: Supports 8 styles (`professional`, `friendly`, `casual`, `serious`, `humorous`, `supportive`, `executive`, `coaching`), `concise | balanced | detailed` directness, `none | light | witty` humor, and cultural caveats without stereotyping.
- **Privacy Opt-Out & User Control**: Stored via `JsonFileHumanProfileStore` (`.brain-data/human-social.json`) and API routes `/api/brain/human/*`. Setting `allowMemoryRetention: false` immediately purges saved notes and instructs `BrainController` to skip writing task memories (`memoriesStored.length === 0`).
- **Social-Engineering Pretext Bridge**: Flags BEC/authority urgency/MFA-bypass coercion patterns and passes high-risk considerations directly into `DecisionModule` and `VerificationEngine`.

---

## Cyber Fortress X — Engine 13 v2.0.0 (`src/brain/modules/cyber.ts`)

### Defensive & Governance Capabilities
- **SAST & Cryptographic / PQC Auditing**: Detects SQLi (CWE-89), command injection (CWE-78), unsafe eval (CWE-95), hardcoded credentials (CWE-798), legacy algorithms (MD5, SHA-1, RC4, TLS 1.0/1.1, RSA < 2048b), and scores NIST FIPS 203/204/205 readiness.
- **SBOM & Supply-Chain Analysis**: Audits dependency manifests (`analyzeSbomAndSupplyChain`) for known high-priority CVEs and unpinned/floating constraints (`^`, `~`, `*`, `latest`).
- **Cloud IAM, Kubernetes, CI/CD & AI/LLM Checks**: Flags wildcard IAM actions, privileged containers (`privileged: true`, `hostNetwork`), `pull_request_target` / unpinned CI actions, and untrusted prompt concatenation patterns.
- **Zero-Trust Posture & Attack-Path Graphs**: Evaluates MFA/segmentation/least-privilege posture and computes deterministic entry -> pivot -> privilege -> crown-jewel choke paths.
- **CTI/IOC, Expanded SOC/SIEM & Custom YARA**: Correlates IOCs, deduplicates repeated SOC alerts, separates non-proof behavioral anomalies (`SIEM-BEHAVIOR-INDICATOR-08`), evaluates custom YARA string signatures via static non-executing inspection, and maintains tamper-evident SHA-256 DFIR chain-of-custody records.
- **Purple-Team Validation, Approval-Gated SOAR & Emergency Stop**: Maps MITRE ATT&CK telemetry coverage gaps (`runPurpleTeamExercise`), stages containment playbooks through `ApprovalManager`, enforces a 60 assessments/minute ceiling, and supports an admin-only Emergency Stop kill switch (`/api/brain/cyber/governance/emergency-stop`).
- **Critical-Infrastructure Non-Disruptive Guard**: `healthcare_medical`, `ics_ot`, `energy_grid`, and `government_defense` force `allowIntrusive = false` and `non_disruptive_enforced`.

---

## Honest External Adapter Boundaries

Local analyzers operate deterministically and do **not** simulate external infrastructure. Capabilities requiring external infrastructure report `adapter_required` / `external_tool_required` in `CapabilityRegistry` and `CyberGovernanceState.externalConnectors`:
- Live SIEM / Splunk / Elastic streaming connector
- Live EDR host quarantine agent
- Air-gapped dynamic malware detonation sandbox VM
- Hardware KMS / Vault credential rotation API
- Audio prosody & facial-expression emotion analysis (metadata inspection only locally)

---

## RBAC Summary & Rollback Plan

- **Role Enforcement**: `developer` / `operator` can run defensive assessments, purple-team exercises, update their own communication profile, and engage Emergency Stop (`cyber:authorized_test` / `cyber:write` depending on endpoint); only `admin` (`approval:grant`) can clear Emergency Stop, authorize intrusive lab scopes, or approve staged SOAR/learning/action requests.
- **Rollback**:
  1. Runtime configuration and state are persisted locally under `.brain-data/` (`human-social.json`, `cyber.json`, `memory.json`, `learning.json`, `forecasts.json`, `evolution.json`, `audit.json`) and can be backed up or restored via `GenesisHostAdapter.exportHostBackup()`.
  2. Git/workspace rollback restores pre-upgrade files cleanly without external database migrations.

---

## Verification Commands

```bash
npm run lint
npm run build
npx tsx --test tests/genesis.test.ts
```
