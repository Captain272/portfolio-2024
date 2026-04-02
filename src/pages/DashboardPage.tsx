import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, RefreshCw, Shield, AlertTriangle, Search } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8080";

const ASSETS: Record<string, string> = {
  "0x357b0b74bc833e95a115ad22604854d6b0fca151cecd94111770e5d6ffc9dc2b": "USDT",
  "0x000000000000000000000000000000000000000000000000000000000000000a": "APT",
  "0xbae207659db88bea0cbead6da0ed00aac12edcdda169e591cd41c94180b46f3b": "USDC",
  "0xb30a694a344edee467d9f82330bbe7c3b89f440a1ecd2da1f3bca266560fce69": "sUSDe",
};

type RiskTier = "liquidatable" | "critical" | "warning" | "watch" | "safe";

interface PriceInfo {
  asset: string;
  symbol: string;
  price: string;
  usd: string;
}

interface UserInfo {
  address: string;
  bitmap: string;
  collaterals: string[];
  borrows: string[];
  total_collateral: string;
  total_debt: string;
  health_factor: string;
  health_factor_f: number;
  tier: RiskTier;
}

interface StatsInfo {
  total_users: number;
  with_debt: number;
  liquidatable: number;
  critical: number;
  warning: number;
  watch: number;
  safe: number;
  last_refresh: string;
  last_price_poll: string;
}

const TIER_CONFIG: Record<RiskTier, { label: string; color: string; bg: string }> = {
  liquidatable: { label: "LIQUIDATABLE", color: "text-red-400", bg: "bg-red-500/20" },
  critical: { label: "CRITICAL", color: "text-orange-400", bg: "bg-orange-500/20" },
  warning: { label: "WARNING", color: "text-yellow-400", bg: "bg-yellow-500/20" },
  watch: { label: "WATCH", color: "text-cyan-400", bg: "bg-cyan-500/20" },
  safe: { label: "SAFE", color: "text-green-400", bg: "bg-green-500/20" },
};

function shortAddr(addr: string) {
  if (addr.length <= 14) return addr;
  return addr.slice(0, 6) + "..." + addr.slice(-4);
}

function hfToPercent(hfF: number): number {
  return Math.min(Math.max(hfF / 3, 0), 1) * 100;
}

function hfBarColor(tier: RiskTier): string {
  switch (tier) {
    case "liquidatable": return "bg-red-500";
    case "critical": return "bg-orange-500";
    case "warning": return "bg-yellow-500";
    case "watch": return "bg-cyan-500";
    case "safe": return "bg-green-500";
  }
}

function formatHF(hfF: number): string {
  if (hfF <= 0) return "—";
  return hfF.toFixed(4);
}

function formatUSD(raw: string): string {
  if (!raw || raw === "0") return "$0";
  try {
    const n = BigInt(raw);
    // Base currency on Aptos AAVE uses WAD precision (1e18 = $1.00)
    const WAD = 1000000000000000000n;
    const whole = n / WAD;
    const frac = (n % WAD) * 100n / WAD; // 2 decimal places
    if (whole === 0n && frac === 0n && n > 0n) {
      // Sub-cent amount: show more precision
      const microUsd = Number(n) / 1e18;
      if (microUsd < 0.01) return `$${microUsd.toFixed(6)}`;
      return `$${microUsd.toFixed(4)}`;
    }
    return `$${whole.toLocaleString()}.${frac.toString().padStart(2, "0")}`;
  } catch {
    return "$0";
  }
}

