const APTOS_API = "https://api.mainnet.aptoslabs.com/v1";
const AAVE_POOL = "0x39ddcd9e1a39fa14f25e3f9ec8a86074d05cc0881cbf667df8a6ee70942016fb";
const AAVE_CONFIG = "0x531069f4741cdead39d70b76e5779863864654fae6db8a752a244ff2f9916c15";

export const ASSETS: Record<string, string> = {
  "0x357b0b74bc833e95a115ad22604854d6b0fca151cecd94111770e5d6ffc9dc2b": "USDT",
  "0x000000000000000000000000000000000000000000000000000000000000000a": "APT",
  "0xbae207659db88bea0cbead6da0ed00aac12edcdda169e591cd41c94180b46f3b": "USDC",
  "0xb30a694a344edee467d9f82330bbe7c3b89f440a1ecd2da1f3bca266560fce69": "sUSDe",
};

// Reserve order matches get_reserves_list on Aptos AAVE
export const RESERVE_ORDER = [
  "0x357b0b74bc833e95a115ad22604854d6b0fca151cecd94111770e5d6ffc9dc2b", // USDT=0
  "0x000000000000000000000000000000000000000000000000000000000000000a", // APT=1
  "0xbae207659db88bea0cbead6da0ed00aac12edcdda169e591cd41c94180b46f3b", // USDC=2
  "0xb30a694a344edee467d9f82330bbe7c3b89f440a1ecd2da1f3bca266560fce69", // sUSDe=3
];

function headers(apiKey?: string): HeadersInit {
  const h: HeadersInit = { "Content-Type": "application/json" };
  if (apiKey) h["Authorization"] = `Bearer ${apiKey}`;
  return h;
}

export async function getAssetPrice(asset: string, apiKey?: string): Promise<string> {
  const resp = await fetch(`${APTOS_API}/view`, {
    method: "POST",
    headers: headers(apiKey),
    body: JSON.stringify({
      function: `${AAVE_POOL}::oracle::get_asset_price`,
      type_arguments: [],
      arguments: [asset],
    }),
  });
  if (!resp.ok) throw new Error(`Price fetch failed: ${resp.status}`);
  const [price] = await resp.json();
  return price;
}

export async function getAllPrices(apiKey?: string): Promise<Record<string, string>> {
  const results: Record<string, string> = {};
  for (const addr of RESERVE_ORDER) {
    try {
      results[addr] = await getAssetPrice(addr, apiKey);
    } catch {
      results[addr] = "0";
    }
  }
  return results;
}

export interface UserAccountData {
  totalCollateral: string;
  totalDebt: string;
  availableBorrows: string;
  liquidationThreshold: string;
  ltv: string;
  healthFactor: string;
}

export async function getUserAccountData(user: string, apiKey?: string): Promise<UserAccountData> {
  const resp = await fetch(`${APTOS_API}/view`, {
    method: "POST",
    headers: headers(apiKey),
    body: JSON.stringify({
      function: `${AAVE_POOL}::user_logic::get_user_account_data`,
      type_arguments: [],
      arguments: [user],
    }),
  });
  if (!resp.ok) throw new Error(`User data fetch failed: ${resp.status}`);
  const [col, debt, avail, lt, ltv, hf] = await resp.json();
  return { totalCollateral: col, totalDebt: debt, availableBorrows: avail, liquidationThreshold: lt, ltv, healthFactor: hf };
}

export type RiskTier = "liquidatable" | "critical" | "warning" | "watch" | "safe";

export interface MonitoredUser {
  address: string;
  bitmap: string;
  collaterals: string[];
  borrows: string[];
  totalCollateral: string;
  totalDebt: string;
  healthFactor: string;
  tier: RiskTier;
}

// Parse bitmap: 2 bits per asset, bit 0 = borrowing, bit 1 = collateral
export function parseBitmap(bitmapStr: string): { collaterals: string[]; borrows: string[] } {
  const collaterals: string[] = [];
  const borrows: string[] = [];

  let bitmap: bigint;
  try {
    bitmap = BigInt(bitmapStr);
  } catch {
    return { collaterals, borrows };
  }

  for (let i = 0; i < RESERVE_ORDER.length; i++) {
    if ((bitmap >> BigInt(i * 2)) & 1n) borrows.push(RESERVE_ORDER[i]);
    if ((bitmap >> BigInt(i * 2 + 1)) & 1n) collaterals.push(RESERVE_ORDER[i]);
  }
  return { collaterals, borrows };
}

