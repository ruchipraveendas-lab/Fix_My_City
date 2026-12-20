import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, MapPin, Search } from 'lucide-react';
import type { AppRoute, Complaint, ComplaintHistoryItem } from '../types';
import { fetchComplaintByCode } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  ComplaintImage,
  formatDateTime,
  getPriorityTextClass,
  getStatusTextClass,
} from '../components/ComplaintVisual';
import { HistoryTimeline, StatusProgressBar } from '../components/StatusTimeline';

interface TrackComplaintProps {
  initialCode?: string;
  onNavigate: (route: AppRoute) => void;
}

const SAMPLE_CODES = ['FMC-2026-0001', 'FMC-2026-0002', 'FMC-2026-0003', 'FMC-2026-0004'];

export function TrackComplaint({ initialCode = '', onNavigate }: TrackComplaintProps) {
  const { token } = useAuth();
  const [query, setQuery] = useState(initialCode);
  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [history, setHistory] = useState<ComplaintHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const runLookup = useCallback(
    async (code: string) => {
      const clean = code.trim();
      if (!clean) return;
      setLoading(true);
      setError(null);
      setSearched(true);
      try {
        const result = await fetchComplaintByCode(clean, token);
        setComplaint(result.complaint);
        setHistory(result.history);
      } catch (err) {
        setComplaint(null);
        setHistory([]);
        setError(err instanceof Error ? err.message : 'No complaint found.');
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    if (initialCode.trim()) {
      setQuery(initialCode);
      void runLookup(initialCode);
    }
  }, [initialCode, runLookup]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLookup(query);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to overview
      </button>

      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
          Track a complaint
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600">
          Enter your unique complaint ID to view current department assignment and every logged
          status update.
        </p>
      </div>

      {/* Lookup Form */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 mb-8">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter tracking ID (e.g. FMC-2026-0001)"
              className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-700 focus:outline-none"
              aria-label="Complaint tracking ID"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="px-6 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? 'Searching...' : 'Track Status'}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span>Try sample records:</span>
          {SAMPLE_CODES.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setQuery(code);
                void runLookup(code);
              }}
              className="font-mono text-blue-700 hover:underline cursor-pointer"
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-5 text-sm text-red-800">
          {error}
        </div>
      )}

      {!loading && !complaint && !error && !searched && (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-base font-medium text-slate-900">Ready to look up your report</p>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            Complaint IDs follow the format <span className="font-mono">FMC-2026-XXXX</span> and
            are shown right after submitting a report.
          </p>
        </div>
      )}

      {complaint && (
        <article className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Top summary */}
          <div className="p-6 sm:p-8 border-b border-slate-200 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                  <span className="font-mono font-medium text-slate-800">
                    {complaint.complaintCode}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{complaint.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className={getPriorityTextClass(complaint.priority)}>
                    {complaint.priority} Priority
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Filed {formatDateTime(complaint.createdAt)}
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold text-slate-900 leading-snug">
                  {complaint.title}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
                  {complaint.description}
                </p>
              </div>

              <div className="lg:text-right shrink-0">
                <p className="text-xs text-slate-500">Current Status</p>
                <p className={`text-lg font-display mt-0.5 ${getStatusTextClass(complaint.status)}`}>
                  {complaint.status}
                </p>
              </div>
            </div>

            <StatusProgressBar currentStatus={complaint.status} />
          </div>

          {/* Evidence Photo & Details */}
          <div className="grid grid-cols-1 md:grid-cols-12 border-b border-slate-200">
            <div className="md:col-span-5 bg-slate-100 border-b md:border-b-0 md:border-r border-slate-200 aspect-[4/3] md:aspect-auto">
              <ComplaintImage
                src={complaint.image}
                alt={`Evidence photograph for ${complaint.complaintCode}`}
                category={complaint.category}
                className="w-full h-full min-h-[220px]"
              />
            </div>
            <div className="md:col-span-7 p-6 sm:p-8">
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 text-sm">
                <div>
                  <dt className="text-xs font-medium text-slate-500">Location</dt>
                  <dd className="mt-1 text-slate-900 flex items-start gap-1.5">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>{complaint.location}</span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Assigned Department</dt>
                  <dd className="mt-1 text-slate-900 font-medium">
                    {complaint.departmentName || 'Awaiting municipal assignment'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Reported By</dt>
                  <dd className="mt-1 text-slate-900">{complaint.reporterName}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Coordinates</dt>
                  <dd className="mt-1 font-mono tabular-nums text-xs text-slate-700">
                    {complaint.latitude !== null && complaint.longitude !== null
                      ? `${complaint.latitude}, ${complaint.longitude}`
                      : 'Not recorded'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Last Updated</dt>
                  <dd className="mt-1 font-mono tabular-nums text-xs text-slate-700">
                    {formatDateTime(complaint.updatedAt)}
                  </dd>
                </div>
                {complaint.rejectionReason && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-medium text-red-700">Rejection Reason</dt>
                    <dd className="mt-1 text-red-800">{complaint.rejectionReason}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          {/* Chronological history */}
          <div className="p-6 sm:p-8">
            <h3 className="font-display text-lg font-semibold text-slate-900 mb-4">
              Resolution timeline
            </h3>
            <HistoryTimeline history={history} />
          </div>
        </article>
      )}
    </div>
  );
}
