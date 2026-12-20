import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import {
  COMPLAINT_CATEGORIES,
  type AppRoute,
  type Complaint,
  type PublicMetrics,
} from '../types';
import { fetchPublicComplaints, fetchPublicMetrics } from '../services/api';
import {
  ComplaintImage,
  formatShortDate,
  getStatusTextClass,
} from '../components/ComplaintVisual';

interface HomeProps {
  onNavigate: (route: AppRoute) => void;
  onTrackCode: (code: string) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_civic_street_1797668777935.jpg';

export function Home({ onNavigate, onTrackCode }: HomeProps) {
  const [metrics, setMetrics] = useState<PublicMetrics | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lookupCode, setLookupCode] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      fetchPublicMetrics(),
      fetchPublicComplaints({ category: selectedCategory }),
    ])
      .then(([m, c]) => {
        if (!active) return;
        setMetrics(m);
        setComplaints(c.complaints);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load civic overview.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCategory]);

  const handleTrackSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = lookupCode.trim();
    if (!clean) return;
    onTrackCode(clean);
  };

  return (
    <div className="bg-slate-50">
      {/* Hero Split */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="space-y-4">
                <p className="text-sm font-medium text-blue-700">
                  Public Issue Reporting &amp; Resolution Platform
                </p>
                <h1
                  className="font-display font-bold tracking-tight text-slate-900 leading-[1.08]"
                  style={{
                    fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                    textWrap: 'balance',
                  }}
                >
                  Report local problems. Track every repair.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                  Submit potholes, broken streetlights, drainage blockages, and waste issues with
                  photographs and location. Municipal departments review, dispatch crews, and log
                  every status update in the open.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('report')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Report an Issue
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('track')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Track a Complaint
                </button>
              </div>

              {/* Direct ID lookup bar */}
              <form
                onSubmit={handleTrackSubmit}
                className="pt-4 border-t border-slate-200 max-w-md"
              >
                <label
                  htmlFor="hero-track-input"
                  className="block text-xs font-medium text-slate-600 mb-2"
                >
                  Already submitted a report? Look up by complaint ID
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="hero-track-input"
                      type="text"
                      value={lookupCode}
                      onChange={(e) => setLookupCode(e.target.value)}
                      placeholder="FMC-2026-0001"
                      className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2.5 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Lookup
                  </button>
                </div>
              </form>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/10] lg:aspect-auto lg:min-h-[380px]">
                {heroImgFailed ? (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-white p-8 text-center">
                    <p className="font-display text-2xl font-bold tracking-tight mb-2">
                      FixMyCity Civic Network
                    </p>
                    <p className="text-sm text-slate-300 max-w-sm">
                      Connecting residents and city departments for faster neighborhood maintenance.
                    </p>
                  </div>
                ) : (
                  <img
                    src={HERO_IMAGE}
                    alt="Clean resurfaced city boulevard with pedestrian crosswalks and streetlights at morning light"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width 4-column live KPI strip */}
      <section className="bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 divide-x-0 lg:divide-x lg:divide-slate-700/80">
            <div className="lg:pr-8">
              <p className="text-xs font-medium text-slate-300">Total Reports Logged</p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums tracking-tight">
                {metrics ? metrics.total : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-400">Across {metrics?.departmentCount ?? 6} departments</p>
            </div>
            <div className="lg:px-8">
              <p className="text-xs font-medium text-slate-300">Resolved Issues</p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums tracking-tight text-emerald-400">
                {metrics ? metrics.resolved : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-400">Verified closed reports</p>
            </div>
            <div className="lg:px-8">
              <p className="text-xs font-medium text-slate-300">Actively In Progress</p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums tracking-tight text-amber-400">
                {metrics ? metrics.inProgress : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-400">Under review, assigned, or active</p>
            </div>
            <div className="lg:pl-8">
              <p className="text-xs font-medium text-slate-300">Resolution Rate</p>
              <p className="mt-1 font-display text-3xl font-bold tabular-nums tracking-tight">
                {metrics ? `${metrics.resolutionRate}%` : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-400">Share of valid reports resolved</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3-step editorial workflow */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-b border-slate-200">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            How FixMyCity moves reports to resolution
          </h2>
          <p className="mt-2 text-base text-slate-600">
            Every complaint follows an auditable status lifecycle saved to a chronological history
            timeline.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 border-t border-slate-200 pt-8">
          <div className="space-y-2.5">
            <p className="text-xs font-mono tabular-nums text-blue-700 font-medium">01.</p>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Document with photo and location
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Citizens choose a category, attach street evidence, capture GPS coordinates, and
              receive a unique complaint ID like <span className="font-mono text-slate-800">FMC-2026-0001</span>.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-mono tabular-nums text-blue-700 font-medium">02.</p>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Triage and department dispatch
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Municipal admins verify the report, set priority, assign the responsible department,
              or record an explicit rejection reason if outside city jurisdiction.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-mono tabular-nums text-blue-700 font-medium">03.</p>
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Track progress to closure
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Each status transition—from Under Review to Assigned, In Progress, and Resolved—is
              timestamped with staff remarks so residents always know what happens next.
            </p>
          </div>
        </div>
      </section>

      {/* Public Neighborhood Ledger */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Recent public reports
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Select any record to inspect its department assignment and full status timeline.
            </p>
          </div>

          {/* Interactive category filter controls */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {['All', ...COMPLAINT_CATEGORIES].map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 mb-6">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse"
              >
                <div className="h-44 bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 bg-slate-200 rounded w-1/2" />
                  <div className="h-5 bg-slate-200 rounded w-5/6" />
                  <div className="h-3 bg-slate-200 rounded w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : complaints.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-base font-medium text-slate-900">
              No public reports found in {selectedCategory}
            </p>
            <p className="text-sm text-slate-600 mt-1">
              Choose another category or submit a new civic issue report.
            </p>
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className="mt-4 px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
            >
              Show All Categories
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {complaints.slice(0, 6).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onTrackCode(item.complaintCode)}
                className="text-left group bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-400 transition-colors flex flex-col cursor-pointer"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100 border-b border-slate-200">
                  <ComplaintImage
                    src={item.image}
                    alt={`${item.category} report at ${item.location}`}
                    category={item.category}
                    className="w-full h-full group-hover:scale-[1.02] transition-transform duration-200"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span className="font-mono tabular-nums text-slate-700">
                      {item.complaintCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDate(item.createdAt)}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 leading-snug group-hover:text-blue-700 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 line-clamp-2">{item.location}</p>
                  <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className={getStatusTextClass(item.status)}>{item.status}</span>
                    <span className="text-slate-500 truncate max-w-[160px]">
                      {item.departmentName || 'Pending triage'}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