export default function DashboardPage() {
  const [prices, setPrices] = useState<PriceInfo[]>([]);
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [stats, setStats] = useState<StatsInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [search, setSearch] = useState("");
  const [filterTier, setFilterTier] = useState<RiskTier | "all">("all");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [serverOnline, setServerOnline] = useState(false);
  const refreshTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [priceRes, userRes, statsRes] = await Promise.all([
        fetch(`${API_BASE}/api/prices`),
        fetch(`${API_BASE}/api/users?limit=200&all=true`),
        fetch(`${API_BASE}/api/stats`),
      ]);

      if (!priceRes.ok || !userRes.ok || !statsRes.ok) {
        throw new Error("Server returned an error");
      }

      const [priceData, userData, statsData] = await Promise.all([
        priceRes.json() as Promise<PriceInfo[]>,
        userRes.json() as Promise<UserInfo[]>,
        statsRes.json() as Promise<StatsInfo>,
      ]);

      setPrices(priceData || []);
      setUsers(userData || []);
      setStats(statsData);
      setServerOnline(true);
      setInitialized(true);
      setLastRefresh(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect to server");
      setServerOnline(false);
    } finally {
      setLoading(false);
    }
  }, []);

  // Quick price refresh (lightweight)
  const refreshPrices = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/prices`);
      if (res.ok) {
        const data = await res.json() as PriceInfo[];
        setPrices(data || []);
      }
    } catch {
      // ignore
    }
  }, []);

  // Health check
  useEffect(() => {
    fetch(`${API_BASE}/api/health`)
      .then((r) => { setServerOnline(r.ok); })
      .catch(() => setServerOnline(false));
  }, []);

  // Initial load
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Auto-refresh: prices every 10s, full data every 30s
  useEffect(() => {
    if (!autoRefresh || !initialized) return;

    const priceTimer = setInterval(refreshPrices, 10000);
    refreshTimer.current = setInterval(fetchData, 30000);

    return () => {
      clearInterval(priceTimer);
      if (refreshTimer.current) clearInterval(refreshTimer.current);
    };
  }, [autoRefresh, initialized, refreshPrices, fetchData]);

  // Filtered + sorted users
  const displayUsers = users
    .filter((u) => filterTier === "all" || u.tier === filterTier)
    .filter((u) => !search || u.address.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="min-h-screen pt-24 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <div className="flex items-center gap-3 mb-2">
          <Activity className="w-8 h-8 text-cyan-400" />
          <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-violet-400 bg-clip-text text-transparent">
            AAVE Liquidation Monitor
          </h1>
          <span className="relative flex h-3 w-3 ml-2">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${serverOnline ? "bg-cyan-400" : "bg-red-400"}`}></span>
            <span className={`relative inline-flex rounded-full h-3 w-3 ${serverOnline ? "bg-cyan-500" : "bg-red-500"}`}></span>
          </span>
          <span className={`text-xs font-mono ${serverOnline ? "text-cyan-400" : "text-red-400"}`}>
            {serverOnline ? "LIVE" : "OFFLINE"}
          </span>
        </div>
        <p className="text-gray-400 text-sm">
          Live monitoring of AAVE v3 user positions on Aptos Mainnet — powered by Go backend
        </p>
      </motion.div>

      {/* Controls */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mb-6 p-4 rounded-xl border border-cyan-400/10 bg-[#0a0a20]/60 backdrop-blur-md"
      >
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400 shrink-0 font-mono">Server: {API_BASE}</span>
          <div className="flex-1" />
          <button
            onClick={fetchData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg bg-cyan-500/20 text-cyan-400 hover:bg-cyan-500/30 border border-cyan-400/20 disabled:opacity-50 transition-all shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Loading..." : "Refresh"}
          </button>
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-3 py-1.5 text-sm rounded-lg border transition-all shrink-0 ${autoRefresh ? "bg-green-500/20 text-green-400 border-green-400/20" : "bg-gray-500/20 text-gray-400 border-gray-400/20"}`}
          >
            {autoRefresh ? "Auto: ON" : "Auto: OFF"}
          </button>
        </div>
        {error && <p className="text-xs text-red-400 mt-2 font-mono">{error}</p>}
        {lastRefresh && !loading && (
          <p className="text-xs text-gray-500 mt-2">Last refresh: {lastRefresh.toLocaleTimeString()}{stats?.last_refresh ? ` — Server data: ${new Date(stats.last_refresh).toLocaleTimeString()}` : ""}</p>
        )}
      </motion.div>

      {/* Price Cards */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6"
      >
        {prices.length > 0
          ? prices.map((p) => (
              <div
                key={p.asset}
                className="p-4 rounded-xl border border-cyan-400/10 bg-[#0a0a20]/60 backdrop-blur-md hover:border-cyan-400/30 transition-all"
              >
                <div className="text-xs text-gray-500 font-mono mb-1">{p.symbol}</div>
                <div className="text-2xl font-bold text-white">{p.usd}</div>
              </div>
            ))
          : Object.values(ASSETS).map((sym) => (
              <div
                key={sym}
                className="p-4 rounded-xl border border-cyan-400/10 bg-[#0a0a20]/60 backdrop-blur-md"
              >
                <div className="text-xs text-gray-500 font-mono mb-1">{sym}</div>
                <div className="text-2xl font-bold text-gray-600">—</div>
              </div>
            ))}
      </motion.div>

      {/* Risk Overview */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-6"
      >
        <StatCard label="Total Users" value={stats?.total_users ?? 0} icon={<Shield className="w-4 h-4" />} color="text-gray-300" />
        <StatCard label="With Debt" value={stats?.with_debt ?? 0} icon={<Activity className="w-4 h-4" />} color="text-blue-400" />
        <StatCard
          label="Liquidatable"
          value={stats?.liquidatable ?? 0}
          icon={<AlertTriangle className="w-4 h-4" />}
          color="text-red-400"
          pulse={(stats?.liquidatable ?? 0) > 0}
        />
        <StatCard label="Critical" value={stats?.critical ?? 0} icon={<AlertTriangle className="w-4 h-4" />} color="text-orange-400" />
        <StatCard label="Warning" value={stats?.warning ?? 0} icon={<AlertTriangle className="w-4 h-4" />} color="text-yellow-400" />
        <StatCard label="Watch" value={stats?.watch ?? 0} icon={<Activity className="w-4 h-4" />} color="text-cyan-400" />
      </motion.div>

      {/* Health Factor Distribution */}
      {initialized && users.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="mb-6 p-4 rounded-xl border border-cyan-400/10 bg-[#0a0a20]/60 backdrop-blur-md"
        >
          <h3 className="text-sm font-mono text-gray-400 mb-3">Health Factor Distribution</h3>
          <div className="flex items-end gap-1 h-20">
            {buildHistogram(users)}
          </div>
          <div className="flex justify-between text-xs text-gray-600 mt-1 font-mono">
            <span>&lt;1.0</span>
            <span>1.5</span>
            <span>2.0</span>
            <span>3.0+</span>
          </div>
        </motion.div>
      )}

      {/* Filter Bar */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="flex flex-wrap items-center gap-3 mb-4"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by address..."
            className="w-full bg-[#050510]/80 border border-cyan-400/20 rounded-lg pl-9 pr-3 py-2 text-sm text-gray-300 placeholder-gray-600 focus:border-cyan-400/50 focus:outline-none font-mono"
          />
        </div>
        {(["all", "liquidatable", "critical", "warning", "watch"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setFilterTier(t)}
            className={`px-3 py-1.5 text-xs rounded-lg border transition-all font-mono ${
              filterTier === t
                ? "bg-cyan-500/20 text-cyan-400 border-cyan-400/40"
                : "bg-transparent text-gray-500 border-gray-700 hover:border-gray-500"
            }`}
          >
            {t === "all" ? "ALL" : TIER_CONFIG[t].label}
          </button>
        ))}
      </motion.div>

      {/* Users Table */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35 }}
        className="rounded-xl border border-cyan-400/10 bg-[#0a0a20]/60 backdrop-blur-md overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-cyan-400/10">
                <th className="text-left text-xs font-mono text-gray-500 px-4 py-3">#</th>
                <th className="text-left text-xs font-mono text-gray-500 px-4 py-3">Address</th>
                <th className="text-left text-xs font-mono text-gray-500 px-4 py-3">Health Factor</th>
                <th className="text-left text-xs font-mono text-gray-500 px-4 py-3 hidden md:table-cell">Collateral</th>
                <th className="text-left text-xs font-mono text-gray-500 px-4 py-3 hidden md:table-cell">Debt</th>
                <th className="text-left text-xs font-mono text-gray-500 px-4 py-3">Assets</th>
                <th className="text-left text-xs font-mono text-gray-500 px-4 py-3">Tier</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence mode="popLayout">
                {displayUsers.slice(0, 50).map((u, i) => {
                  const tc = TIER_CONFIG[u.tier];
                  return (
                    <motion.tr
                      key={u.address}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className={`border-b border-white/5 hover:bg-white/[0.02] transition-colors ${
                        u.tier === "liquidatable" ? "bg-red-500/5" : u.tier === "critical" ? "bg-orange-500/5" : ""
                      }`}
                    >
                      <td className="px-4 py-3 text-xs text-gray-600 font-mono">{i + 1}</td>
                      <td className="px-4 py-3">
                        <span className="text-sm font-mono text-gray-300">{shortAddr(u.address)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-mono font-bold ${tc.color}`}>
                            {formatHF(u.health_factor_f)}
                          </span>
                          <div className="w-16 h-1.5 bg-gray-800 rounded-full overflow-hidden hidden sm:block">
                            <div
                              className={`h-full rounded-full ${hfBarColor(u.tier)} transition-all duration-500`}
                              style={{ width: `${hfToPercent(u.health_factor_f)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-400 font-mono hidden md:table-cell">
                        {formatUSD(u.total_collateral)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-400 font-mono hidden md:table-cell">
                        {formatUSD(u.total_debt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {u.collaterals.map((c) => (
                            <span key={c} className="text-[10px] px-1.5 py-0.5 rounded bg-green-500/10 text-green-400 font-mono">
                              {ASSETS[c] || c.slice(0, 6)}
                            </span>
                          ))}
                          {u.borrows.map((b) => (
                            <span key={b} className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/10 text-red-400 font-mono">
                              {ASSETS[b] || b.slice(0, 6)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-[10px] font-mono font-bold px-2 py-1 rounded ${tc.bg} ${tc.color}`}>
                          {tc.label}
                        </span>
                      </td>
                    </motion.tr>
                  );
                })}
              </AnimatePresence>
              {displayUsers.length === 0 && initialized && (
                <tr>
                  <td colSpan={7} className="text-center text-gray-600 py-8 text-sm">
                    {loading ? "Loading users..." : "No users match the current filters"}
                  </td>
                </tr>
              )}
              {!initialized && !loading && (
                <tr>
                  <td colSpan={7} className="text-center text-gray-500 py-8 text-sm">
                    {serverOnline
                      ? "Waiting for server data..."
                      : <>Start the Go server: <code className="text-cyan-400">./aptos-aave-indexer --serve</code></>}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {displayUsers.length > 50 && (
          <div className="text-center text-xs text-gray-600 py-3 border-t border-white/5">
            Showing top 50 of {displayUsers.length} users
          </div>
        )}
      </motion.div>
    </div>
  );
}

