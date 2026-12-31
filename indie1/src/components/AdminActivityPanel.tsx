import { useMemo, useState } from 'react';
import { Activity, BookOpenCheck, FileSearch, MessageSquareWarning, ShieldCheck, Users } from 'lucide-react';
import { ADMIN_ROLE_META, type AdminActivityEntry } from '../types';

interface AdminActivityPanelProps {
  entries: AdminActivityEntry[];
  isOwner: boolean;
}

type ActivityFilter = 'all' | 'game' | 'moderation' | 'admin';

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

export function AdminActivityPanel({ entries, isOwner }: AdminActivityPanelProps) {
  const [filter, setFilter] = useState<ActivityFilter>('all');

  const filtered = useMemo(() => {
    if (filter === 'game') return entries.filter((e) => e.targetType === 'game');
    if (filter === 'moderation') {
      return entries.filter(
        (e) =>
          e.targetType === 'report' || e.targetType === 'user' || e.targetType === 'dictionary'
      );
    }
    if (filter === 'admin') {
      return entries.filter((e) => e.targetType === 'admin' || e.targetType === 'invite');
    }
    return entries;
  }, [entries, filter]);

  return (
    <div className="overflow-hidden rounded-2xl border border-[#DCE4EE] bg-white">
      <div className="flex flex-col gap-3 border-b border-[#E6ECF3] bg-[#F8FAFD] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#2878D0]" />
          <h2 className="font-display text-base font-bold text-[#172E4D]">
            Administrative activity log ({filtered.length})
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'All actions' },
              { id: 'game', label: 'Game reviews' },
              { id: 'moderation', label: 'Moderation' },
              ...(isOwner ? [{ id: 'admin' as ActivityFilter, label: 'Admins & invites' }] : []),
            ] as { id: ActivityFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[30px] rounded-lg px-2.5 text-xs font-bold cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#2878D0] text-white'
                  : 'border border-[#DCE4EE] bg-white text-[#4A5F7A] hover:text-[#172E4D]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="px-5 py-12 text-center text-sm text-[#64748B]">
          No administrative activity has been logged yet.
        </p>
      ) : (
        <ul className="divide-y divide-[#E6ECF3]">
          {filtered.map((entry) => {
            const Icon =
              entry.targetType === 'game'
                ? FileSearch
                : entry.targetType === 'report' || entry.targetType === 'user'
                ? MessageSquareWarning
                : entry.targetType === 'dictionary'
                ? BookOpenCheck
                : entry.targetType === 'invite'
                ? ShieldCheck
                : Users;
            const roleLabel =
              entry.actorRole === 'invitee'
                ? 'Invitee'
                : ADMIN_ROLE_META[entry.actorRole].short;
            return (
              <li key={entry.id} className="flex items-start gap-3 px-5 py-4 text-xs">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF3FC] text-[#2878D0]">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-[#172E4D]">{entry.actorName}</span>
                      <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-bold text-[#475569]">
                        {roleLabel}
                      </span>
                      <span className="text-[#64748B]">·</span>
                      <span className="font-semibold text-[#2878D0]">
                        {entry.action.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#64748B]">
                      {formatDateTime(entry.createdAt)}
                    </span>
                  </div>
                  <p className="mt-0.5 font-semibold text-[#172E4D]">{entry.targetLabel}</p>
                  {entry.details && (
                    <p className="mt-1 rounded-lg bg-[#F8FAFD] px-3 py-1.5 text-[#38506D]">
                      {entry.details}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
