import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Building2,
  ClipboardList,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  type AdminAnalytics,
  type AppRoute,
  type Complaint,
  type ComplaintHistoryItem,
  type ComplaintPriority,
  type ComplaintStatus,
  type Department,
} from '../types';
import {
  createDepartment,
  fetchAdminAnalytics,
  fetchAllComplaints,
  fetchComplaintByCode,
  fetchDepartments,
  manageComplaint,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  ComplaintImage,
  formatDateTime,
  formatShortDate,
  getPriorityTextClass,
  getStatusTextClass,
} from '../components/ComplaintVisual';
import { HistoryTimeline } from '../components/StatusTimeline';

interface AdminDashboardProps {
  onNavigate: (route: AppRoute) => void;
}

type AdminSection = 'analytics' | 'complaints' | 'departments';

const STATUS_COLORS: Record<string, string> = {
  Submitted: '#64748b',
  'Under Review': '#475569',
  Assigned: '#1d4ed8',
  'In Progress': '#d97706',
  Resolved: '#15803d',
  Rejected: '#dc2626',
};

export function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  const { isAuthenticated, isAdmin, token } = useAuth();
  const [section, setSection] = useState<AdminSection>('analytics');

  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [search, setSearch] = useState('');

  // Manage Drawer state
  const [selected, setSelected] = useState<Complaint | null>(null);
  const [selectedHistory, setSelectedHistory] = useState<ComplaintHistoryItem[]>([]);
  const [draftStatus, setDraftStatus] = useState<ComplaintStatus>('Submitted');
  const [draftPriority, setDraftPriority] = useState<ComplaintPriority>('Medium');
  const [draftDepartment, setDraftDepartment] = useState<string>('');
  const [draftRemarks, setDraftRemarks] = useState('');
  const [draftRejectionReason, setDraftRejectionReason] = useState('');
  const [savingManage, setSavingManage] = useState(false);
  const [manageFeedback, setManageFeedback] = useState<string | null>(null);
  const [manageError, setManageError] = useState<string | null>(null);

  // New department state
  const [showNewDept, setShowNewDept] = useState(false);
  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptEmail, setDeptEmail] = useState('');
  const [deptSla, setDeptSla] = useState('48');
  const [creatingDept, setCreatingDept] = useState(false);
  const [deptError, setDeptError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!token || !isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [a, c, d] = await Promise.all([
        fetchAdminAnalytics(token),
        fetchAllComplaints(token, {
          category: categoryFilter,
          priority: priorityFilter,
          status: statusFilter,
          departmentId: deptFilter,
          search,
        }),
        fetchDepartments(),
      ]);
      setAnalytics(a);
      setComplaints(c.complaints);
      setDepartments(d.departments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin workspace.');
    } finally {
      setLoading(false);
    }
  }, [token, isAdmin, categoryFilter, priorityFilter, statusFilter, deptFilter, search]);

  useEffect(() => {
    if (isAuthenticated && isAdmin && token) {
      void loadAll();
    }
  }, [isAuthenticated, isAdmin, token, loadAll]);

  const openManageDrawer = async (complaint: Complaint) => {
    setSelected(complaint);
    setDraftStatus(complaint.status);
    setDraftPriority(complaint.priority);
    setDraftDepartment(complaint.assignedDepartment || '');
    setDraftRemarks('');
    setDraftRejectionReason(complaint.rejectionReason || '');
    setManageError(null);
    setManageFeedback(null);
    setSelectedHistory([]);
    try {
      const detail = await fetchComplaintByCode(complaint.complaintCode, token);
      setSelected(detail.complaint);
      setSelectedHistory(detail.history);
    } catch {
      // keep existing card data
    }
  };

  const handleSaveManage = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !selected) return;
    setManageError(null);
    setManageFeedback(null);
    setSavingManage(true);
    try {
      const res = await manageComplaint(token, selected.id, {
        status: draftStatus,
        priority: draftPriority,
        departmentId: draftDepartment || null,
        remarks: draftRemarks.trim(),
        rejectionReason: draftStatus === 'Rejected' ? draftRejectionReason.trim() : undefined,
      });
      setSelected(res.complaint);
      setSelectedHistory(res.history);
      setDraftRemarks('');
      setManageFeedback('Workflow updated and logged to complaint history.');
      await loadAll();
    } catch (err) {
      setManageError(err instanceof Error ? err.message : 'Could not update complaint.');
    } finally {
      setSavingManage(false);
    }
  };

  const handleCreateDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setDeptError(null);
    setCreatingDept(true);
    try {
      await createDepartment(token, {
        name: deptName.trim(),
        description: deptDesc.trim(),
        contactEmail: deptEmail.trim(),
        slaHours: Number(deptSla),
      });
      setDeptName('');
      setDeptDesc('');
      setDeptEmail('');
      setDeptSla('48');
      setShowNewDept(false);
      await loadAll();
    } catch (err) {
      setDeptError(err instanceof Error ? err.message : 'Unable to add department.');
    } finally {
      setCreatingDept(false);
    }
  };

  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Municipal Admin Portal
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isAuthenticated
              ? 'Your current session is signed in as a citizen. Administrator credentials are required to assign departments and change complaint statuses.'
              : 'Sign in with municipal administrator credentials to manage reports, assign city departments, and view resolution analytics.'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="px-5 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-blue-700 cursor-pointer"
          >
            {isAuthenticated ? 'Switch to Admin Account' : 'Open Admin Sign In'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Sidebar */}
        <aside className="w-full lg:w-60 shrink-0 lg:sticky lg:top-24 bg-white border border-slate-200 rounded-xl p-3">
          <div className="px-3 py-2 border-b border-slate-100 mb-2">
            <p className="font-display text-sm font-bold text-slate-900">Municipal Desk</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Operations &amp; Dispatch
            </p>
          </div>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => setSection('analytics')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                section === 'analytics'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              Overview &amp; Charts
            </button>
            <button
              type="button"
              onClick={() => setSection('complaints')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                section === 'complaints'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ClipboardList className="w-4 h-4 shrink-0" />
              All Complaints
            </button>
            <button
              type="button"
              onClick={() => setSection('departments')}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                section === 'departments'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Building2 className="w-4 h-4 shrink-0" />
              Departments
            </button>
          </nav>
        </aside>

        {/* Main Content */}
        <div className="flex-1 min-w-0 w-full space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {section === 'analytics'
                  ? 'City resolution analytics'
                  : section === 'complaints'
                    ? 'Complaint queue'
                    : 'Municipal departments'}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                {section === 'analytics'
                  ? 'Live metrics across categories, priority levels, and department SLA performance.'
                  : section === 'complaints'
                    ? 'Filter reports, assign departments, and log every workflow status change.'
                    : 'Manage city service divisions and their response targets.'}
              </p>
            </div>
            {section === 'departments' && (
              <button
                type="button"
                onClick={() => setShowNewDept((prev) => !prev)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Department
              </button>
            )}
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          {/* KPI Strip */}
          {analytics && (
            <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
              <div className="p-5">
                <p className="text-xs font-medium text-slate-500">Total Reports</p>
                <p className="mt-1 font-display text-3xl font-bold tabular-nums text-slate-900">
                  {analytics.summary.total}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {analytics.summary.rejected} rejected
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-slate-500">Active Queue</p>
                <p className="mt-1 font-display text-3xl font-bold tabular-nums text-amber-700">
                  {analytics.summary.active}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {analytics.summary.criticalOpen} high/critical open
                </p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-slate-500">Resolved</p>
                <p className="mt-1 font-display text-3xl font-bold tabular-nums text-emerald-700">
                  {analytics.summary.resolved}
                </p>
                <p className="text-xs text-slate-500 mt-1">Completed &amp; verified</p>
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-slate-500">Resolution Rate</p>
                <p className="mt-1 font-display text-3xl font-bold tabular-nums text-blue-700">
                  {analytics.summary.resolutionRate}%
                </p>
                <p className="text-xs text-slate-500 mt-1">Excluding rejected reports</p>
              </div>
            </div>
          )}

          {/* Section 1: Analytics & Charts */}
          {section === 'analytics' && analytics && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Bar Chart: Complaints by Category */}
                <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
                    Complaints by category
                  </h2>
                  <p className="text-xs text-slate-500 mb-4">
                    Open versus resolved counts across municipal issue types
                  </p>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.byCategory}
                        margin={{ top: 8, right: 12, left: -16, bottom: 20 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis
                          dataKey="category"
                          tick={{ fontSize: 11, fill: '#475569' }}
                          interval={0}
                          angle={-18}
                          textAnchor="end"
                          height={50}
                        />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="open" name="Open" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                        <Bar
                          dataKey="resolved"
                          name="Resolved"
                          fill="#15803d"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Pie Chart: Status Distribution */}
                <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
                    Status breakdown
                  </h2>
                  <p className="text-xs text-slate-500 mb-4">
                    Distribution of all logged complaints by workflow stage
                  </p>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.byStatus.filter((s) => s.count > 0)}
                          dataKey="count"
                          nameKey="status"
                          cx="50%"
                          cy="45%"
                          innerRadius={52}
                          outerRadius={84}
                          paddingAngle={2}
                        >
                          {analytics.byStatus
                            .filter((s) => s.count > 0)
                            .map((entry) => (
                              <Cell
                                key={entry.status}
                                fill={STATUS_COLORS[entry.status] || '#64748b'}
                              />
                            ))}
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Department SLA Performance Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Department workload &amp; resolution rate
                  </h2>
                </div>
                <table className="w-full text-left text-sm min-w-[600px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                    <tr>
                      <th className="px-6 py-3">Department</th>
                      <th className="px-6 py-3 text-right">SLA Target</th>
                      <th className="px-6 py-3 text-right">Assigned</th>
                      <th className="px-6 py-3 text-right">Active</th>
                      <th className="px-6 py-3 text-right">Resolved</th>
                      <th className="px-6 py-3 text-right">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {analytics.byDepartment.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className="px-6 py-3.5 font-medium text-slate-900">{d.name}</td>
                        <td className="px-6 py-3.5 text-right font-mono tabular-nums text-xs text-slate-600">
                          {d.slaHours}h
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono tabular-nums text-slate-700">
                          {d.assigned}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono tabular-nums text-amber-700">
                          {d.active}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono tabular-nums text-emerald-700">
                          {d.resolved}
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {d.rate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Section 2: Complaints Management Table */}
          {section === 'complaints' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
                <div className="relative xl:col-span-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search ID or street..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:border-blue-700 focus:outline-none"
                >
                  <option value="All">All categories</option>
                  {COMPLAINT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:border-blue-700 focus:outline-none"
                >
                  <option value="All">All priorities</option>
                  {COMPLAINT_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:border-blue-700 focus:outline-none"
                >
                  <option value="All">All statuses</option>
                  {COMPLAINT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by department"
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:border-blue-700 focus:outline-none"
                >
                  <option value="All">All departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              {loading ? (
                <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-500">
                  Loading complaint queue...
                </div>
              ) : complaints.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                  <p className="text-base font-medium text-slate-900">No matching complaints</p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('All');
                      setPriorityFilter('All');
                      setStatusFilter('All');
                      setDeptFilter('All');
                      setSearch('');
                    }}
                    className="mt-4 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-sm min-w-[820px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                      <tr>
                        <th className="px-5 py-3.5">ID</th>
                        <th className="px-5 py-3.5">Issue &amp; Reporter</th>
                        <th className="px-5 py-3.5">Category</th>
                        <th className="px-5 py-3.5">Priority</th>
                        <th className="px-5 py-3.5">Department</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Filed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {complaints.map((c) => (
                        <tr
                          key={c.id}
                          onClick={() => void openManageDrawer(c)}
                          className="hover:bg-slate-50 cursor-pointer transition-colors"
                        >
                          <td className="px-5 py-3.5 font-mono text-xs font-medium text-slate-800 whitespace-nowrap">
                            {c.complaintCode}
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-slate-900">{c.title}</p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {c.reporterName} · {c.location}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">
                            {c.category}
                          </td>
                          <td className="px-5 py-3.5 text-xs whitespace-nowrap">
                            <span className={getPriorityTextClass(c.priority)}>{c.priority}</span>
                          </td>
                          <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">
                            {c.departmentName || 'Unassigned'}
                          </td>
                          <td className="px-5 py-3.5 text-xs whitespace-nowrap">
                            <span className={getStatusTextClass(c.status)}>{c.status}</span>
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                            {formatShortDate(c.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Section 3: Departments */}
          {section === 'departments' && (
            <div className="space-y-6">
              {showNewDept && (
                <form
                  onSubmit={handleCreateDepartment}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Create new department
                    </h2>
                    <button
                      type="button"
                      onClick={() => setShowNewDept(false)}
                      className="text-slate-500 hover:text-slate-900 cursor-pointer"
                      aria-label="Close new department form"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {deptError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                      {deptError}
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Department name
                      </label>
                      <input
                        type="text"
                        required
                        value={deptName}
                        onChange={(e) => setDeptName(e.target.value)}
                        placeholder="Traffic Signals Division"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Contact email
                      </label>
                      <input
                        type="email"
                        required
                        value={deptEmail}
                        onChange={(e) => setDeptEmail(e.target.value)}
                        placeholder="signals@fixmycity.gov"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Description
                      </label>
                      <input
                        type="text"
                        required
                        value={deptDesc}
                        onChange={(e) => setDeptDesc(e.target.value)}
                        placeholder="Manages crosswalk timers and intersection controllers."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-blue-700 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Target SLA (hours)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={720}
                        required
                        value={deptSla}
                        onChange={(e) => setDeptSla(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:border-blue-700 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNewDept(false)}
                      className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={creatingDept}
                      className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
                    >
                      {creatingDept ? 'Saving...' : 'Create Department'}
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {departments.map((dept) => (
                  <div
                    key={dept.id}
                    className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-display text-lg font-semibold text-slate-900">
                          {dept.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">{dept.contactEmail}</p>
                      </div>
                      <span className="font-mono tabular-nums text-xs text-slate-600 shrink-0">
                        SLA {dept.slaHours}h
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">{dept.description}</p>
                    <div className="pt-3 border-t border-slate-100 flex items-center gap-4 text-xs text-slate-600 font-mono tabular-nums">
                      <span>Assigned: {dept.assignedCount ?? 0}</span>
                      <span className="text-amber-700">Active: {dept.activeCount ?? 0}</span>
                      <span className="text-emerald-700">Resolved: {dept.resolvedCount ?? 0}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Manage Complaint Slide-over Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          role="dialog"
          aria-modal="true"
          aria-label={`Manage ${selected.complaintCode}`}
        >
          <div className="w-full max-w-2xl bg-white h-full overflow-y-auto border-l border-slate-200 flex flex-col">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 z-10">
              <div>
                <p className="font-mono text-xs font-medium text-slate-500">
                  {selected.complaintCode}
                </p>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Review &amp; assign complaint
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close manage drawer"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              <div className="space-y-2">
                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2">
                  <span>{selected.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>Reported by {selected.reporterName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatDateTime(selected.createdAt)}
                  </span>
                </div>
                <h3 className="font-display text-xl font-bold text-slate-900">{selected.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{selected.description}</p>
                <p className="text-xs text-slate-500 pt-1">
                  Location: <span className="text-slate-800">{selected.location}</span>
                </p>
              </div>

              <div className="aspect-[16/10] w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <ComplaintImage
                  src={selected.image}
                  alt={`Field photo for ${selected.complaintCode}`}
                  category={selected.category}
                  className="w-full h-full"
                />
              </div>

              {/* Admin Action Form */}
              <form
                onSubmit={handleSaveManage}
                className="border border-slate-200 bg-slate-50 rounded-xl p-5 space-y-4"
              >
                <h4 className="font-display text-sm font-semibold text-slate-900">
                  Update workflow state
                </h4>

                {manageError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                    {manageError}
                  </div>
                )}
                {manageFeedback && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    {manageFeedback}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Status
                    </label>
                    <select
                      value={draftStatus}
                      onChange={(e) => setDraftStatus(e.target.value as ComplaintStatus)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
                    >
                      {COMPLAINT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Priority
                    </label>
                    <select
                      value={draftPriority}
                      onChange={(e) => setDraftPriority(e.target.value as ComplaintPriority)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
                    >
                      {COMPLAINT_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Assigned department
                    </label>
                    <select
                      value={draftDepartment}
                      onChange={(e) => setDraftDepartment(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
                    >
                      <option value="">Unassigned</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {draftStatus === 'Rejected' && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-red-800 mb-1">
                        Rejection reason (required)
                      </label>
                      <input
                        type="text"
                        required
                        value={draftRejectionReason}
                        onChange={(e) => setDraftRejectionReason(e.target.value)}
                        placeholder="Explain why this complaint cannot be accepted..."
                        className="w-full px-3 py-2 text-sm border border-red-300 rounded-lg bg-white text-slate-900 focus:border-red-600 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Timeline remarks
                    </label>
                    <textarea
                      rows={2}
                      value={draftRemarks}
                      onChange={(e) => setDraftRemarks(e.target.value)}
                      placeholder="Crew notes or verification details shown to the citizen..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-blue-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingManage}
                    className="px-5 py-2 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
                  >
                    {savingManage ? 'Saving...' : 'Save Update'}
                  </button>
                </div>
              </form>

              <div>
                <h4 className="font-display text-base font-semibold text-slate-900 mb-3">
                  Audit history
                </h4>
                <HistoryTimeline history={selectedHistory} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
