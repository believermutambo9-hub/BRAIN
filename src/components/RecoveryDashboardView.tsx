import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Check,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AccountCategory,
  AccountRecoveryStatus,
  ApprovalRequest,
  BulkAccountOperation,
  BulkAccountUpdateResult,
  IdentityDocReadiness,
  PhoenixAccountExportBundle,
  PhoenixEncryptedBackupFile,
  PhoenixEncryptedBackupImportResult,
  PhoenixExposureCheckResult,
  PhoenixRecoveryOverview,
  RecoveryMethodKind,
  RecoveryScenario,
  RegisteredRecoveryAccount,
} from '../lib/brainClient.ts';

interface RecoveryDashboardViewProps {
  overview: PhoenixRecoveryOverview | null;
  pendingApprovals: ApprovalRequest[];
  onRegisterAccount: (input: {
    label: string;
    category: AccountCategory;
    providerId?: string;
    identifier: string;
    linkedPrimaryEmailLabel?: string;
    configuredMethods?: RecoveryMethodKind[];
    mfaEnabled?: boolean;
    passkeyConfigured?: boolean;
    backupCodesStoredOffline?: boolean;
    trustedDevicesCount?: number;
    identityDocReadiness?: Partial<Omit<IdentityDocReadiness, 'redactionNotice'>>;
    notes?: string;
  }) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
  onBulkUpdateAccounts: (input: {
    accountIds: string[];
    operation: BulkAccountOperation;
    status?: AccountRecoveryStatus;
  }) => Promise<BulkAccountUpdateResult>;
  onExportAccounts: (input: {
    accountIds: string[];
    format: 'json' | 'csv';
  }) => Promise<PhoenixAccountExportBundle>;
  onExportEncryptedBackup: (input?: {
    accountIds?: string[];
  }) => Promise<{
    backup: PhoenixEncryptedBackupFile;
    filename: string;
    mimeType: string;
    accountCount: number;
  }>;
  onImportEncryptedBackup: (input: {
    backup: unknown;
    mode?: 'merge' | 'replace';
  }) => Promise<PhoenixEncryptedBackupImportResult>;
  onStartCase: (input: {
    accountId?: string;
    accountLabel?: string;
    category?: AccountCategory;
    providerId?: string;
    scenario: RecoveryScenario;
    notes?: string;
  }) => Promise<void>;
  onUpdateStep: (input: { caseId: string; stepId: string; completed: boolean }) => Promise<void>;
  onConfirmOutcome: (input: {
    caseId: string;
    confirmedRecovered: boolean;
    providerReviewPending?: boolean;
  }) => Promise<void>;
  onRequestCaseAction: (input: {
    caseId: string;
    actionKind:
      | 'export_support_packet'
      | 'compromise_lockdown_alert'
      | 'purge_expired_cases'
      | 'idp_session_revoke_request';
  }) => Promise<void>;
  onResolveApproval: (id: string, decision: 'approve' | 'reject') => Promise<void>;
  onApplyRetention: (input: { caseRetentionDays?: number; historyRetentionDays?: number }) => Promise<void>;
  onCheckExposure: (input: {
    accountLabel: string;
    category?: AccountCategory;
    notes?: string;
  }) => Promise<PhoenixExposureCheckResult>;
}

const ACCOUNT_CATEGORIES: Array<{ value: AccountCategory; label: string }> = [
  { value: 'email', label: 'Email' },
  { value: 'social_media', label: 'Social Media' },
  { value: 'banking', label: 'Banking & Finance' },
  { value: 'business', label: 'Business / Workspace' },
  { value: 'cloud', label: 'Cloud Infrastructure' },
  { value: 'gaming', label: 'Gaming' },
  { value: 'developer', label: 'Developer / Git' },
  { value: 'website', label: 'Website / Domain & Hosting' },
  { value: 'genesis_brain', label: 'GENESIS BRAIN Application' },
];

const RECOVERY_SCENARIOS: Array<{ value: RecoveryScenario; label: string }> = [
  { value: 'lost_password', label: 'Lost Password' },
  { value: 'lost_phone', label: 'Lost Phone' },
  { value: 'changed_number', label: 'Changed Phone Number' },
  { value: 'lost_sim', label: 'Lost / Replaced SIM Card' },
  { value: 'lost_authenticator', label: 'Lost Authenticator App' },
  { value: 'lost_mfa_device', label: 'Lost Hardware MFA / Security Key' },
  { value: 'missing_backup_codes', label: 'Missing Backup Codes' },
  { value: 'stolen_or_compromised', label: 'Stolen or Compromised Account' },
];

const METHOD_OPTIONS: Array<{ value: RecoveryMethodKind; label: string }> = [
  { value: 'verified_email', label: 'Verified Recovery Email' },
  { value: 'verified_phone', label: 'Verified Recovery Phone' },
  { value: 'passkey', label: 'Passkey' },
  { value: 'trusted_device', label: 'Trusted Device Prompt' },
  { value: 'backup_codes', label: 'Offline Backup Codes' },
  { value: 'hardware_key', label: 'Hardware Security Key' },
  { value: 'official_id_verification', label: 'Official ID Verification' },
  { value: 'admin_delegated_reset', label: 'Admin Delegated Reset' },
];

const ACCOUNT_STATUS_OPTIONS: Array<{ value: AccountRecoveryStatus; label: string }> = [
  { value: 'healthy', label: 'Healthy' },
  { value: 'at_risk', label: 'At Risk' },
  { value: 'recovery_guided_in_progress', label: 'Recovery Guided In Progress' },
  { value: 'compromised_containment', label: 'Compromised Containment' },
  { value: 'provider_review_pending', label: 'Provider Review Pending' },
  { value: 'recovered_user_confirmed', label: 'Recovered (User Confirmed)' },
  { value: 'unrecoverable_without_provider', label: 'Unrecoverable Without Provider' },
];

function formatCategoryLabel(cat: AccountCategory): string {
  return ACCOUNT_CATEGORIES.find((c) => c.value === cat)?.label ?? cat;
}

function formatScenarioLabel(scenario: RecoveryScenario): string {
  return RECOVERY_SCENARIOS.find((s) => s.value === scenario)?.label ?? scenario;
}

function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ');
}

function statusTextTone(status: string): string {
  if (status === 'compromised_containment' || status === 'at_risk' || status === 'unrecoverable_without_provider') {
    return 'text-red-700 font-semibold';
  }
  if (status === 'recovered_user_confirmed' || status === 'healthy') {
    return 'text-emerald-700 font-semibold';
  }
  return 'text-amber-700 font-semibold';
}

function isSafeHttpsUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const SECURITY_HEALTH_WARNING_THRESHOLD = 70;

function getAccountSecurityHealth(acc: RegisteredRecoveryAccount): {
  score: number;
  belowThreshold: boolean;
} {
  const score =
    typeof acc.securityHealthScore === 'number' && Number.isFinite(acc.securityHealthScore)
      ? Math.max(0, Math.min(100, Math.round(acc.securityHealthScore)))
      : (acc.mfaEnabled ? 40 : 0) +
        (acc.passkeyConfigured ? 30 : 0) +
        (acc.trustedDevicesCount >= 2 ? 30 : acc.trustedDevicesCount === 1 ? 18 : 0);

  return {
    score,
    belowThreshold: score < SECURITY_HEALTH_WARNING_THRESHOLD,
  };
}

