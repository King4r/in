import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Flag,
  Loader2,
  MessageSquareWarning,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  TestTube2,
  Trash2,
} from 'lucide-react';
import {
  ADMIN_ROLE_META,
  type AdminActivityEntry,
  type AdminRole,
  type ModerationCategory,
  type ModerationDictionaryTerm,
  type ModerationEnforcementAction,
  type ModerationEventEntry,
  type ModerationReport,
  type ModerationSeverity,
} from '../types';
import {
  addModerationDictionaryTerm,
  deleteModerationDictionaryTerm,
  enforceModerationReportAction,
  fetchModerationDictionary,
  fetchModerationEvents,
  fetchModerationReports,
  fetchServerDictionaryStatus,
  flagReportAsAssistant,
  syncDictionaryToServer,
  testPhraseOnServer,
  toggleModerationDictionaryTerm,
  type ServerDictionaryStatus,
  type ServerModerationResult,
} from '../lib/messagingStore';
import { getFriendlyError } from '../lib/imageUtils';
import { ConfirmSafetyModal } from './SafetyActionModals';

interface AdminModerationPanelProps {
  currentUid: string;
  adminName: string;
  effectiveRole: AdminRole;
  canDecide: boolean;
  activity: AdminActivityEntry[];
  onActivityRefresh: () => void;
  onToast: (msg: string) => void;
}

type ModerationSubTab = 'reports' | 'events' | 'dictionary';
type ReportFilter = 'open' | 'flagged' | 'resolved' | 'dismissed' | 'all';

const REPORT_STATUS_STYLE: Record<string, string> = {
  open: 'border-amber-200 bg-amber-50 text-amber-800',
  reviewing: 'border-blue-200 bg-blue-50 text-[#2878D0]',
  resolved: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  dismissed: 'border-[#CBD7E5] bg-[#F1F5F9] text-[#475569]',
};

const MODERATION_CATEGORIES: ModerationCategory[] = [
  'profanity',
  'insult',
  'slur',
  'harassment',
  'threat',
  'spam',
];