export function classifyTier(hfStr: string): RiskTier {
  if (!hfStr || hfStr === "0") return "safe";
  let hf: bigint;
  try { hf = BigInt(hfStr); } catch { return "safe"; }
  if (hf <= 0n) return "safe";

  const WAD = 1000000000000000000n; // 1e18
  if (hf < WAD) return "liquidatable";
  if (hf < WAD * 11n / 10n) return "critical";
  if (hf < WAD * 15n / 10n) return "warning";
  if (hf < WAD * 2n) return "watch";
  return "safe";
}

// Format health factor from WAD (1e18) to readable decimal
export function formatHF(hfStr: string): string {
  if (!hfStr || hfStr === "0") return "N/A";
  let hf: bigint;
  try { hf = BigInt(hfStr); } catch { return "N/A"; }
  if (hf <= 0n) return "N/A";

  const WAD = 1000000000000000000n;
  const whole = hf / WAD;
  const frac = (hf % WAD) * 1000n / WAD;
  return `${whole}.${frac.toString().padStart(3, "0")}`;
}

// Format 8-decimal base currency to USD
export function formatUSD(val: string): string {
  if (!val || val === "0") return "$0";
  let n: bigint;
  try { n = BigInt(val); } catch { return "$0"; }
  const whole = n / 100000000n;
  const cents = (n % 100000000n) / 1000000n;
  if (whole >= 1000000n) return `$${(Number(whole) / 1000000).toFixed(1)}M`;
  if (whole >= 1000n) return `$${(Number(whole) / 1000).toFixed(1)}K`;
  return `$${whole}.${cents.toString().padStart(2, "0")}`;
}

// Format price (8 decimals) to human readable
export function formatPrice(priceStr: string): string {
  if (!priceStr || priceStr === "0") return "$0";
  const n = BigInt(priceStr);
  const whole = n / 100000000n;
  const frac = (n % 100000000n) / 1000000n;
  return `$${whole}.${frac.toString().padStart(2, "0")}`;
}

interface SmartTableInfo {
  handle: string;
  numBuckets: number;
  size: number;
}

export async function getSmartTableInfo(apiKey?: string): Promise<SmartTableInfo> {
  const resp = await fetch(
    `${APTOS_API}/accounts/${AAVE_POOL}/resource/${AAVE_POOL}::pool::UsersConfig`,
    { headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {} }
  );
  if (!resp.ok) throw new Error(`UsersConfig fetch failed: ${resp.status}`);
  const data = await resp.json();
  const value = data.data.value;
  return {
    handle: value.buckets.inner.handle,
    numBuckets: parseInt(value.num_buckets),
    size: parseInt(value.size),
  };
}

interface BucketEntry {
  address: string;
  bitmap: string;
}

export async function readBucket(handle: string, bucketIdx: number, apiKey?: string): Promise<BucketEntry[]> {
  const valueType = `vector<0x1::smart_table::Entry<address, ${AAVE_CONFIG}::user_config::UserConfigurationMap>>`;
  const resp = await fetch(`${APTOS_API}/tables/${handle}/item`, {
    method: "POST",
    headers: headers(apiKey),
    body: JSON.stringify({ key_type: "u64", value_type: valueType, key: String(bucketIdx) }),
  });
  if (!resp.ok) return [];
  const entries: { key: string; value: { data: string } }[] = await resp.json();
  return entries.map((e) => ({ address: e.key, bitmap: e.value.data }));
}

// Fetch all users from SmartTable with progress callback
export async function fetchAllUsers(
  apiKey?: string,
  onProgress?: (loaded: number, total: number) => void
): Promise<MonitoredUser[]> {
  const info = await getSmartTableInfo(apiKey);
  const users: MonitoredUser[] = [];

  for (let i = 0; i < info.numBuckets; i++) {
    const entries = await readBucket(info.handle, i, apiKey);
    for (const e of entries) {
      const { collaterals, borrows } = parseBitmap(e.bitmap);
      users.push({
        address: e.address,
        bitmap: e.bitmap,
        collaterals,
        borrows,
        totalCollateral: "0",
        totalDebt: "0",
        healthFactor: "0",
        tier: "safe",
      });
    }
    onProgress?.(i + 1, info.numBuckets);
  }

  return users;
}