function StatCard({ label, value, icon, color, pulse }: { label: string; value: number; icon: React.ReactNode; color: string; pulse?: boolean }) {
  return (
    <div className={`p-3 rounded-xl border border-cyan-400/10 bg-[#0a0a20]/60 backdrop-blur-md ${pulse ? "ring-1 ring-red-500/30" : ""}`}>
      <div className="flex items-center gap-1.5 mb-1">
        <span className={color}>{icon}</span>
        <span className="text-xs text-gray-500">{label}</span>
      </div>
      <div className={`text-xl font-bold font-mono ${color}`}>
        {value}
        {pulse && (
          <span className="relative flex h-2 w-2 ml-2 inline-flex">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500" />
          </span>
        )}
      </div>
    </div>
  );
}

function buildHistogram(users: UserInfo[]): React.ReactNode[] {
  const buckets = new Array(20).fill(0);
  const ranges = [0.5, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2.0, 2.2, 2.5, 3.0, 4.0, 5.0, 7.0, 10.0, Infinity];

  for (const u of users) {
    if (u.borrows.length === 0 || u.health_factor_f <= 0) continue;
    const hf = u.health_factor_f;
    for (let i = 0; i < ranges.length; i++) {
      if (hf <= ranges[i]) { buckets[i]++; break; }
    }
  }

  const max = Math.max(...buckets, 1);
  return buckets.map((count, i) => {
    const pct = (count / max) * 100;
    let color = "bg-green-500/60";
    if (i <= 1) color = "bg-red-500/60";
    else if (i <= 3) color = "bg-orange-500/60";
    else if (i <= 5) color = "bg-yellow-500/60";
    else if (i <= 8) color = "bg-cyan-500/60";

    return (
      <div key={i} className="flex-1 flex flex-col items-center justify-end h-full group relative">
        <div
          className={`w-full rounded-t ${color} transition-all duration-300 min-h-[2px]`}
          style={{ height: `${pct}%` }}
        />
        {count > 0 && (
          <div className="absolute -top-6 left-1/2 -translate-x-1/2 bg-[#0a0a20] text-[9px] text-gray-400 px-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
            {count}
          </div>
        )}
      </div>
    );
  });
}
