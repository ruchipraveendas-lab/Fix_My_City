import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Trash2, X } from 'lucide-react';
import {
  COMPLAINT_STATUSES,
  type AppRoute,
  type Complaint,
  type ComplaintHistoryItem,
} from '../types';
import {
  deleteComplaint,
  fetchComplaintByCode,
  fetchMyComplaints,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  ComplaintImage,
  formatDateTime,
  formatShortDate,
  getPriorityTextClass,
  getStatusTextClass,
} from '../components/ComplaintVisual';
import { HistoryTimeline, StatusProgressBar } from '../components/StatusTimeline';

interface MyComplaintsProps {
  onNavigate: (route: AppRoute) => void;
}

export function MyComplaints({ onNavigate }: MyComplaintsProps) {
  const { isAuthenticated, token, user } = useAuth();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Complaint | null>(null);
  const [selectedHistory, setSelectedHistory] = useState<ComplaintHistoryItem[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadComplaints = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMyComplaints(token, { status: statusFilter, search });
      setComplaints(res.complaints);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your complaints.');
    } finally {
      setLoading(false);
    }
  }, [token, statusFilter, search]);

  useEffect(() => {
    if (isAuthenticated && token) {
      void loadComplaints();
    }
  }, [isAuthenticated, token, loadComplaints]);

  const openDetail = async (complaint: Complaint) => {
    setSelected(complaint);
    setSelectedHistory([]);
    setConfirmDeleteId(null);
    setDetailLoading(true);
    try {
      const detail = await fetchComplaintByCode(complaint.complaintCode, token);
      setSelected(detail.complaint);
      setSelectedHistory(detail.history);
    } catch {
      // Keep summary data if detail refresh fails
    } finally {
      setDetailLoading(false);
    }
  };

  const handleWithdraw = async (id: string) => {
    if (!token) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteComplaint(token, id);
      setSelected(null);
      setConfirmDeleteId(null);
      await loadComplaints();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not withdraw complaint.');
    } finally {
      setDeleting(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Citizen Dashboard
          </h1>
          <p className="text-sm text-slate-600">
            Sign in to view your submitted complaints, department assignments, and resolution
            history.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="px-5 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const totalCount = complaints.length;
  const resolvedCount = complaints.filter((c) => c.status === 'Resolved').length;
  const activeCount = complaints.filter((c) =>
    ['Submitted', 'Under Review', 'Assigned', 'In Progress'].includes(c.status)
  ).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-medium text-slate-500">Citizen Dashboard</p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 mt-1">
            {user?.name}&rsquo;s complaints
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('report')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Report New Issue
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 bg-white border border-slate-200 rounded-xl divide-x divide-slate-200 mb-8">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">My Reports</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-slate-900">
            {totalCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Active / Open</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-700">
            {activeCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Resolved</p>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-700">
            {resolvedCount}
          </p>
        </div>
      </div>

      {/* Filter & search bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {['All', ...COMPLAINT_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, title, or street..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:border-blue-700 focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 mb-6">
          {error}
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {[1, 2, 3].map((n) => (
            <div key={n} className="p-5 flex items-center justify-between animate-pulse">
              <div className="space-y-2 w-2/3">
                <div className="h-3 bg-slate-200 rounded w-1/4" />
                <div className="h-4 bg-slate-200 rounded w-2/3" />
              </div>
              <div className="h-4 bg-slate-200 rounded w-20" />
            </div>
          ))}
        </div>
      ) : complaints.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            No complaints yet
          </h2>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            {statusFilter === 'All' && !search
              ? 'When you report a street, drainage, lighting, or sanitation problem, it will appear here with its live resolution timeline.'
              : 'No complaints match your current filter.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="mt-5 px-5 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 cursor-pointer"
          >
            Submit Your First Report
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[700px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="px-5 py-3.5">Complaint ID</th>
                <th className="px-5 py-3.5">Issue &amp; Location</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Department</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Filed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {complaints.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => void openDetail(c)}
                  className="hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <td className="px-5 py-4 font-mono text-xs font-medium text-slate-800 whitespace-nowrap">
                    {c.complaintCode}
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-medium text-slate-900">{c.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{c.location}</p>
                  </td>
                  <td className="px-5 py-4 text-slate-600 whitespace-nowrap">{c.category}</td>
                  <td className="px-5 py-4 text-slate-600 whitespace-nowrap">
                    {c.departmentName || 'Pending triage'}
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap text-xs">
                    <span className={getStatusTextClass(c.status)}>{c.status}</span>
                  </td>
                  <td className="px-5 py-4 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                    {formatShortDate(c.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Detail Slide-over Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          role="dialog"
          aria-modal="true"
          aria-label={`Details for ${selected.complaintCode}`}
        >
          <div className="w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-slate-200 flex flex-col">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 z-10">
              <div>
                <p className="font-mono text-xs font-medium text-slate-500">
                  {selected.complaintCode}
                </p>
                <h2 className="font-display text-lg font-semibold text-slate-900 leading-tight">
                  Complaint details
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close complaint details"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                  <span>{selected.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className={getPriorityTextClass(selected.priority)}>
                    {selected.priority} priority
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={getStatusTextClass(selected.status)}>{selected.status}</span>
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900">{selected.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{selected.description}</p>
              </div>

              <StatusProgressBar currentStatus={selected.status} />

              <div className="aspect-[16/10] w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <ComplaintImage
                  src={selected.image}
                  alt={`Photo for ${selected.complaintCode}`}
                  category={selected.category}
                  className="w-full h-full"
                />
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-t border-slate-200 pt-5">
                <div>
                  <dt className="text-xs font-medium text-slate-500">Location</dt>
                  <dd className="mt-1 text-slate-900">{selected.location}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Assigned Department</dt>
                  <dd className="mt-1 text-slate-900">
                    {selected.departmentName || 'Pending triage'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Submitted</dt>
                  <dd className="mt-1 font-mono tabular-nums text-xs text-slate-700">
                    {formatDateTime(selected.createdAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Coordinates</dt>
                  <dd className="mt-1 font-mono tabular-nums text-xs text-slate-700">
                    {selected.latitude !== null && selected.longitude !== null
                      ? `${selected.latitude}, ${selected.longitude}`
                      : 'Not recorded'}
                  </dd>
                </div>
              </dl>

              {selected.rejectionReason && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  <strong className="font-semibold">Rejection reason: </strong>
                  {selected.rejectionReason}
                </div>
              )}

              <div>
                <h4 className="font-display text-base font-semibold text-slate-900 mb-3">
                  Status timeline
                </h4>
                {detailLoading ? (
                  <p className="text-sm text-slate-500">Loading history...</p>
                ) : (
                  <HistoryTimeline history={selectedHistory} />
                )}
              </div>

              {selected.status === 'Submitted' && (
                <div className="pt-4 border-t border-slate-200">
                  {confirmDeleteId === selected.id ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                      <span className="text-xs text-red-800">
                        Withdraw this report permanently?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={() => void handleWithdraw(selected.id)}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-red-700 rounded-md hover:bg-red-800 disabled:opacity-50 cursor-pointer"
                        >
                          {deleting ? 'Removing...' : 'Confirm Withdraw'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selected.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Withdraw submitted report
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
