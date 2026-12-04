import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Users,
  Store,
  Package,
  ShoppingBag,
  IndianRupee,
  Percent,
  Search,
  CheckCircle2,
  XCircle,
  RefreshCw,
} from 'lucide-react';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';

export default function AdminPortal() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [commissionDrafts, setCommissionDrafts] = useState({});
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all'); // 'all' | 'customer' | 'seller' | 'admin'
  const [sellerStatusFilter, setSellerStatusFilter] = useState('all'); // 'all' | 'pending' | 'approved'

  const loadAdminData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [statsRes, usersRes] = await Promise.all([
        API.get('/admin/stats'),
        API.get('/admin/users'),
      ]);
      const userList = Array.isArray(usersRes.data) ? usersRes.data : [];
      setStats(statsRes.data);
      setUsers(userList);

      const drafts = {};
      for (const u of userList) {
        if (u.role === 'seller') {
          drafts[u._id] = String(u.commissionRate ?? 8);
        }
      }
      setCommissionDrafts(drafts);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to load admin data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdminData();
    }
  }, [user]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto mt-16 p-6 bg-rose-50 border border-rose-200 rounded-2xl text-center">
        <p className="text-rose-700 font-bold">Admin access only.</p>
      </div>
    );
  }

  const toggleApproval = async (id, currentStatus) => {
    setUpdatingId(id);
    setErrorMsg('');
    try {
      await API.patch(`/admin/sellers/${id}/approve`, { isApproved: !currentStatus });
      await loadAdminData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to update seller approval status');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveCommission = async (sellerId) => {
    const rawValue = commissionDrafts[sellerId];
    const rate = Number(rawValue);
    if (Number.isNaN(rate) || rate < 0 || rate > 100) {
      return setErrorMsg('Commission rate must be between 0% and 100%.');
    }

    setUpdatingId(sellerId);
    setErrorMsg('');
    try {
      await API.patch(`/admin/sellers/${sellerId}/commission`, { commissionRate: rate });
      await loadAdminData();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to update seller commission rate');
    } finally {
      setUpdatingId(null);
    }
  };

  const pendingSellersCount = users.filter((u) => u.role === 'seller' && !u.isApproved).length;

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;

    if (roleFilter === 'seller' && sellerStatusFilter !== 'all') {
      if (sellerStatusFilter === 'pending' && u.isApproved) return false;
      if (sellerStatusFilter === 'approved' && !u.isApproved) return false;
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;

    return (
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.storeName?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q)
    );
  });

  const statCards = stats
    ? [
        {
          label: 'Customers',
          value: (stats.totalUsers ?? 0).toLocaleString('en-IN'),
          icon: Users,
          accent: 'text-vibe-blue bg-blue-50',
        },
        {
          label: 'Sellers',
          value: (stats.totalSellers ?? 0).toLocaleString('en-IN'),
          icon: Store,
          accent: 'text-vibe-purple bg-purple-50',
        },
        {
          label: 'Products',
          value: (stats.totalProducts ?? 0).toLocaleString('en-IN'),
          icon: Package,
          accent: 'text-indigo-600 bg-indigo-50',
        },
        {
          label: 'Orders',
          value: (stats.totalOrders ?? 0).toLocaleString('en-IN'),
          icon: ShoppingBag,
          accent: 'text-emerald-600 bg-emerald-50',
        },
        {
          label: 'Revenue',
          value: `₹${Number(stats.totalRevenue ?? 0).toLocaleString('en-IN')}`,
          icon: IndianRupee,
          accent: 'text-vibe-coral bg-orange-50',
        },
        {
          label: 'Commission Earned',
          value: `₹${Number(stats.totalCommission ?? 0).toLocaleString('en-IN')}`,
          icon: Percent,
          accent: 'text-purple-700 bg-purple-100/70',
        },
      ]
    : [];

  return (
    <div className="max-w-6xl mx-auto p-6 md:p-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-vibe-blue via-vibe-purple to-vibe-coral text-white flex items-center justify-center shadow-sm">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-vibe-purple">
              Platform Governance
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900">
              Admin Control Center
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {pendingSellersCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setRoleFilter('seller');
                setSellerStatusFilter('pending');
              }}
              className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-amber-100 text-amber-800 hover:bg-amber-200 transition cursor-pointer"
            >
              {pendingSellersCount} Pending Seller{pendingSellersCount > 1 ? 's' : ''}
            </button>
          )}
          <button
            type="button"
            onClick={loadAdminData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:border-vibe-purple hover:text-vibe-purple disabled:opacity-50 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm font-semibold text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* KPI Stat Cards */}
      {statCards.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {statCards.map(({ label, value, icon: Icon, accent }) => (
            <div
              key={label}
              className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{label}</span>
                <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${accent}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <p className="text-xl font-extrabold text-slate-900">{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Users & Seller Approvals */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              Manage Users &amp; Seller Approvals ({filteredUsers.length}/{users.length})
            </h2>
            <p className="text-xs text-slate-500">
              Review registered accounts, configure vendor commission rates, and approve or suspend
              sellers.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, email, or store..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-vibe-purple"
            />
          </div>
        </div>

        {/* Role & Seller Approval Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {['all', 'customer', 'seller', 'admin'].map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => {
                  setRoleFilter(role);
                  if (role !== 'seller') setSellerStatusFilter('all');
                }}
                className={`px-3 py-1 rounded-full text-xs font-bold capitalize transition cursor-pointer ${
                  roleFilter === role
                    ? 'bg-vibe-purple text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {role === 'all' ? 'All Roles' : `${role}s`}
              </button>
            ))}
          </div>

          {roleFilter === 'seller' && (
            <div className="flex items-center gap-1.5">
              {[
                { id: 'all', label: 'All Sellers' },
                { id: 'pending', label: 'Pending Approval' },
                { id: 'approved', label: 'Approved' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSellerStatusFilter(st.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                    sellerStatusFilter === st.id
                      ? 'bg-purple-50 text-vibe-purple border-vibe-purple'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading && users.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">Loading users...</p>
        ) : filteredUsers.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            No users match the selected filters.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredUsers.map((u) => {
              const isBusy = updatingId === u._id;
              return (
                <div
                  key={u._id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-slate-900">{u.name}</p>
                      <span
                        className={`text-[11px] uppercase px-2 py-0.5 rounded-md font-extrabold ${
                          u.role === 'admin'
                            ? 'bg-rose-100 text-rose-700'
                            : u.role === 'seller'
                            ? 'bg-purple-100 text-vibe-purple'
                            : 'bg-blue-100 text-vibe-blue'
                        }`}
                      >
                        {u.role}
                      </span>
                      {u.role === 'seller' && (
                        <>
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              u.isApproved
                                ? 'bg-emerald-100 text-emerald-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {u.isApproved ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" /> Approved
                              </>
                            ) : (
                              <>
                                <XCircle className="w-3 h-3" /> Pending
                              </>
                            )}
                          </span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            Commission: {u.commissionRate ?? 8}%
                          </span>
                        </>
                      )}
                    </div>

                    <p className="text-xs text-slate-500">
                      {u.email}
                      {u.storeName && (
                        <span className="font-semibold text-slate-700">
                          {' '}
                          • Store: {u.storeName}
                        </span>
                      )}
                    </p>
                  </div>

                  {u.role === 'seller' && (
                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-2 py-1">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.5"
                          aria-label={`Commission percentage for ${u.name}`}
                          value={commissionDrafts[u._id] ?? String(u.commissionRate ?? 8)}
                          onChange={(e) =>
                            setCommissionDrafts((prev) => ({
                              ...prev,
                              [u._id]: e.target.value,
                            }))
                          }
                          className="w-14 bg-transparent text-xs font-extrabold text-slate-800 focus:outline-none text-right"
                        />
                        <span className="text-xs font-bold text-slate-500">%</span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleSaveCommission(u._id)}
                          className="ml-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-vibe-purple text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
                        >
                          Save %
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => toggleApproval(u._id, u.isApproved)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs text-white font-bold transition disabled:opacity-50 cursor-pointer ${
                          u.isApproved
                            ? 'bg-rose-600 hover:bg-rose-700'
                            : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        {isBusy
                          ? 'Updating...'
                          : u.isApproved
                          ? 'Suspend Seller'
                          : 'Approve Seller'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}