export function RecoveryDashboardView({
  overview,
  pendingApprovals,
  onRegisterAccount,
  onDeleteAccount,
  onBulkUpdateAccounts,
  onExportAccounts,
  onExportEncryptedBackup,
  onImportEncryptedBackup,
  onStartCase,
  onUpdateStep,
  onConfirmOutcome,
  onRequestCaseAction,
  onResolveApproval,
  onApplyRetention,
  onCheckExposure,
}: RecoveryDashboardViewProps) {
  const accounts = overview?.accounts ?? [];
  const cases = overview?.cases ?? [];
  const providers = overview?.providers ?? [];
  const history = overview?.history ?? [];

  const [accountSearchQuery, setAccountSearchQuery] = useState('');
  const [accountViewFilter, setAccountViewFilter] = useState<'active' | 'archived' | 'all'>('active');
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [bulkStatusValue, setBulkStatusValue] = useState<AccountRecoveryStatus>('healthy');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [bulkNotice, setBulkNotice] = useState<string | null>(null);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const selectAllCheckboxRef = useRef<HTMLInputElement | null>(null);

  // Encrypted vault backup state
  const [backupMode, setBackupMode] = useState<'merge' | 'replace'>('merge');
  const [backupSelectedOnly, setBackupSelectedOnly] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  // Account registration form state
  const [regLabel, setRegLabel] = useState('');
  const [regCategory, setRegCategory] = useState<AccountCategory>('email');
  const [regProviderId, setRegProviderId] = useState('');
  const [regIdentifier, setRegIdentifier] = useState('');
  const [regLinkedEmail, setRegLinkedEmail] = useState('');
  const [regMethods, setRegMethods] = useState<RecoveryMethodKind[]>(['verified_email']);
  const [regMfaEnabled, setRegMfaEnabled] = useState(true);
  const [regPasskey, setRegPasskey] = useState(false);
  const [regBackupCodes, setRegBackupCodes] = useState(false);
  const [regTrustedDevices, setRegTrustedDevices] = useState(1);
  const [regDocGovId, setRegDocGovId] = useState(false);
  const [regDocBilling, setRegDocBilling] = useState(false);
  const [regDocDevice, setRegDocDevice] = useState(false);
  const [regDocDns, setRegDocDns] = useState(false);
  const [regNotes, setRegNotes] = useState('');
  const [regError, setRegError] = useState<string | null>(null);
  const [regSubmitting, setRegSubmitting] = useState(false);

  // Start recovery case form state
  const [caseAccountId, setCaseAccountId] = useState('');
  const [caseAccountLabel, setCaseAccountLabel] = useState('');
  const [caseCategory, setCaseCategory] = useState<AccountCategory>('email');
  const [caseProviderId, setCaseProviderId] = useState('');
  const [caseScenario, setCaseScenario] = useState<RecoveryScenario>('lost_authenticator');
  const [caseNotes, setCaseNotes] = useState('');
  const [caseError, setCaseError] = useState<string | null>(null);
  const [caseSubmitting, setCaseSubmitting] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [copiedPacket, setCopiedPacket] = useState(false);
  const [actionStatus, setActionStatus] = useState<string | null>(null);

  // Exposure check state
  const [expLabel, setExpLabel] = useState('');
  const [expCategory, setExpCategory] = useState<AccountCategory>('email');
  const [expNotes, setExpNotes] = useState('');
  const [expResult, setExpResult] = useState<PhoenixExposureCheckResult | null>(null);
  const [expError, setExpError] = useState<string | null>(null);
  const [expLoading, setExpLoading] = useState(false);

  // Retention state
  const [caseRetentionDays, setCaseRetentionDays] = useState<number>(
    overview?.retentionPolicy.caseRetentionDays ?? 30
  );
  const [historyRetentionDays, setHistoryRetentionDays] = useState<number>(
    overview?.retentionPolicy.historyRetentionDays ?? 90
  );
  const [retentionNotice, setRetentionNotice] = useState<string | null>(null);

  const providersForRegCategory = useMemo(
    () => providers.filter((p) => p.category === regCategory),
    [providers, regCategory]
  );

  const providersForCaseCategory = useMemo(
    () => providers.filter((p) => p.category === caseCategory),
    [providers, caseCategory]
  );

  const activeCase = useMemo(() => {
    if (cases.length === 0) return null;
    if (selectedCaseId) {
      return cases.find((c) => c.id === selectedCaseId) ?? cases[0];
    }
    return cases[0];
  }, [cases, selectedCaseId]);

  const activeProviderProfile = useMemo(() => {
    if (!activeCase) return undefined;
    return providers.find((p) => p.id === activeCase.providerId);
  }, [activeCase, providers]);

  const recoveryApprovals = useMemo(
    () => pendingApprovals.filter((a) => a.toolName.startsWith('phoenix_')),
    [pendingApprovals]
  );

  const activeAccountsCount = useMemo(
    () => accounts.filter((acc) => !acc.archived).length,
    [accounts]
  );

  const archivedAccountsCount = useMemo(
    () => accounts.filter((acc) => Boolean(acc.archived)).length,
    [accounts]
  );

  const filteredAccounts = useMemo(() => {
    const viewScoped = accounts.filter((acc) => {
      if (accountViewFilter === 'active') return !acc.archived;
      if (accountViewFilter === 'archived') return Boolean(acc.archived);
      return true;
    });
    const q = accountSearchQuery.trim().toLowerCase();
    if (!q) return viewScoped;
    return viewScoped.filter((acc) => {
      const categoryLabel = formatCategoryLabel(acc.category).toLowerCase();
      return (
        acc.label.toLowerCase().includes(q) ||
        acc.category.toLowerCase().includes(q) ||
        categoryLabel.includes(q) ||
        acc.providerId.toLowerCase().includes(q) ||
        acc.providerName.toLowerCase().includes(q)
      );
    });
  }, [accounts, accountViewFilter, accountSearchQuery]);

  const validSelectedIds = useMemo(() => {
    const existingIds = new Set(accounts.map((a) => a.id));
    return selectedAccountIds.filter((id) => existingIds.has(id));
  }, [accounts, selectedAccountIds]);

  const selectedIdSet = useMemo(() => new Set(validSelectedIds), [validSelectedIds]);

  const selectedAccounts = useMemo(
    () => accounts.filter((a) => selectedIdSet.has(a.id)),
    [accounts, selectedIdSet]
  );

  const visibleSelectedCount = useMemo(
    () => filteredAccounts.filter((acc) => selectedIdSet.has(acc.id)).length,
    [filteredAccounts, selectedIdSet]
  );

  const allVisibleSelected =
    filteredAccounts.length > 0 && visibleSelectedCount === filteredAccounts.length;
  const someVisibleSelected =
    visibleSelectedCount > 0 && visibleSelectedCount < filteredAccounts.length;

  useEffect(() => {
    if (selectAllCheckboxRef.current) {
      selectAllCheckboxRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  const hasSelectedActive = selectedAccounts.some((acc) => !acc.archived);
  const hasSelectedArchived = selectedAccounts.some((acc) => Boolean(acc.archived));

  const toggleAccountSelection = (accountId: string) => {
    setSelectedAccountIds((prev) =>
      prev.includes(accountId) ? prev.filter((id) => id !== accountId) : [...prev, accountId]
    );
  };

  const toggleSelectAllVisible = () => {
    const visibleIds = filteredAccounts.map((acc) => acc.id);
    if (visibleIds.length === 0) return;
    if (allVisibleSelected) {
      const visibleSet = new Set(visibleIds);
      setSelectedAccountIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setSelectedAccountIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleBulkStatusUpdate = async () => {
    if (validSelectedIds.length === 0) return;
    setBulkSubmitting(true);
    setBulkNotice(null);
    setBulkError(null);
    try {
      const res = await onBulkUpdateAccounts({
        accountIds: validSelectedIds,
        operation: 'update_status',
        status: bulkStatusValue,
      });
      setBulkNotice(
        `Updated status to "${formatStatusLabel(bulkStatusValue)}" for ${res.updatedCount} account(s).`
      );
      setSelectedAccountIds([]);
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : 'Bulk status update failed.');
    } finally {
      setBulkSubmitting(false);
    }
  };

  const handleBulkArchiveToggle = async (operation: 'archive' | 'unarchive') => {
    if (validSelectedIds.length === 0) return;
    setBulkSubmitting(true);
    setBulkNotice(null);
    setBulkError(null);
    try {
      const res = await onBulkUpdateAccounts({
        accountIds: validSelectedIds,
        operation,
      });
      setBulkNotice(
        operation === 'archive'
          ? `Archived ${res.updatedCount} account(s). Switch to the Archived filter to view or restore them.`
          : `Restored ${res.updatedCount} archived account(s) back to Active.`
      );
      setSelectedAccountIds([]);
    } catch (err) {
      setBulkError(
        err instanceof Error ? err.message : `Failed to ${operation} selected accounts.`
      );
    } finally {
      setBulkSubmitting(false);
    }
  };

  const handleBulkExport = async (format: 'json' | 'csv') => {
    if (validSelectedIds.length === 0) return;
    setBulkSubmitting(true);
    setBulkNotice(null);
    setBulkError(null);
    try {
      const bundle = await onExportAccounts({
        accountIds: validSelectedIds,
        format,
      });
      const blob = new Blob([bundle.content], { type: bundle.mimeType });
      const url = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = bundle.filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
      } finally {
        URL.revokeObjectURL(url);
      }
      setBulkNotice(
        `Exported ${bundle.count} sanitized account readiness record(s) as ${bundle.format.toUpperCase()} (${bundle.filename}).`
      );
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : 'Account export failed.');
    } finally {
      setBulkSubmitting(false);
    }
  };

  const handleEncryptedBackupExport = async () => {
    setBackupBusy(true);
    setBackupNotice(null);
    setBackupError(null);
    try {
      const targetIds =
        backupSelectedOnly && validSelectedIds.length > 0 ? validSelectedIds : undefined;
      const res = await onExportEncryptedBackup({ accountIds: targetIds });
      const jsonContent = JSON.stringify(res.backup, null, 2);
      const blob = new Blob([jsonContent], { type: res.mimeType });
      const url = URL.createObjectURL(blob);
      try {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = res.filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      } finally {
        URL.revokeObjectURL(url);
      }
      const keyLabel =
        res.backup.keySource === 'env_phoenix_vault_key'
          ? 'configured PHOENIX_VAULT_KEY'
          : 'ephemeral process vault key';
      setBackupNotice(
        `Exported AES-256-GCM encrypted backup (${res.filename}) for ${res.accountCount} account(s) using ${keyLabel}.`
      );
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Encrypted backup export failed.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleEncryptedBackupImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setBackupBusy(true);
    setBackupNotice(null);
    setBackupError(null);
    try {
      if (file.size > 2 * 1024 * 1024) {
        throw new Error('Encrypted backup file exceeds the 2 MB maximum size limit.');
      }
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('Selected file is not valid JSON.');
      }

      if (
        !parsed ||
        typeof parsed !== 'object' ||
        (parsed as { schema?: unknown }).schema !== 'phoenix_encrypted_backup_v1'
      ) {
        throw new Error(
          'Unsupported file format: select a Phoenix encrypted backup file (phoenix_encrypted_backup_v1).'
        );
      }

      const res = await onImportEncryptedBackup({
        backup: parsed,
        mode: backupMode,
      });
      setBackupNotice(
        `Imported ${res.importedCount} account(s) (${res.mode} mode; ${res.skippedExistingCount} skipped, ${res.rejectedCount} rejected). Total registered: ${res.totalAccounts}.`
      );
      setSelectedAccountIds([]);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Encrypted backup import failed.');
    } finally {
      e.target.value = '';
      setBackupBusy(false);
    }
  };

  const toggleMethod = (method: RecoveryMethodKind) => {
    setRegMethods((prev) =>
      prev.includes(method) ? prev.filter((m) => m !== method) : [...prev, method]
    );
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSubmitting(true);
    try {
      await onRegisterAccount({
        label: regLabel.trim(),
        category: regCategory,
        providerId: regProviderId || providersForRegCategory[0]?.id,
        identifier: regIdentifier.trim(),
        linkedPrimaryEmailLabel: regLinkedEmail.trim() || undefined,
        configuredMethods: regMethods,
        mfaEnabled: regMfaEnabled,
        passkeyConfigured: regPasskey,
        backupCodesStoredOffline: regBackupCodes,
        trustedDevicesCount: Math.max(
          0,
          Math.min(50, Math.round(Number.isFinite(regTrustedDevices) ? regTrustedDevices : 0))
        ),
        identityDocReadiness: {
          governmentIdReady: regDocGovId,
          proofOfBillingOrOwnershipReady: regDocBilling,
          deviceOwnershipEvidenceReady: regDocDevice,
          domainDnsControlReady: regDocDns,
        },
        notes: regNotes.trim() || undefined,
      });
      setRegLabel('');
      setRegIdentifier('');
      setRegLinkedEmail('');
      setRegNotes('');
      setRegTrustedDevices(1);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Failed to register account.');
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleStartCaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCaseError(null);
    setCaseSubmitting(true);
    setActionStatus(null);
    try {
      await onStartCase({
        accountId: caseAccountId || undefined,
        accountLabel: caseAccountId ? undefined : caseAccountLabel.trim() || undefined,
        category: caseAccountId ? undefined : caseCategory,
        providerId: caseAccountId ? undefined : caseProviderId || providersForCaseCategory[0]?.id,
        scenario: caseScenario,
        notes: caseNotes.trim() || undefined,
      });
      setCaseNotes('');
      setCaseAccountLabel('');
      setSelectedCaseId(null);
    } catch (err) {
      setCaseError(err instanceof Error ? err.message : 'Failed to start recovery workflow.');
    } finally {
      setCaseSubmitting(false);
    }
  };

  const handleCopySupportPacket = async () => {
    if (!activeCase) return;
    const text = `Subject: ${activeCase.supportPacket.subject}\n\n${activeCase.supportPacket.draftBody}`;
    await navigator.clipboard.writeText(text);
    setCopiedPacket(true);
    setTimeout(() => setCopiedPacket(false), 1800);
  };

  const handleStageApprovalAction = async (
    actionKind:
      | 'export_support_packet'
      | 'compromise_lockdown_alert'
      | 'purge_expired_cases'
      | 'idp_session_revoke_request'
  ) => {
    if (!activeCase) return;
    setActionStatus(null);
    try {
      await onRequestCaseAction({ caseId: activeCase.id, actionKind });
      setActionStatus(`Approval request staged for "${actionKind}". Review in Pending Approvals below.`);
    } catch (err) {
      setActionStatus(err instanceof Error ? err.message : 'Could not stage approval action.');
    }
  };

  const handleExposureSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setExpError(null);
    setExpLoading(true);
    try {
      const result = await onCheckExposure({
        accountLabel: expLabel.trim(),
        category: expCategory,
        notes: expNotes.trim() || undefined,
      });
      setExpResult(result);
    } catch (err) {
      setExpError(err instanceof Error ? err.message : 'Exposure check failed.');
    } finally {
      setExpLoading(false);
    }
  };

  const handleApplyRetentionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRetentionNotice(null);
    try {
      await onApplyRetention({ caseRetentionDays, historyRetentionDays });
      setRetentionNotice(
        `Retention updated (${caseRetentionDays}d cases / ${historyRetentionDays}d history) and expired records pruned.`
      );
    } catch (err) {
      setRetentionNotice(err instanceof Error ? err.message : 'Failed to update retention policy.');
    }
  };

  const compromisedCount = cases.filter((c) => c.status === 'compromised_containment').length;
  const activeCount = cases.filter((c) => c.status !== 'recovered_user_confirmed').length;

  return (
    <div className="flex-1 min-w-0 p-6 lg:p-8 space-y-8 max-w-5xl">
      {/* Header & Vault Guarantee */}
      <div className="border-b border-slate-200 pb-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
              Phoenix Recovery &amp; Digital Identity Protection
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
              Engine 15 guides legitimate recovery across email, social, banking, business, cloud,
              gaming, developer, website, and GENESIS BRAIN accounts. Official providers control
              final recovery decisions; passwords, OTPs, and raw ID numbers are strictly rejected.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-1.5 shrink-0">
            <Lock className="w-3.5 h-3.5" />
            <span>
              Vault {overview?.vaultStatus.algorithm ?? 'aes-256-gcm'} ·{' '}
              {overview?.vaultStatus.keySource === 'env_phoenix_vault_key'
                ? 'Env Key'
                : 'Ephemeral Key'}
            </span>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-2 text-xs tabular-nums">
          <div className="bg-white border border-slate-200 rounded-lg p-3.5">
            <div className="text-slate-500">Registered Accounts</div>
            <div className="mt-1 font-mono text-lg font-semibold text-slate-900">
              {overview?.readiness ? overview.readiness.activeAccounts : accounts.length}
              <span className="text-xs font-normal text-slate-500">
                {overview?.readiness
                  ? ` active · ${overview.readiness.archivedAccounts} archived`
                  : ''}
              </span>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-3.5">
            <div className="text-slate-500">Portfolio Readiness</div>
            <div
              className={`mt-1 font-mono text-lg font-semibold ${
                (overview?.readiness?.overallReadinessScore ?? 0) >= 75
                  ? 'text-emerald-700'
                  : (overview?.readiness?.overallReadinessScore ?? 0) >= 45
                    ? 'text-amber-700'
                    : 'text-slate-900'
              }`}
            >
              {overview?.readiness?.overallReadinessScore ?? 0}%
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-slate-500">
              MFA {overview?.readiness?.mfaCoveragePct ?? 0}% · Passkey{' '}
              {overview?.readiness?.passkeyCoveragePct ?? 0}% · Codes{' '}
              {overview?.readiness?.offlineBackupCoveragePct ?? 0}%
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-3.5">
            <div className="text-slate-500">Active Recovery Cases</div>
            <div className="mt-1 font-mono text-lg font-semibold text-slate-900">
              {activeCount} <span className="text-xs font-normal text-slate-500">/ {cases.length} total</span>
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-3.5">
            <div className="text-slate-500">Compromised Containment</div>
            <div
              className={`mt-1 font-mono text-lg font-semibold ${
                compromisedCount > 0 ? 'text-red-700' : 'text-emerald-700'
              }`}
            >
              {compromisedCount}
              {(overview?.readiness?.atRiskAccounts ?? 0) > 0 && (
                <span className="text-xs font-normal text-amber-700">
                  {' '}
                  · {overview?.readiness?.atRiskAccounts} at-risk
                </span>
              )}
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-3.5">
            <div className="text-slate-500">Retention &amp; Secret Policy</div>
            <div className="mt-1 font-mono text-xs font-semibold text-slate-900">
              {overview?.retentionPolicy.caseRetentionDays ?? 30}d TTL · Zero Secrets
            </div>
          </div>
        </div>
      </div>

      {/* Approval-Gated Recovery Actions */}
      {recoveryApprovals.length > 0 && (
        <section className="bg-white border border-amber-300 rounded-lg p-5 space-y-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-amber-900">
              Consequential Recovery Actions Pending Approval ({recoveryApprovals.length})
            </h2>
            <p className="text-xs text-amber-700 mt-0.5">
              Sensitive recovery exports, lockdown alerts, and IdP revocation requests require
              explicit human approval before execution.
            </p>
          </div>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
            {recoveryApprovals.map((req) => (
              <div
                key={req.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-mono font-semibold text-slate-900">
                    {req.toolName} ({req.id})
                  </div>
                  <div className="text-slate-600 mt-0.5">{req.reason}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onResolveApproval(req.id, 'approve')}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded cursor-pointer whitespace-nowrap"
                  >
                    Approve &amp; Execute
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolveApproval(req.id, 'reject')}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded cursor-pointer whitespace-nowrap"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Guided Recovery Case Launcher + Active Case Workspace */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              01. Guided Recovery Workflows &amp; Case Workspace
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Launch official step-by-step recovery guidance, track remaining channels, prepare
              secret-free support packets, and confirm outcomes honestly.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            8 Scenarios · 9 Account Categories
          </span>
        </div>

        <form
          onSubmit={handleStartCaseSubmit}
          className="px-6 py-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-3">
            <label htmlFor="case-account" className="block text-xs font-medium text-slate-700 mb-1">
              Registered Account (Optional)
            </label>
            <select
              id="case-account"
              value={caseAccountId}
              onChange={(e) => setCaseAccountId(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            >
              <option value="">Standalone / Unregistered Account</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.label} ({acc.providerName})
                </option>
              ))}
            </select>
          </div>

          {!caseAccountId && (
            <>
              <div className="md:col-span-3">
                <label
                  htmlFor="case-label"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Account Label
                </label>
                <input
                  id="case-label"
                  type="text"
                  value={caseAccountLabel}
                  onChange={(e) => setCaseAccountLabel(e.target.value)}
                  placeholder="e.g., Primary Cloud Console"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="case-category"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Category
                </label>
                <select
                  id="case-category"
                  value={caseCategory}
                  onChange={(e) => {
                    const next = e.target.value as AccountCategory;
                    setCaseCategory(next);
                    setCaseProviderId('');
                  }}
                  className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
                >
                  {ACCOUNT_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div className={caseAccountId ? 'md:col-span-4' : 'md:col-span-2'}>
            <label htmlFor="case-scenario" className="block text-xs font-medium text-slate-700 mb-1">
              Recovery Scenario
            </label>
            <select
              id="case-scenario"
              value={caseScenario}
              onChange={(e) => setCaseScenario(e.target.value as RecoveryScenario)}
              className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            >
              {RECOVERY_SCENARIOS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {!caseAccountId && (
            <div className="md:col-span-2">
              <label
                htmlFor="case-provider"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Provider
              </label>
              <select
                id="case-provider"
                value={caseProviderId || providersForCaseCategory[0]?.id || ''}
                onChange={(e) => setCaseProviderId(e.target.value)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              >
                {providersForCaseCategory.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.providerName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className={caseAccountId ? 'md:col-span-3' : 'md:col-span-9'}>
            <label htmlFor="case-notes" className="block text-xs font-medium text-slate-700 mb-1">
              Situation Notes (Never enter passwords, OTPs, or raw ID numbers)
            </label>
            <input
              id="case-notes"
              type="text"
              value={caseNotes}
              onChange={(e) => setCaseNotes(e.target.value)}
              placeholder="e.g., Lost phone while traveling; still signed in on laptop browser"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className={caseAccountId ? 'md:col-span-2' : 'md:col-span-3'}>
            <button
              type="submit"
              disabled={caseSubmitting}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {caseSubmitting ? 'Starting...' : 'Start Recovery Workflow'}
            </button>
          </div>

          {caseError && <p className="md:col-span-12 text-xs text-red-600">{caseError}</p>}
        </form>

        {cases.length > 0 ? (
          <div className="p-6 space-y-6">
            {/* Case Selector Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
              {cases.map((c) => {
                const isSelected = activeCase?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCaseId(c.id)}
                    className={`px-3 py-1.5 text-xs rounded-md border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50 text-blue-800 font-medium'
                        : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {c.accountLabel} · {formatScenarioLabel(c.scenario)}
                  </button>
                );
              })}
            </div>

            {activeCase && (
              <div className="space-y-5">
                {/* Active Case Metadata & Honest Boundary Banner */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                      <span className={statusTextTone(activeCase.status)}>
                        {formatStatusLabel(activeCase.status)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-700">{activeCase.providerName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-600">
                        {formatCategoryLabel(activeCase.category)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-500">
                        Window: {activeCase.estimatedResolutionHorizon}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      {activeCase.accountLabel} — {formatScenarioLabel(activeCase.scenario)}
                    </h3>
                  </div>

                  {/* Official Provider Links & Outcome Confirmation */}
                  <div className="flex flex-wrap items-center gap-2">
                    {activeProviderProfile && isSafeHttpsUrl(activeProviderProfile.officialRecoveryUrl) && (
                      <a
                        href={activeProviderProfile.officialRecoveryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 rounded-md whitespace-nowrap"
                      >
                        Official Recovery Portal
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {!activeCase.recoveryConfirmedByUser ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onConfirmOutcome({
                              caseId: activeCase.id,
                              confirmedRecovered: false,
                              providerReviewPending: true,
                            })
                          }
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer whitespace-nowrap"
                        >
                          Mark Provider Review Pending
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onConfirmOutcome({ caseId: activeCase.id, confirmedRecovered: true })
                          }
                          className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-md cursor-pointer whitespace-nowrap"
                        >
                          Confirm Provider Restored Access
                        </button>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <ShieldCheck className="w-4 h-4" />
                        User Confirmed Recovered
                      </span>
                    )}
                  </div>
                </div>

                <div className="border border-slate-200 bg-slate-50 rounded-md px-4 py-2.5 text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Guidance vs Provider Control: </span>
                  {activeCase.guidanceOnlyDisclaimer}
                </div>

                {/* Remaining Recovery Methods */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="border border-slate-200 rounded-md p-4 space-y-2">
                    <div className="font-semibold text-slate-800">
                      Remaining Recovery Methods ({activeCase.availableMethods.length})
                    </div>
                    <ul className="space-y-1 text-slate-700">
                      {activeCase.remainingRecoveryPaths.map((path, i) => (
                        <li key={i}>• {path}</li>
                      ))}
                    </ul>
                    {activeCase.unavailableMethods.length > 0 && (
                      <div className="pt-2 border-t border-slate-100 text-slate-500">
                        Unavailable in current scenario: {activeCase.unavailableMethods.join(', ')}
                      </div>
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-md p-4 space-y-2">
                    <div className="font-semibold text-slate-800">
                      Security &amp; Anti-Pretext Warnings
                    </div>
                    <ul className="space-y-1 text-amber-800">
                      {activeCase.securityWarnings.map((w, i) => (
                        <li key={`w-${i}`}>• {w}</li>
                      ))}
                      {activeCase.antiPretextWarnings.map((w, i) => (
                        <li key={`p-${i}`}>• {w}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Interactive Recovery Checklist */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <h4 className="font-semibold text-slate-800">
                      Official Step-by-Step Recovery Checklist (
                      {activeCase.steps.filter((s) => s.completed).length}/{activeCase.steps.length})
                    </h4>
                  </div>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                    {activeCase.steps.map((step) => (
                      <div
                        key={step.id}
                        className="px-4 py-3 flex items-start justify-between gap-4 text-xs"
                      >
                        <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={step.completed}
                            onChange={(e) =>
                              onUpdateStep({
                                caseId: activeCase.id,
                                stepId: step.id,
                                completed: e.target.checked,
                              })
                            }
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                          />
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-slate-400 tabular-nums">
                                Step {String(step.order).padStart(2, '0')}
                              </span>
                              <span
                                className={`font-medium ${
                                  step.completed ? 'line-through text-slate-400' : 'text-slate-900'
                                }`}
                              >
                                {step.title}
                              </span>
                              <span className="font-mono text-[11px] text-slate-500">
                                {step.phase}
                              </span>
                            </div>
                            <p className="text-slate-600 leading-relaxed">{step.instruction}</p>
                          </div>
                        </label>
                        {isSafeHttpsUrl(step.officialUrl) && (
                          <a
                            href={step.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium shrink-0 whitespace-nowrap"
                          >
                            Official Link
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Compromised Account Containment Playbook */}
                {activeCase.compromisedPlaybook && (
                  <div className="border border-red-200 bg-red-50/50 rounded-md p-4 space-y-3 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-red-900">
                      <ShieldAlert className="w-4 h-4 text-red-700" />
                      Compromised Account Containment Playbook
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-slate-700">
                      <div>
                        <div className="font-semibold text-slate-900 mb-1">
                          1. Secure Associated Email First
                        </div>
                        <ul className="space-y-1">
                          {activeCase.compromisedPlaybook.securePrimaryEmailFirst.map((line, i) => (
                            <li key={i}>• {line}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 mb-1">
                          2. Revoke Sessions &amp; Reset Credentials / MFA
                        </div>
                        <ul className="space-y-1">
                          {activeCase.compromisedPlaybook.revokeSessionsGuidance.map((line, i) => (
                            <li key={`r-${i}`}>• {line}</li>
                          ))}
                          {activeCase.compromisedPlaybook.credentialAndMfaReset.map((line, i) => (
                            <li key={`m-${i}`}>• {line}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-red-200 text-slate-700">
                      <span className="font-semibold text-slate-900">Official Security Contacts: </span>
                      {activeCase.compromisedPlaybook.officialSecurityTeamContacts.join(' · ')}
                    </div>
                  </div>
                )}

                {/* Support Request Packet & Approval-Gated Case Actions */}
                <div className="border border-slate-200 rounded-md p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900">
                        Secret-Free Provider Support Request Packet
                      </div>
                      <div className="text-slate-500">
                        {activeCase.supportPacket.prohibitedItemsReminder}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopySupportPacket}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded cursor-pointer whitespace-nowrap"
                    >
                      {copiedPacket ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedPacket ? 'Copied' : 'Copy Packet'}
                    </button>
                  </div>
                  <pre className="p-3 bg-slate-900 text-slate-100 rounded font-mono text-[11px] whitespace-pre-wrap leading-relaxed">
                    {`Subject: ${activeCase.supportPacket.subject}\n\n${activeCase.supportPacket.draftBody}`}
                  </pre>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-slate-500 mr-1">Approval-Gated Actions:</span>
                    <button
                      type="button"
                      onClick={() => handleStageApprovalAction('export_support_packet')}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      Stage Support Packet Export
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStageApprovalAction('compromise_lockdown_alert')}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      Stage Compromise Lockdown Alert
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStageApprovalAction('idp_session_revoke_request')}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                    >
                      Stage IdP Session Revoke
                    </button>
                  </div>
                  {actionStatus && <p className="text-xs text-blue-700 font-medium">{actionStatus}</p>}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 text-xs text-slate-500">
            No active recovery cases yet. Launch a guided workflow above for any account category
            and scenario.
          </div>
        )}
      </section>

      {/* Registered Recovery Accounts Registry */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-semibold text-slate-900">
            02. Registered Accounts &amp; Recovery Readiness ({accounts.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Tracks masked identifiers, configured MFA/passkey/backup-code readiness, and boolean
            identity document flags. Plaintext passwords, OTPs, and raw ID numbers are rejected.
          </p>
        </div>

        <form
          onSubmit={handleRegisterSubmit}
          className="px-6 py-4 bg-slate-50 border-b border-slate-200 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-3">
              <label htmlFor="reg-label" className="block text-xs font-medium text-slate-700 mb-1">
                Account Label
              </label>
              <input
                id="reg-label"
                type="text"
                required
                value={regLabel}
                onChange={(e) => setRegLabel(e.target.value)}
                placeholder="e.g., Primary Work Email"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="reg-category"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Category
              </label>
              <select
                id="reg-category"
                value={regCategory}
                onChange={(e) => {
                  setRegCategory(e.target.value as AccountCategory);
                  setRegProviderId('');
                }}
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              >
                {ACCOUNT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="reg-provider"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Provider
              </label>
              <select
                id="reg-provider"
                value={regProviderId || providersForRegCategory[0]?.id || ''}
                onChange={(e) => setRegProviderId(e.target.value)}
                className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              >
                {providersForRegCategory.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.providerName}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="reg-identifier"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Account Handle / Email (Auto-Masked)
              </label>
              <input
                id="reg-identifier"
                type="text"
                required
                value={regIdentifier}
                onChange={(e) => setRegIdentifier(e.target.value)}
                placeholder="e.g., alex.rivera@example.com"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="reg-linked-email"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Linked Email Label
              </label>
              <input
                id="reg-linked-email"
                type="text"
                value={regLinkedEmail}
                onChange={(e) => setRegLinkedEmail(e.target.value)}
                placeholder="e.g., Primary Gmail"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="font-medium text-slate-700 mb-1.5">Configured Recovery Channels</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {METHOD_OPTIONS.map((opt) => (
                  <label key={opt.value} className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={regMethods.includes(opt.value)}
                      onChange={() => toggleMethod(opt.value)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>

            <div>
              <div className="font-medium text-slate-700 mb-1.5">
                Security Posture &amp; Verification Readiness (Boolean Flags Only)
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regMfaEnabled}
                    onChange={(e) => setRegMfaEnabled(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  MFA Enabled
                </label>
                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regPasskey}
                    onChange={(e) => setRegPasskey(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  Passkey Configured
                </label>
                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regBackupCodes}
                    onChange={(e) => setRegBackupCodes(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  Backup Codes Offline
                </label>
                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regDocGovId}
                    onChange={(e) => setRegDocGovId(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  Gov ID Ready
                </label>
                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regDocBilling}
                    onChange={(e) => setRegDocBilling(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  Billing Proof Ready
                </label>
                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regDocDevice}
                    onChange={(e) => setRegDocDevice(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  Device Evidence Ready
                </label>
                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regDocDns}
                    onChange={(e) => setRegDocDns(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  Domain DNS Ready
                </label>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-2">
              <label
                htmlFor="reg-trusted-devices"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Trusted Devices
              </label>
              <input
                id="reg-trusted-devices"
                type="number"
                min={0}
                max={50}
                value={regTrustedDevices}
                onChange={(e) => {
                  const parsed = Number.parseInt(e.target.value, 10);
                  setRegTrustedDevices(Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(50, parsed)));
                }}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="md:col-span-7">
              <label htmlFor="reg-notes" className="block text-xs font-medium text-slate-700 mb-1">
                Safe Readiness Notes (No passwords, OTPs, or ID document numbers)
              </label>
              <input
                id="reg-notes"
                type="text"
                value={regNotes}
                onChange={(e) => setRegNotes(e.target.value)}
                placeholder="e.g., Hardware YubiKey stored in home safe"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="md:col-span-3">
              <button
                type="submit"
                disabled={regSubmitting}
                className="w-full px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                {regSubmitting ? 'Encrypting & Saving...' : 'Register Account Profile'}
              </button>
            </div>
          </div>
          {regError && <p className="text-xs text-red-600">{regError}</p>}
        </form>

        {/* Encrypted Vault Backup (PHOENIX_VAULT_KEY · AES-256-GCM) */}
        <div className="px-6 py-3 bg-white border-b border-slate-200 space-y-2">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="space-y-0.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-slate-700 shrink-0" aria-hidden="true" />
                <span className="font-semibold text-slate-900">
                  Encrypted Vault Backup (PHOENIX_VAULT_KEY)
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  AES-256-GCM ·{' '}
                  {overview?.vaultStatus.keySource === 'env_phoenix_vault_key'
                    ? 'Env key active'
                    : 'Ephemeral session key active'}
                </span>
              </div>
              <p className="text-slate-500">
                Exports and restores redacted account recovery metadata encrypted server-side with
                PHOENIX_VAULT_KEY.{' '}
                {overview?.vaultStatus.keySource !== 'env_phoenix_vault_key' &&
                  'Set PHOENIX_VAULT_KEY in server secrets for backups that remain portable across restarts.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {validSelectedIds.length > 0 && (
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 mr-1 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={backupSelectedOnly}
                    onChange={(e) => setBackupSelectedOnly(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  Selected only ({validSelectedIds.length})
                </label>
              )}

              <button
                type="button"
                onClick={handleEncryptedBackupExport}
                disabled={backupBusy || accounts.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                {backupBusy
                  ? 'Working...'
                  : backupSelectedOnly && validSelectedIds.length > 0
                    ? `Export Encrypted (${validSelectedIds.length})`
                    : 'Export Encrypted Backup'}
              </button>

              <div className="inline-flex items-center gap-1.5">
                <label htmlFor="vault-import-mode" className="sr-only">
                  Encrypted backup import mode
                </label>
                <select
                  id="vault-import-mode"
                  value={backupMode}
                  onChange={(e) => setBackupMode(e.target.value as 'merge' | 'replace')}
                  disabled={backupBusy}
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 disabled:opacity-50 focus:border-blue-600 focus:outline-none"
                >
                  <option value="merge">Import: Merge</option>
                  <option value="replace">Import: Replace All</option>
                </select>
                <input
                  ref={backupFileInputRef}
                  type="file"
                  accept=".json,application/json"
                  aria-label="Select encrypted Phoenix backup file to import"
                  onChange={handleEncryptedBackupImportFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => backupFileInputRef.current?.click()}
                  disabled={backupBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Import Encrypted Backup
                </button>
              </div>
            </div>
          </div>

          {(backupNotice || backupError) && (
            <div className="flex items-center justify-between gap-2 text-xs pt-1">
              <span className={backupError ? 'text-red-700 font-medium' : 'text-emerald-700 font-medium'}>
                {backupError ?? backupNotice}
              </span>
              <button
                type="button"
                aria-label="Dismiss encrypted backup message"
                onClick={() => {
                  setBackupNotice(null);
                  setBackupError(null);
                }}
                className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="px-6 py-3 bg-white border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <label htmlFor="account-search" className="sr-only">
              Filter registered accounts
            </label>
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="account-search"
              type="text"
              value={accountSearchQuery}
              onChange={(e) => setAccountSearchQuery(e.target.value)}
              placeholder="Filter accounts by name, category, or provider ID..."
              className="w-full pl-8 pr-8 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
            {accountSearchQuery.length > 0 && (
              <button
                type="button"
                aria-label="Clear account search"
                onClick={() => setAccountSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Account archive view"
              className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md"
            >
              {(
                [
                  { id: 'active', label: `Active (${activeAccountsCount})` },
                  { id: 'archived', label: `Archived (${archivedAccountsCount})` },
                  { id: 'all', label: `All (${accounts.length})` },
                ] as const
              ).map((tab) => {
                const isActiveTab = accountViewFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAccountViewFilter(tab.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
                      isActiveTab
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0">
              {accountSearchQuery.trim()
                ? `${filteredAccounts.length} of ${accounts.length} shown`
                : `${filteredAccounts.length} shown`}
            </div>
          </div>
        </div>

        {/* Bulk Actions Toolbar */}
        {accounts.length > 0 && (
          <div
            className={`px-6 py-2.5 border-b transition-colors space-y-2 ${
              validSelectedIds.length > 0
                ? 'bg-blue-50/60 border-blue-200'
                : 'bg-slate-50/70 border-slate-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-mono font-medium text-slate-800 tabular-nums whitespace-nowrap shrink-0">
                  {validSelectedIds.length} selected
                </span>
                {filteredAccounts.length > 0 && !allVisibleSelected && (
                  <button
                    type="button"
                    onClick={toggleSelectAllVisible}
                    className="text-blue-700 hover:underline font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Select all visible ({filteredAccounts.length})
                  </button>
                )}
                {validSelectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedAccountIds([])}
                    className="text-slate-600 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Clear selection
                  </button>
                )}
                {validSelectedIds.length === 0 && (
                  <span className="text-slate-500">
                    Select accounts below for bulk status updates, archiving, or sanitized export.
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5">
                  <label htmlFor="bulk-status-select" className="sr-only">
                    Target status for selected accounts
                  </label>
                  <select
                    id="bulk-status-select"
                    value={bulkStatusValue}
                    onChange={(e) => setBulkStatusValue(e.target.value as AccountRecoveryStatus)}
                    disabled={validSelectedIds.length === 0 || bulkSubmitting}
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md text-slate-800 disabled:opacity-50 focus:border-blue-600 focus:outline-none"
                  >
                    {ACCOUNT_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleBulkStatusUpdate}
                    disabled={validSelectedIds.length === 0 || bulkSubmitting}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Update Status
                  </button>
                </div>

                {(hasSelectedActive || accountViewFilter !== 'archived') && (
                  <button
                    type="button"
                    onClick={() => handleBulkArchiveToggle('archive')}
                    disabled={
                      validSelectedIds.length === 0 || bulkSubmitting || !hasSelectedActive
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    Archive
                  </button>
                )}

                {(hasSelectedArchived || accountViewFilter === 'archived') && (
                  <button
                    type="button"
                    onClick={() => handleBulkArchiveToggle('unarchive')}
                    disabled={
                      validSelectedIds.length === 0 || bulkSubmitting || !hasSelectedArchived
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArchiveRestore className="w-3.5 h-3.5" />
                    Restore
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleBulkExport('json')}
                  disabled={validSelectedIds.length === 0 || bulkSubmitting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export JSON
                </button>

                <button
                  type="button"
                  onClick={() => handleBulkExport('csv')}
                  disabled={validSelectedIds.length === 0 || bulkSubmitting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
            </div>

            {(bulkNotice || bulkError) && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className={bulkError ? 'text-red-700 font-medium' : 'text-blue-700 font-medium'}>
                  {bulkError ?? bulkNotice}
                </span>
                <button
                  type="button"
                  aria-label="Dismiss bulk action message"
                  onClick={() => {
                    setBulkNotice(null);
                    setBulkError(null);
                  }}
                  className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {accounts.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">
            No recovery accounts registered yet. Register accounts above to monitor MFA/passkey
            readiness and speed up guided recovery.
          </div>
        ) : filteredAccounts.length === 0 ? (
          <div className="p-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <span>
              {accountSearchQuery.trim()
                ? `No ${accountViewFilter === 'all' ? '' : `${accountViewFilter} `}accounts match "${accountSearchQuery.trim()}".`
                : accountViewFilter === 'archived'
                  ? 'No archived recovery accounts.'
                  : 'No active recovery accounts in this view.'}
            </span>
            <div className="flex items-center gap-2">
              {accountSearchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setAccountSearchQuery('')}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Clear filter
                </button>
              )}
              {accountViewFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setAccountViewFilter('all')}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Show all ({accounts.length})
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 pl-6 pr-2 w-10">
                    <input
                      ref={selectAllCheckboxRef}
                      type="checkbox"
                      aria-label="Select all visible accounts"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      className="rounded border-slate-300 text-blue-600 cursor-pointer"
                    />
                  </th>
                  <th className="py-2.5 px-4 font-semibold">Account &amp; Provider</th>
                  <th className="py-2.5 px-4 font-semibold">Category</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold">Security Health</th>
                  <th className="py-2.5 px-4 font-semibold">Channels &amp; Hardening</th>
                  <th className="py-2.5 px-4 font-semibold">Warnings</th>
                  <th className="py-2.5 px-6 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredAccounts.map((acc) => {
                  const isSelected = selectedIdSet.has(acc.id);
                  const health = getAccountSecurityHealth(acc);
                  return (
                    <tr
                      key={acc.id}
                      className={`align-top transition-colors ${
                        isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-3 pl-6 pr-2 w-10">
                        <input
                          type="checkbox"
                          aria-label={`Select ${acc.label}`}
                          checked={isSelected}
                          onChange={() => toggleAccountSelection(acc.id)}
                          className="rounded border-slate-300 text-blue-600 cursor-pointer mt-0.5"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{acc.label}</div>
                        <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                          {acc.providerName} · {acc.providerId} · {acc.maskedIdentifier}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">{formatCategoryLabel(acc.category)}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={statusTextTone(acc.status)}>
                          {formatStatusLabel(acc.status)}
                        </span>
                        {acc.archived && (
                          <span className="text-slate-500"> · archived</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono text-xs font-semibold tabular-nums ${
                              health.belowThreshold ? 'text-amber-800' : 'text-emerald-700'
                            }`}
                          >
                            {health.score}/100
                          </span>
                          {health.belowThreshold ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-300 rounded whitespace-nowrap">
                              <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                              Low Health (&lt;70)
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-emerald-700">
                              Nominal
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          {acc.mfaEnabled ? 'MFA' : 'No MFA'} · {acc.passkeyConfigured ? 'Passkey' : 'No Passkey'} · {acc.trustedDevicesCount} dev
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        <div>{acc.configuredMethods.join(', ') || 'none'}</div>
                        <div className="text-slate-500 mt-0.5">
                          MFA:{acc.mfaEnabled ? 'on' : 'off'} · Passkey:
                          {acc.passkeyConfigured ? 'yes' : 'no'} · BackupCodes:
                          {acc.backupCodesStoredOffline ? 'offline' : 'missing'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs">
                        {acc.securityWarnings.length > 0
                          ? acc.securityWarnings.join(' · ')
                          : 'No readiness gaps flagged'}
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDeleteAccount(acc.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs text-red-700 hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Authorized Exposure Check & External Adapter Honesty */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-semibold text-slate-900">
            03. Authorized Exposure Check &amp; External Feed Adapters
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Correlates suspicious login indicators with Cyber Fortress X SOC alerts and Human
            Social pretext detection. External breach and IdP feeds remain honestly gated behind
            authorized connectors.
          </p>
        </div>

        <form
          onSubmit={handleExposureSubmit}
          className="px-6 py-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-3">
            <label htmlFor="exp-label" className="block text-xs font-medium text-slate-700 mb-1">
              Account Label
            </label>
            <input
              id="exp-label"
              type="text"
              required
              value={expLabel}
              onChange={(e) => setExpLabel(e.target.value)}
              placeholder="e.g., Corporate Cloud SSO"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="exp-cat" className="block text-xs font-medium text-slate-700 mb-1">
              Category
            </label>
            <select
              id="exp-cat"
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value as AccountCategory)}
              className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            >
              {ACCOUNT_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-5">
            <label htmlFor="exp-notes" className="block text-xs font-medium text-slate-700 mb-1">
              Observed Activity / Pretext Message (Secret-Free)
            </label>
            <input
              id="exp-notes"
              type="text"
              value={expNotes}
              onChange={(e) => setExpNotes(e.target.value)}
              placeholder="e.g., Unknown sign-in from new region + urgent SMS requesting verification link"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={expLoading}
              className="w-full px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              {expLoading ? 'Checking...' : 'Check Exposure'}
            </button>
          </div>
          {expError && <p className="md:col-span-12 text-xs text-red-600">{expError}</p>}
        </form>

        <div className="p-6 space-y-4 text-xs">
          {expResult && (
            <div className="border border-slate-200 rounded-md p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">
                  Check Result: {expResult.accountLabel}
                </span>
                <span className="font-mono text-amber-700">
                  Breach Feed: {expResult.breachFeedStatus} · SOC Matches:{' '}
                  {expResult.cyberSocAlertsMatched}
                </span>
              </div>
              <p className="text-slate-600">{expResult.breachFeedNote}</p>
              {expResult.suspiciousLoginSignals.length > 0 && (
                <div className="text-red-800">
                  <span className="font-semibold">Signals Detected: </span>
                  {expResult.suspiciousLoginSignals.join(' · ')}
                </div>
              )}
              {expResult.socialPretextWarnings.length > 0 && (
                <div className="text-amber-800">
                  <span className="font-semibold">Social Pretext Warnings: </span>
                  {expResult.socialPretextWarnings.join(' · ')}
                </div>
              )}
              <div>
                <span className="font-semibold text-slate-800">Recommended Containment: </span>
                {expResult.recommendedContainment.join(' · ')}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(overview?.externalAdapters ?? []).map((adapter) => (
              <div key={adapter.name} className="border border-slate-200 rounded-md p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-900">{adapter.name}</span>
                  <span className="font-mono text-[11px] text-amber-700">{adapter.status}</span>
                </div>
                <p className="text-slate-600">{adapter.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recommendations, History & Retention Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            04. Protection Recommendations &amp; Retention Policy
          </h2>
          <ul className="space-y-2 text-xs text-slate-700">
            {(overview?.protectionRecommendations ?? []).map((rec, i) => (
              <li key={i} className="pb-2 border-b border-slate-100 last:border-0">
                • {rec}
              </li>
            ))}
          </ul>

          <form
            onSubmit={handleApplyRetentionSubmit}
            className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end text-xs"
          >
            <div>
              <label
                htmlFor="ret-cases"
                className="block font-medium text-slate-700 mb-1"
              >
                Case Retention (Days)
              </label>
              <input
                id="ret-cases"
                type="number"
                min={1}
                max={365}
                value={caseRetentionDays}
                onChange={(e) => setCaseRetentionDays(Number(e.target.value))}
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md font-mono tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="ret-history"
                className="block font-medium text-slate-700 mb-1"
              >
                History Retention (Days)
              </label>
              <input
                id="ret-history"
                type="number"
                min={1}
                max={365}
                value={historyRetentionDays}
                onChange={(e) => setHistoryRetentionDays(Number(e.target.value))}
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md font-mono tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer whitespace-nowrap"
            >
              Apply &amp; Prune TTL
            </button>
          </form>
          {retentionNotice && <p className="text-xs text-emerald-700">{retentionNotice}</p>}
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            05. Recovery History Audit ({history.length})
          </h2>
          {history.length > 0 ? (
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto text-xs">
              {history.slice(0, 20).map((entry) => (
                <div key={entry.id} className="py-2.5 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-medium text-slate-900">{entry.action}</span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {new Date(entry.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-slate-600">{entry.summary}</div>
                  <div className="font-mono text-[11px] text-slate-500">
                    Actor: {entry.actor} · Status: {formatStatusLabel(entry.statusAfter)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              No recovery audit events recorded yet. Account registrations, recovery cases, step
              progress, and outcome confirmations appear here.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
