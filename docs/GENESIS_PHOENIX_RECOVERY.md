# GENESIS BRAIN — Engine 15: Phoenix Recovery & Digital Identity Protection

## Overview
**Phoenix Recovery (`phoenix_recovery`)** is integrated directly into the 15-engine GENESIS BRAIN pipeline (`PIPELINE_ORDER`: Stage 8, between `cyber` and `reasoning`). It assists users and operators with legitimate account recovery readiness, official provider workflows, compromised-account containment, and secret-free support preparation without ever acting as a separate assistant or bypassing provider security controls.

## Supported Coverage
- **9 Account Categories**: `email`, `social_media`, `banking`, `business`, `cloud`, `gaming`, `developer`, `website`, `genesis_brain`.
- **8 Recovery Scenarios**: `lost_password`, `lost_phone`, `changed_number`, `lost_sim`, `lost_authenticator`, `lost_mfa_device`, `missing_backup_codes`, `stolen_or_compromised`.
- **Guided Workflows**: Remaining recovery method assessment, official `https://` provider links, step-by-step checklists, user outcome confirmation tracking, secret-free support request packets, and email-first compromised containment playbooks.

## Security, Privacy & Honesty Safeguards
1. **Zero Secret / OTP Storage**: Plaintext passwords, one-time verification codes (OTPs), recovery seed phrases, and raw identity document numbers are rejected at registration/case entry and redacted in task intents (`detectPlaintextPasswordOrOtp`, `sanitizeRecoverySecretText`).
2. **AES-256-GCM Encrypted Vault**: Permitted recovery metadata is persisted in `.brain-data/phoenix-recovery.json` as an authenticated AES-256-GCM envelope keyed via `process.env.PHOENIX_VAULT_KEY` (or an ephemeral in-memory 32-byte key when unset).
3. **Boolean Identity Readiness**: `IdentityDocReadiness` tracks only readiness booleans (`governmentIdReady`, `proofOfBillingOrOwnershipReady`, `deviceOwnershipEvidenceReady`, `domainDnsControlReady`) — never raw document numbers or scans.
4. **Provider-Controls-Decision Honesty**: Guided steps (`recoveryConfirmed: false`) are strictly separated from user-confirmed access restoration. External breach feeds, IdP session revocations, and carrier SIM locks report `adapter_required` unless an authorized connector is configured.
5. **RBAC, Approval Gates & TTL Retention**:
   - Permissions: `recovery:read`, `recovery:write`, `recovery:action`.
   - Consequential actions (`export_support_packet`, `compromise_lockdown_alert`, `purge_expired_cases`, `idp_session_revoke_request`) stage pending requests through `ApprovalManager`.
   - `applyRetentionPolicy()` enforces case/history TTLs and prunes expired records.

## REST API Endpoints
- `GET /api/brain/recovery` — Fetch accounts, cases, providers, history, retention policy, and vault metadata (`recovery:read`).
- `POST /api/brain/recovery/accounts` — Register masked recovery readiness profile (`recovery:write`).
- `DELETE /api/brain/recovery/accounts/:id` — Remove account profile (`recovery:write`).
- `POST /api/brain/recovery/cases` — Start a guided recovery workflow (`recovery:write`).
- `PATCH /api/brain/recovery/cases/:id` — Update checklist step progress or user confirmation (`recovery:write`).
- `POST /api/brain/recovery/cases/:id/action` — Stage an approval-gated recovery action (`recovery:action`).
- `POST /api/brain/recovery/retention` — Update retention TTLs and prune expired records (`recovery:action`).
- `POST /api/brain/recovery/exposure-check` — Run authorized SOC/pretext exposure correlation (`breachFeedStatus: 'adapter_required'`).
