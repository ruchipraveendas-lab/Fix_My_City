import { Check, XCircle } from 'lucide-react';
import type { ComplaintHistoryItem, ComplaintStatus } from '../types';
import { formatDateTime, getStatusTextClass } from './ComplaintVisual';

const PIPELINE_STEPS: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
];

export function StatusProgressBar({ currentStatus }: { currentStatus: ComplaintStatus }) {
  if (currentStatus === 'Rejected') {
    return (
      <div className="border border-red-200 bg-red-50/70 rounded-lg px-4 py-3 flex items-center gap-3 text-sm text-red-800">
        <XCircle className="w-4 h-4 shrink-0" />
        <span>This report was reviewed and marked as rejected. See remarks below for details.</span>
      </div>
    );
  }

  const activeIdx = PIPELINE_STEPS.indexOf(currentStatus);

  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex items-center min-w-[460px] gap-2">
        {PIPELINE_STEPS.map((step, idx) => {
          const isCompleted = idx < activeIdx;
          const isCurrent = idx === activeIdx;
          return (
            <div key={step} className="flex-1 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <div
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono tabular-nums shrink-0 transition-colors ${
                    isCompleted
                      ? 'bg-emerald-700 text-white'
                      : isCurrent
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isCompleted ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                </div>
                {idx < PIPELINE_STEPS.length - 1 && (
                  <div
                    className={`h-[2px] flex-1 ${
                      isCompleted ? 'bg-emerald-700' : 'bg-slate-200'
                    }`}
                  />
                )}
              </div>
              <span
                className={`text-xs whitespace-nowrap ${
                  isCurrent
                    ? 'font-semibold text-slate-900'
                    : isCompleted
                      ? 'font-medium text-emerald-800'
                      : 'text-slate-500'
                }`}
              >
                {step}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HistoryTimeline({ history }: { history: ComplaintHistoryItem[] }) {
  if (!history.length) {
    return (
      <p className="text-sm text-slate-500 py-4">No workflow updates have been logged yet.</p>
    );
  }

  const ordered = [...history].reverse();

  return (
    <ol className="divide-y divide-slate-200 border-t border-slate-200">
      {ordered.map((entry) => (
        <li key={entry.id} className="py-4 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
          <div className="sm:w-40 shrink-0 text-xs font-mono tabular-nums text-slate-500 pt-0.5">
            {formatDateTime(entry.timestamp)}
          </div>
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
              <span className={getStatusTextClass(entry.newStatus)}>{entry.newStatus}</span>
              {entry.previousStatus && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    /
                  </span>
                  <span className="text-xs text-slate-500">from {entry.previousStatus}</span>
                </>
              )}
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-slate-600">{entry.updatedByName}</span>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{entry.remarks}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