function formatDateTime(iso: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function AdminModerationPanel({
  currentUid,
  adminName,
  effectiveRole,
  canDecide,
  activity,
  onActivityRefresh,
  onToast,
}: AdminModerationPanelProps) {
  const [subTab, setSubTab] = useState<ModerationSubTab>('reports');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [events, setEvents] = useState<ModerationEventEntry[]>([]);
  const [dictionary, setDictionary] = useState<ModerationDictionaryTerm[]>([]);
  const [serverStatus, setServerStatus] = useState<ServerDictionaryStatus | null>(null);

  const [reportFilter, setReportFilter] = useState<ReportFilter>('open');
  const [reportSearch, setReportSearch] = useState('');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [assistantNotes, setAssistantNotes] = useState('');
  const [assistantFlagged, setAssistantFlagged] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  // Dictionary add form
  const [newTerm, setNewTerm] = useState('');
  const [newCategory, setNewCategory] = useState<ModerationCategory>('profanity');
  const [newSeverity, setNewSeverity] = useState<ModerationSeverity>('mild');
  const [newMatchMode, setNewMatchMode] = useState<'word' | 'phrase'>('word');
  const [addingTerm, setAddingTerm] = useState(false);
  const [syncingDict, setSyncingDict] = useState(false);
  const [termToDelete, setTermToDelete] = useState<ModerationDictionaryTerm | null>(null);

  // Dry-run tester
  const [testInput, setTestInput] = useState('');
  const [testResult, setTestResult] = useState<ServerModerationResult | null>(null);
  const [testingPhrase, setTestingPhrase] = useState(false);

  // Confirm enforcement modal
  const [pendingEnforcement, setPendingEnforcement] = useState<{
    report: ModerationReport;
    action: Exclude<ModerationEnforcementAction, ''>;
    label: string;
    description: string;
    tone: 'danger' | 'warning' | 'primary';
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [reportsList, eventsList, dictList] = await Promise.all([
        fetchModerationReports(150),
        fetchModerationEvents(150),
        fetchModerationDictionary(),
      ]);
      setReports(reportsList);
      setEvents(eventsList);
      setDictionary(dictList);

      if (canDecide) {
        // Keep server filter engine synced with Firestore dictionary
        syncDictionaryToServer(dictList)
          .then(() => fetchServerDictionaryStatus())
          .then(setServerStatus)
          .catch(() => {
            fetchServerDictionaryStatus().then(setServerStatus).catch(() => setServerStatus(null));
          });
      }
    } catch (err) {
      setError(getFriendlyError(err, 'Could not load moderation data.'));
    } finally {
      setLoading(false);
    }
  }, [canDecide]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectedReport = useMemo(
    () => reports.find((r) => r.id === selectedReportId) ?? null,
    [reports, selectedReportId]
  );

  const openReport = (report: ModerationReport) => {
    setSelectedReportId(report.id);
    setResolutionNotes(report.resolutionNotes || '');
    setAssistantNotes(report.assistantNotes || '');
    setAssistantFlagged(report.assistantFlagged);
  };

  const counts = useMemo(
    () => ({
      open: reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length,
      flagged: reports.filter((r) => r.assistantFlagged).length,
      resolved: reports.filter((r) => r.status === 'resolved').length,
      dismissed: reports.filter((r) => r.status === 'dismissed').length,
    }),
    [reports]
  );

  const filteredReports = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    return reports.filter((r) => {
      const matchStatus =
        reportFilter === 'all'
          ? true
          : reportFilter === 'open'
          ? r.status === 'open' || r.status === 'reviewing'
          : reportFilter === 'flagged'
          ? r.assistantFlagged
          : r.status === reportFilter;
      const matchQuery =
        !q ||
        r.targetUsername.toLowerCase().includes(q) ||
        r.reporterUsername.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.reportedMessageText.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [reports, reportFilter, reportSearch]);

  const moderationActivity = useMemo(
    () =>
      activity.filter(
        (a) =>
          a.targetType === 'report' || a.targetType === 'user' || a.targetType === 'dictionary'
      ),
    [activity]
  );

  const handleSaveAssistantFlag = async () => {
    if (!selectedReport) return;
    setBusyAction(true);
    setError('');
    try {
      const updated = await flagReportAsAssistant({
        report: selectedReport,
        actorUid: currentUid,
        actorName: adminName,
        actorRole: effectiveRole,
        flagged: assistantFlagged,
        notes: assistantNotes,
      });
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      onActivityRefresh();
      onToast(
        assistantFlagged
          ? `Flagged report on @${updated.targetUsername} for moderator review`
          : `Saved internal notes for report on @${updated.targetUsername}`
      );
    } catch (err) {
      setError(getFriendlyError(err, 'Could not update report notes.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmEnforcement = async () => {
    if (!pendingEnforcement || !canDecide) return;
    setBusyAction(true);
    setError('');
    try {
      const updated = await enforceModerationReportAction({
        report: pendingEnforcement.report,
        actorUid: currentUid,
        actorName: adminName,
        actorRole: effectiveRole,
        action: pendingEnforcement.action,
        resolutionNotes,
      });
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      onActivityRefresh();
      onToast(
        pendingEnforcement.action === 'dismissed'
          ? `Dismissed report on @${updated.targetUsername}`
          : `Applied ${pendingEnforcement.label.toLowerCase()} to @${updated.targetUsername}`
      );
      setPendingEnforcement(null);
    } catch (err) {
      setError(getFriendlyError(err, 'Could not apply moderation action.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTerm.trim().toLowerCase();
    if (!cleaned || !canDecide) return;
    if (cleaned.length < 2) {
      setError('Terms must be at least 2 characters long.');
      return;
    }
    if (dictionary.some((t) => t.term.toLowerCase() === cleaned)) {
      setError('That term already exists in the custom dictionary.');
      return;
    }

    setAddingTerm(true);
    setError('');
    try {
      const created = await addModerationDictionaryTerm({
        term: cleaned,
        category: newCategory,
        severity: newSeverity,
        matchMode: newMatchMode,
        actorUid: currentUid,
        actorName: adminName,
        actorRole: effectiveRole,
        existingTerms: dictionary,
      });
      setDictionary((prev) => [...prev, created].sort((a, b) => a.term.localeCompare(b.term)));
      setNewTerm('');
      onActivityRefresh();
      fetchServerDictionaryStatus().then(setServerStatus).catch(() => {});
      onToast('Added custom filter term and synced server');
    } catch (err) {
      setError(getFriendlyError(err, 'Could not add dictionary term.'));
    } finally {
      setAddingTerm(false);
    }
  };

  const handleToggleTerm = async (term: ModerationDictionaryTerm) => {
    if (!canDecide) return;
    setError('');
    try {
      const updated = await toggleModerationDictionaryTerm({
        term,
        enabled: !term.enabled,
        actorUid: currentUid,
        actorName: adminName,
        actorRole: effectiveRole,
        existingTerms: dictionary,
      });
      setDictionary((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      onActivityRefresh();
      fetchServerDictionaryStatus().then(setServerStatus).catch(() => {});
      onToast(updated.enabled ? 'Filter rule enabled' : 'Filter rule paused');
    } catch (err) {
      setError(getFriendlyError(err, 'Could not update rule.'));
    }
  };

  const handleConfirmDeleteTerm = async () => {
    if (!termToDelete || !canDecide) return;
    setBusyAction(true);
    setError('');
    try {
      await deleteModerationDictionaryTerm({
        term: termToDelete,
        actorUid: currentUid,
        actorName: adminName,
        actorRole: effectiveRole,
        existingTerms: dictionary,
      });
      setDictionary((prev) => prev.filter((t) => t.id !== termToDelete.id));
      setTermToDelete(null);
      onActivityRefresh();
      fetchServerDictionaryStatus().then(setServerStatus).catch(() => {});
      onToast('Removed filter term and synced server');
    } catch (err) {
      setError(getFriendlyError(err, 'Could not delete rule.'));
    } finally {
      setBusyAction(false);
    }
  };

  const handleManualSync = async () => {
    if (!canDecide) return;
    setSyncingDict(true);
    setError('');
    try {
      await syncDictionaryToServer(dictionary);
      const status = await fetchServerDictionaryStatus();
      setServerStatus(status);
      onToast('Moderation dictionary synced to server');
    } catch (err) {
      setError(getFriendlyError(err, 'Could not sync dictionary.'));
    } finally {
      setSyncingDict(false);
    }
  };

  const handleTestPhrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testInput.trim() || !canDecide) return;
    setTestingPhrase(true);
    setError('');
    try {
      const res = await testPhraseOnServer(testInput);
      setTestResult(res);
    } catch (err) {
      setError(getFriendlyError(err, 'Could not test phrase against server filter.'));
    } finally {
      setTestingPhrase(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-1">
          {(
            [
              { id: 'reports', label: `Reports Queue (${counts.open})`, icon: MessageSquareWarning },
              { id: 'events', label: `Moderation Log (${events.length})`, icon: ShieldAlert },
              { id: 'dictionary', label: `Word Filter (${dictionary.length})`, icon: BookOpenCheck },
            ] as { id: ModerationSubTab; label: string; icon: typeof ShieldAlert }[]
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F47B35] text-white'
                    : 'text-[#4A5F7A] hover:bg-white hover:text-[#172E4D]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#CBD7E5] bg-white px-3 text-xs font-semibold text-[#172E4D] hover:border-[#2878D0] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh moderation</span>
        </button>
      </div>

      {!canDecide && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#D4E4F5] bg-[#EAF3FC] px-4 py-3 text-xs text-[#172E4D]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2878D0]" />
          <p>
            Signed in as <strong>{ADMIN_ROLE_META[effectiveRole].label}</strong>. You can inspect
            reports, add internal notes, and flag urgent cases for Moderators or Owners. Enforcement
            actions and word-filter updates require Owner or Game Moderator permissions.
          </p>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-14 text-[#64748B]">
          <Loader2 className="h-6 w-6 animate-spin text-[#2878D0]" />
          <p className="mt-2.5 text-xs font-medium">Loading safety reports &amp; filter logs...</p>
        </div>
      ) : (
        <>
          {/* REPORTS QUEUE */}
          {subTab === 'reports' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-6">
                <div className="flex flex-col gap-2.5 rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'open', label: `Open (${counts.open})` },
                        { id: 'flagged', label: `Flagged (${counts.flagged})` },
                        { id: 'resolved', label: `Resolved (${counts.resolved})` },
                        { id: 'dismissed', label: `Dismissed (${counts.dismissed})` },
                        { id: 'all', label: 'All' },
                      ] as { id: ReportFilter; label: string }[]
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setReportFilter(f.id)}
                        className={`min-h-[30px] rounded-lg px-2.5 text-[11px] font-bold cursor-pointer ${
                          reportFilter === f.id
                            ? 'bg-[#2878D0] text-white'
                            : 'border border-[#DCE4EE] bg-white text-[#4A5F7A] hover:text-[#172E4D]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7A8EA6]" />
                    <input
                      type="search"
                      value={reportSearch}
                      onChange={(e) => setReportSearch(e.target.value)}
                      placeholder="Search @user, reporter, or reason..."
                      className="min-h-[36px] w-full rounded-lg border border-[#DCE4EE] bg-white pl-8 pr-3 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                    />
                  </div>
                </div>

                {filteredReports.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#CBD7E5] bg-[#F8FAFD] px-6 py-12 text-center">
                    <CheckCircle2 className="mx-auto h-7 w-7 text-[#059669]" />
                    <p className="mt-2 font-display text-sm font-bold text-[#172E4D]">
                      No reports match this view
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      All clear in this moderation filter.
                    </p>
                  </div>
                ) : (
                  <ul className="divide-y divide-[#E6ECF3] overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white">
                    {filteredReports.map((r) => {
                      const active = r.id === selectedReportId;
                      return (
                        <li key={r.id}>
                          <button
                            type="button"
                            onClick={() => openReport(r)}
                            className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer ${
                              active ? 'bg-[#EAF3FC]' : 'hover:bg-[#F8FAFD]'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-display text-sm font-bold text-[#172E4D]">
                                  @{r.targetUsername}
                                </span>
                                <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#475569]">
                                  {r.reportType}
                                </span>
                                {r.assistantFlagged && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                                    <Flag className="h-2.5 w-2.5" />
                                    Flagged
                                  </span>
                                )}
                              </div>
                              <span
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold capitalize ${
                                  REPORT_STATUS_STYLE[r.status] || REPORT_STATUS_STYLE.open
                                }`}
                              >
                                {r.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs font-semibold text-[#C95C1E]">{r.reason}</p>
                            {r.reportedMessageText && (
                              <p className="mt-1 truncate text-xs text-[#4A5F7A]">
                                &ldquo;{r.reportedMessageText}&rdquo;
                              </p>
                            )}
                            <p className="mt-1.5 text-[11px] text-[#64748B]">
                              Reported by @{r.reporterUsername} · {formatDateTime(r.createdAt)}
                            </p>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Detail & Enforcement Panel */}
              <div className="lg:col-span-6">
                {!selectedReport ? (
                  <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD7E5] bg-[#F8FAFD] px-6 text-center">
                    <MessageSquareWarning className="h-8 w-8 text-[#94A3B8]" />
                    <p className="mt-2 font-display text-base font-bold text-[#172E4D]">
                      Select a report to review
                    </p>
                    <p className="mt-1 max-w-xs text-xs text-[#64748B]">
                      Inspect the reported content, leave internal assistant notes, or apply a
                      safety decision.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4 rounded-2xl border border-[#DCE4EE] bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EDF1F6] pb-3.5">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-[#2878D0]">
                          {selectedReport.reportType === 'message'
                            ? 'Reported Message'
                            : 'Reported Account'}
                        </p>
                        <h3 className="mt-0.5 font-display text-xl font-bold text-[#172E4D]">
                          @{selectedReport.targetUsername}
                        </h3>
                        <p className="text-xs text-[#64748B]">
                          Submitted by @{selectedReport.reporterUsername} ·{' '}
                          {formatDateTime(selectedReport.createdAt)}
                        </p>
                      </div>
                      <span
                        className={`rounded-md border px-2.5 py-1 text-xs font-bold capitalize ${
                          REPORT_STATUS_STYLE[selectedReport.status] || REPORT_STATUS_STYLE.open
                        }`}
                      >
                        {selectedReport.status}
                      </span>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div className="rounded-xl bg-[#FFF4EC] p-3">
                        <p className="font-bold text-[#9A3412]">Reason</p>
                        <p className="mt-0.5 text-[#172E4D]">{selectedReport.reason}</p>
                      </div>

                      {selectedReport.reportedMessageText && (
                        <div className="rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-3">
                          <p className="font-bold text-[#172E4D]">Message snapshot</p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-[#38506D]">
                            {selectedReport.reportedMessageText}
                          </p>
                          {selectedReport.reportedMessageSentAt && (
                            <p className="mt-1 text-[10px] text-[#64748B]">
                              Sent {formatDateTime(selectedReport.reportedMessageSentAt)}
                            </p>
                          )}
                        </div>
                      )}

                      {selectedReport.details && (
                        <div className="rounded-xl border border-[#DCE4EE] bg-white p-3">
                          <p className="font-bold text-[#172E4D]">Reporter context</p>
                          <p className="mt-0.5 whitespace-pre-wrap text-[#38506D]">
                            {selectedReport.details}
                          </p>
                        </div>
                      )}

                      {selectedReport.reviewedByName && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-emerald-900">
                          <p className="font-bold">
                            Last action: {selectedReport.actionTaken.replace(/_/g, ' ') || 'Updated'}
                          </p>
                          <p className="mt-0.5 text-[11px]">
                            By {selectedReport.reviewedByName} ·{' '}
                            {formatDateTime(selectedReport.reviewedAt)}
                          </p>
                          {selectedReport.resolutionNotes && (
                            <p className="mt-1 text-xs">{selectedReport.resolutionNotes}</p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Assistant Flag & Notes */}
                    <div className="space-y-2.5 rounded-xl border border-[#DCE4EE] bg-[#F8FAFD] p-3.5">
                      <label className="flex items-center justify-between gap-2 text-xs font-bold text-[#172E4D] cursor-pointer">
                        <span className="inline-flex items-center gap-1.5">
                          <Flag
                            className={`h-3.5 w-3.5 ${
                              assistantFlagged ? 'text-rose-600' : 'text-[#64748B]'
                            }`}
                          />
                          <span>Flag for urgent moderator attention</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={assistantFlagged}
                          onChange={(e) => setAssistantFlagged(e.target.checked)}
                          className="h-4 w-4 accent-rose-600 cursor-pointer"
                        />
                      </label>
                      <textarea
                        rows={2}
                        maxLength={1000}
                        value={assistantNotes}
                        onChange={(e) => setAssistantNotes(e.target.value)}
                        placeholder="Internal moderation team notes (never shown to users)..."
                        className="w-full rounded-lg border border-[#CBD7E5] bg-white px-3 py-2 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => void handleSaveAssistantFlag()}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#2878D0] bg-white px-3 text-xs font-bold text-[#2878D0] hover:bg-[#EAF3FC] disabled:opacity-50 cursor-pointer"
                      >
                        {busyAction && <Loader2 className="h-3 w-3 animate-spin" />}
                        <span>Save internal notes &amp; flag</span>
                      </button>
                    </div>

                    {/* Enforcement Actions (Owner & Game Moderator Only) */}
                    {canDecide && (
                      <div className="space-y-3 border-t border-[#EDF1F6] pt-4">
                        <div>
                          <label
                            htmlFor="moderation-resolution-notes"
                            className="block text-xs font-bold text-[#172E4D]"
                          >
                            Decision note (included in Blip&apos;s notice if warning/restricting)
                          </label>
                          <textarea
                            id="moderation-resolution-notes"
                            rows={2}
                            maxLength={1000}
                            value={resolutionNotes}
                            onChange={(e) => setResolutionNotes(e.target.value)}
                            placeholder="Explain the outcome or reminder clearly and neutrally..."
                            className="mt-1.5 w-full rounded-lg border border-[#CBD7E5] bg-white px-3 py-2 text-xs text-[#172E4D] focus:border-[#2878D0] focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          <button
                            type="button"
                            onClick={() =>
                              setPendingEnforcement({
                                report: selectedReport,
                                action: 'dismissed',
                                label: 'Dismiss report',
                                description: `No violation found. Mark this report against @${selectedReport.targetUsername} as dismissed.`,
                                tone: 'primary',
                              })
                            }
                            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-[#CBD7E5] bg-[#F8FAFD] px-2.5 text-xs font-bold text-[#38506D] hover:border-[#172E4D] cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Dismiss</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setPendingEnforcement({
                                report: selectedReport,
                                action: 'warned',
                                label: 'Warn user',
                                description: `Increment warning count and send a Blip guideline reminder to @${selectedReport.targetUsername}.`,
                                tone: 'warning',
                              })
                            }
                            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[#CA8A04] px-2.5 text-xs font-bold text-white hover:bg-[#A16207] cursor-pointer"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            <span>Warn</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setPendingEnforcement({
                                report: selectedReport,
                                action: 'restricted_24h',
                                label: 'Restrict 24h',
                                description: `Temporarily pause direct messaging for @${selectedReport.targetUsername} for 24 hours and send a Blip notice.`,
                                tone: 'warning',
                              })
                            }
                            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[#F47B35] px-2.5 text-xs font-bold text-white hover:bg-[#E06823] cursor-pointer"
                          >
                            <Clock className="h-3.5 w-3.5" />
                            <span>Mute 24h</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setPendingEnforcement({
                                report: selectedReport,
                                action: 'restricted_7d',
                                label: 'Restrict 7 days',
                                description: `Temporarily pause direct messaging for @${selectedReport.targetUsername} for 7 days and send a Blip notice.`,
                                tone: 'danger',
                              })
                            }
                            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[#D9480F] px-2.5 text-xs font-bold text-white hover:bg-[#B83B0B] cursor-pointer"
                          >
                            <Clock className="h-3.5 w-3.5" />
                            <span>Mute 7d</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setPendingEnforcement({
                                report: selectedReport,
                                action: 'suspended',
                                label: 'Suspend account',
                                description: `Suspend @${selectedReport.targetUsername} from messaging and community interaction until restored.`,
                                tone: 'danger',
                              })
                            }
                            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-rose-600 px-2.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            <span>Suspend</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setPendingEnforcement({
                                report: selectedReport,
                                action: 'restored',
                                label: 'Restore access',
                                description: `Lift active messaging restrictions or suspension for @${selectedReport.targetUsername} and notify them via Blip.`,
                                tone: 'primary',
                              })
                            }
                            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-[#059669] px-2.5 text-xs font-bold text-white hover:bg-[#047857] cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Restore</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MODERATION LOG & FILTER EVENTS */}
          {subTab === 'events' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white">
                <div className="border-b border-[#E6ECF3] bg-[#F8FAFD] px-5 py-3.5">
                  <h3 className="font-display text-sm font-bold text-[#172E4D]">
                    Automated filter blocks ({events.length})
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Metadata only — blocked message text is never stored publicly.
                  </p>
                </div>
                {events.length === 0 ? (
                  <p className="px-5 py-10 text-center text-xs text-[#64748B]">
                    No automated moderation blocks recorded yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EDF1F6]">
                    {events.map((ev) => (
                      <li key={ev.id} className="px-5 py-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[#172E4D]">@{ev.username}</span>
                            <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#475569]">
                              {ev.category}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                ev.severity === 'severe'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {ev.actionTaken === 'rate_limited' ? 'rate limit' : ev.severity}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-[#64748B]">
                            {formatDateTime(ev.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[10px] text-[#64748B]">
                          Code: {ev.eventCode}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white">
                <div className="border-b border-[#E6ECF3] bg-[#F8FAFD] px-5 py-3.5">
                  <h3 className="font-display text-sm font-bold text-[#172E4D]">
                    Admin moderation history ({moderationActivity.length})
                  </h3>
                </div>
                {moderationActivity.length === 0 ? (
                  <p className="px-5 py-10 text-center text-xs text-[#64748B]">
                    No report decisions or rule updates logged yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EDF1F6]">
                    {moderationActivity.map((entry) => (
                      <li key={entry.id} className="px-5 py-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#172E4D]">
                            {entry.actorName}{' '}
                            <span className="font-semibold text-[#2878D0]">
                              · {entry.action.replace(/_/g, ' ')}
                            </span>
                          </span>
                          <span className="font-mono text-[10px] text-[#64748B]">
                            {formatDateTime(entry.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 font-semibold text-[#38506D]">{entry.targetLabel}</p>
                        {entry.details && (
                          <p className="mt-0.5 text-[11px] text-[#64748B]">{entry.details}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* WORD FILTER DICTIONARY */}
          {subTab === 'dictionary' && (
            <div className="space-y-5">
              {/* Engine status card */}
              <div className="flex flex-col gap-3 rounded-2xl border border-[#D4E4F5] bg-[#EAF3FC] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs text-[#172E4D]">
                  <p className="font-display text-sm font-bold">
                    Server-side moderation engine
                  </p>
                  <p className="mt-0.5 text-[#38506D]">
                    Base safety list stays strictly on the server (never exposed to players). Add
                    custom terms below to block extra words or phrases immediately without
                    redeploying code.
                  </p>
                  {serverStatus && (
                    <p className="mt-1.5 font-mono text-[11px] font-semibold text-[#2878D0]">
                      {serverStatus.baseTermsCount} base rules · {serverStatus.enabledCustomCount}/
                      {serverStatus.customTermsCount} custom rules active · Synced{' '}
                      {formatDateTime(serverStatus.lastSyncedAt)}
                    </p>
                  )}
                </div>
                {canDecide && (
                  <button
                    type="button"
                    disabled={syncingDict}
                    onClick={() => void handleManualSync()}
                    className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-[#2878D0] px-3.5 text-xs font-bold text-white hover:bg-[#1E61AC] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${syncingDict ? 'animate-spin' : ''}`} />
                    <span>Sync to server</span>
                  </button>
                )}
              </div>

              {canDecide && (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  {/* Add Term Form */}
                  <form
                    onSubmit={(e) => void handleAddTerm(e)}
                    className="space-y-3 rounded-2xl border border-[#DCE4EE] bg-white p-5 lg:col-span-7"
                  >
                    <h3 className="font-display text-sm font-bold text-[#172E4D]">
                      Add custom prohibited term or phrase
                    </h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="mod-new-term"
                          className="block text-[11px] font-bold text-[#4A5F7A]"
                        >
                          Word or phrase (case-insensitive, catches obfuscation automatically)
                        </label>
                        <input
                          id="mod-new-term"
                          type="text"
                          maxLength={80}
                          value={newTerm}
                          onChange={(e) => setNewTerm(e.target.value)}
                          placeholder="Enter word or phrase..."
                          className="mt-1 min-h-[40px] w-full rounded-lg border border-[#CBD7E5] bg-[#F8FAFD] px-3 text-xs text-[#172E4D] focus:border-[#2878D0] focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#4A5F7A]">
                          Category
                        </label>
                        <select
                          value={newCategory}
                          onChange={(e) => setNewCategory(e.target.value as ModerationCategory)}
                          className="mt-1 min-h-[38px] w-full rounded-lg border border-[#CBD7E5] bg-white px-2.5 text-xs text-[#172E4D]"
                        >
                          {MODERATION_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-bold text-[#4A5F7A]">
                            Severity
                          </label>
                          <select
                            value={newSeverity}
                            onChange={(e) => setNewSeverity(e.target.value as ModerationSeverity)}
                            className="mt-1 min-h-[38px] w-full rounded-lg border border-[#CBD7E5] bg-white px-2 text-xs text-[#172E4D]"
                          >
                            <option value="mild">mild</option>
                            <option value="severe">severe</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#4A5F7A]">
                            Match
                          </label>
                          <select
                            value={newMatchMode}
                            onChange={(e) => setNewMatchMode(e.target.value as 'word' | 'phrase')}
                            className="mt-1 min-h-[38px] w-full rounded-lg border border-[#CBD7E5] bg-white px-2 text-xs text-[#172E4D]"
                          >
                            <option value="word">word</option>
                            <option value="phrase">phrase</option>
                          </select>
                        </div>
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={addingTerm || newTerm.trim().length < 2}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#F47B35] px-4 text-xs font-bold text-white hover:bg-[#E06823] disabled:opacity-50 cursor-pointer"
                    >
                      {addingTerm ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      <span>Add &amp; activate rule</span>
                    </button>
                  </form>

                  {/* Dry-run tester */}
                  <form
                    onSubmit={(e) => void handleTestPhrase(e)}
                    className="space-y-3 rounded-2xl border border-[#DCE4EE] bg-white p-5 lg:col-span-5"
                  >
                    <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-[#172E4D]">
                      <TestTube2 className="h-4 w-4 text-[#2878D0]" />
                      <span>Test filter (dry run)</span>
                    </h3>
                    <input
                      type="text"
                      value={testInput}
                      onChange={(e) => setTestInput(e.target.value)}
                      placeholder="Try obfuscated text or normal sentence..."
                      className="min-h-[40px] w-full rounded-lg border border-[#CBD7E5] bg-[#F8FAFD] px-3 text-xs text-[#172E4D] focus:border-[#2878D0] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={testingPhrase || !testInput.trim()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#2878D0] bg-white px-3.5 text-xs font-bold text-[#2878D0] hover:bg-[#EAF3FC] disabled:opacity-50 cursor-pointer"
                    >
                      {testingPhrase && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Check message</span>
                    </button>
                    {testResult && (
                      <div
                        className={`rounded-xl border p-3 text-xs ${
                          testResult.allowed
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-rose-200 bg-rose-50 text-rose-800'
                        }`}
                      >
                        <p className="font-bold">
                          {testResult.allowed ? 'Allowed' : `Blocked (${testResult.category || 'rule'})`}
                        </p>
                        {testResult.warning && <p className="mt-1">{testResult.warning}</p>}
                      </div>
                    )}
                  </form>
                </div>
              )}

              {/* Terms Table */}
              <div className="overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white">
                <div className="border-b border-[#E6ECF3] bg-[#F8FAFD] px-5 py-3.5">
                  <h3 className="font-display text-sm font-bold text-[#172E4D]">
                    Custom rules ({dictionary.length})
                  </h3>
                </div>
                {dictionary.length === 0 ? (
                  <p className="px-5 py-10 text-center text-xs text-[#64748B]">
                    No custom terms added yet. The server&apos;s built-in safety dictionary is
                    already active.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#EDF1F6]">
                    {dictionary.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-[#172E4D]">{item.term}</span>
                            <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#475569]">
                              {item.category}
                            </span>
                            <span className="rounded bg-[#EAF3FC] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#2878D0]">
                              {item.matchMode}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                item.severity === 'severe'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              {item.severity}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#64748B]">
                            Added by {item.addedByName}
                          </p>
                        </div>

                        {canDecide && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleToggleTerm(item)}
                              className={`min-h-[30px] rounded-lg border px-2.5 text-[11px] font-bold cursor-pointer ${
                                item.enabled
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-[#CBD7E5] bg-[#F1F5F9] text-[#64748B]'
                              }`}
                            >
                              {item.enabled ? 'Active' : 'Paused'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setTermToDelete(item)}
                              aria-label={`Remove rule ${item.term}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Confirm enforcement modal */}
      <ConfirmSafetyModal
        open={Boolean(pendingEnforcement)}
        title={pendingEnforcement ? `${pendingEnforcement.label}?` : ''}
        description={pendingEnforcement?.description || ''}
        confirmLabel={pendingEnforcement?.label || 'Confirm'}
        tone={pendingEnforcement?.tone || 'primary'}
        busy={busyAction}
        onCancel={() => setPendingEnforcement(null)}
        onConfirm={() => void handleConfirmEnforcement()}
      />

      {/* Confirm delete dictionary term modal */}
      <ConfirmSafetyModal
        open={Boolean(termToDelete)}
        title="Remove custom filter term?"
        description={
          termToDelete
            ? `Remove "${termToDelete.term}" from your custom moderation dictionary and re-sync the server filter.`
            : ''
        }
        confirmLabel="Remove rule"
        tone="danger"
        busy={busyAction}
        onCancel={() => setTermToDelete(null)}
        onConfirm={() => void handleConfirmDeleteTerm()}
      />
    </div>
  );
}
