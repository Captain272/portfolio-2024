# AAVE Utilisation Ratio & Interest Rate Model

## Table of Contents
1. [What is the Utilisation Ratio?](#what-is-the-utilisation-ratio)
2. [The Formula](#the-formula)
3. [The Two-Slope Interest Rate Model](#the-two-slope-interest-rate-model)
4. [Supply Rate vs Borrow Rate](#supply-rate-vs-borrow-rate)
5. [Live Utilisation Data: Aptos AAVE V3](#live-utilisation-data-aptos-aave-v3)
6. [How Reserve Data is Stored On-Chain](#how-reserve-data-is-stored-on-chain)
7. [Computing Actual Supply and Debt](#computing-actual-supply-and-debt)

---

## What is the Utilisation Ratio?

The utilisation ratio answers a simple question: **of all the liquidity supplied to a pool, how much is currently being borrowed?**

It's the single most important metric for each asset pool because it directly controls interest rates.

```
Pool: USDC
┌─────────────────────────────────────────────────────┐
│ Total Supplied: $11.2M                              │
│ ┌───────────────────────────┬─────────────────────┐ │
│ │   Borrowed: $4.7M         │  Available: $6.5M   │ │
│ │   (41.9% utilisation)     │  (free liquidity)   │ │
│ └───────────────────────────┴─────────────────────┘ │
└─────────────────────────────────────────────────────┘
```

---

## The Formula

```
                    total_borrows
utilisation = ─────────────────────────
              total_supply (liquidity)
```

Where:
- **total_supply** = all assets deposited by suppliers (including accrued interest)
- **total_borrows** = all assets currently borrowed (including accrued interest)
- **available_liquidity** = total_supply - total_borrows

### Why It Matters

| Utilisation | Interest Rates | Supplier Yield | Withdrawal Risk |
|-------------|----------------|----------------|-----------------|
| 0% | Minimum | Very low | None |
| 40% | Low | Moderate | None |
| 80% (optimal) | Moderate | Good | Low |
| 90% | High | High | Medium |
| 99% | Extreme | Very high | Suppliers can't withdraw |
| 100% | Maximum | Maximum | No liquidity — withdrawals blocked |

At 100% utilisation, every deposited token is borrowed. Suppliers literally cannot withdraw until borrowers repay.

---

## The Two-Slope Interest Rate Model

AAVE uses a **kinked interest rate curve** with two slopes, separated by an "optimal utilisation" point (typically 80%):

```
Interest Rate
     │
     │                                 ╱ slope2 (steep)
     │                               ╱
     │                             ╱
     │                    ────── ╱ <- optimal (80%)
     │              ──────
     │         ─────     slope1 (gentle)
     │    ─────
     │───  base rate
     └──────────────────────────────────── Utilisation %
     0%              80%            100%
```

### Below Optimal (gentle slope)

When utilisation < optimal:
```
borrow_rate = base_rate + (utilisation / optimal) x slope1
```

Interest rises gently — the protocol is encouraging borrowing since there's plenty of liquidity.

### Above Optimal (steep slope)

When utilisation > optimal:
```
borrow_rate = base_rate + slope1 + ((utilisation - optimal) / (1 - optimal)) x slope2
```

Interest spikes dramatically. This serves two purposes:
1. **Discourages new borrowing** (too expensive)
2. **Incentivizes new deposits** (suppliers earn more)
3. **Encourages repayment** (borrowers want to close expensive positions)

### Concrete Numbers (Typical USDC Pool)

| Parameter | Value |
|-----------|-------|
| Base rate | 0% |
| Optimal utilisation | 80% |
| Slope 1 | 4% |
| Slope 2 | 60% |

| Utilisation | Borrow Rate | Calculation |
|-------------|-------------|-------------|
| 20% | 1.0% | 0 + (0.2/0.8) x 4% |
| 50% | 2.5% | 0 + (0.5/0.8) x 4% |
| 80% | 4.0% | 0 + 4% (optimal point) |
| 85% | 19.0% | 0 + 4% + (0.05/0.2) x 60% |
| 90% | 34.0% | 0 + 4% + (0.1/0.2) x 60% |
| 95% | 49.0% | 0 + 4% + (0.15/0.2) x 60% |
| 100% | 64.0% | 0 + 4% + 60% |

Notice the dramatic jump: from 4% at 80% utilisation to 34% at 90%. That 10% increase in utilisation causes an **8.5x increase** in borrowing cost. This is the protocol's self-balancing mechanism.

---

## Supply Rate vs Borrow Rate

Suppliers don't earn the full borrow rate. Their yield is:

```
supply_rate = borrow_rate x utilisation x (1 - reserve_factor)
```

- **utilisation**: Only the utilized portion generates yield
- **reserve_factor** (e.g., 10%): AAVE's protocol fee, goes to the DAO treasury

### Example

At 50% utilisation with 2.5% borrow rate and 10% reserve factor:
```
supply_rate = 2.5% x 0.50 x (1 - 0.10)
            = 2.5% x 0.50 x 0.90
            = 1.125%
```

Suppliers earn 1.125% while borrowers pay 2.5%. The difference goes to:
- Unused liquidity (50% of deposits aren't earning anything — they're sitting idle)
- Protocol treasury (10% reserve factor)

This is why higher utilisation benefits suppliers — more of their capital is actually working.

---

## Live Utilisation Data: Aptos AAVE V3

From a live on-chain query of all 4 reserves:

| Asset | Total Supplied | Total Borrowed | Available | Utilisation |
|-------|---------------|----------------|-----------|-------------|
| **APT** | 813,220 APT | 186,298 APT | 626,923 APT | **22.91%** |
| **USDC** | 11,267,649 USDC | 4,723,560 USDC | 6,544,088 USDC | **41.92%** |
| **USDT** | 13,544,223 USDT | 5,174,666 USDT | 8,369,557 USDT | **38.21%** |
| **sUSDe** | 86,028 sUSDe | 0 | 86,028 sUSDe | **0.00%** |

### Observations

- **All assets are well below the 80% optimal threshold** — interest rates are on the gentle slope, no liquidity concerns
- **USDC has the highest utilisation** at ~42% — the most in-demand borrowing asset
- **sUSDe has 0% utilisation** — it's a collateral-only asset (borrowing is disabled by governance)
- **APT at 23%** — primarily used as collateral, not many people borrow APT itself
- **Plenty of available liquidity** across all pools — no risk of withdrawal issues

---

## How Reserve Data is Stored On-Chain

Each asset has a `ReserveData` object on Aptos containing:

```
ReserveData {
    id:                          1,          // reserve index
    a_token_address:             "0xb68...", // aToken contract
    variable_debt_token_address: "0xa39...", // debt token contract
    liquidity_index:             1007947..., // accumulated supply interest (RAY)
    variable_borrow_index:       1025949..., // accumulated borrow interest (RAY)
    current_liquidity_rate:      6515737..., // current supply APY (RAY/second)
    current_variable_borrow_rate:35594227...,// current borrow APY (RAY/second)
    virtual_underlying_balance:  62786933...,// actual token balance
    accrued_to_treasury:         93918636...,// protocol fees accumulated
}
```

### RAY Precision

AAVE uses **RAY** precision (10^27) for all rate calculations. The `liquidity_index` starts at `1e27` (1.0) and grows over time as interest accrues.

---

## Computing Actual Supply and Debt

The raw token supplies are "scaled" — they don't include accrued interest. To get the actual amounts:

```
actual_supply = scaled_atoken_supply x liquidity_index / 10^27
actual_debt   = scaled_debt_supply x variable_borrow_index / 10^27
```

### Step-by-Step

1. **Get ReserveData** for the asset (contains indexes and token addresses)
2. **Get scaled_total_supply** from the aToken contract
3. **Get scaled_total_supply** from the debt token contract
4. **Multiply by the respective index** to get actual amounts

```go
// Reading from Aptos chain
reserveData := client.GetAccountResource(reserveObjAddr, "pool::ReserveData")

scaledSupply := client.ViewFunction("a_token_factory::scaled_total_supply", aTokenAddr)
scaledDebt := client.ViewFunction("variable_debt_token_factory::scaled_total_supply", debtTokenAddr)

liquidityIndex := reserveData.liquidity_index      // e.g., 1.0079... x 10^27
borrowIndex := reserveData.variable_borrow_index    // e.g., 1.0259... x 10^27

actualSupply := scaledSupply * liquidityIndex / 1e27
actualDebt := scaledDebt * borrowIndex / 1e27

utilisation := actualDebt / actualSupply  // e.g., 0.4192 = 41.92%
```

### Why Scaled vs Actual?

The "scaled" amounts represent the deposit/borrow amount **at the time of the transaction**, normalized to index=1.0. As interest accrues, the index grows, and the actual amount = scaled x index.

This design means:
- No need to update every user's balance when interest accrues
- The index is updated once per interaction (supply/borrow/repay)
- Gas efficient — one global variable tracks interest for all users
