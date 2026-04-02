# AAVE Health Factor & Liquidation Mechanics

## Table of Contents
1. [What is the Health Factor?](#what-is-the-health-factor)
2. [The Formula](#the-formula)
3. [LTV vs Liquidation Threshold](#ltv-vs-liquidation-threshold)
4. [Worked Examples](#worked-examples)
5. [When Liquidation Happens](#when-liquidation-happens)
6. [How Liquidation Works](#how-liquidation-works)
7. [Reading Health Factor from Aptos](#reading-health-factor-from-aptos)
8. [Live Data: At-Risk Users on Aptos](#live-data-at-risk-users-on-aptos)

---

## What is the Health Factor?

The health factor is a single number that tells you **how safe a user's position is from liquidation**:

| Health Factor | Status | Meaning |
|---------------|--------|---------|
| > 2.0 | Safe | Comfortable buffer, price can drop significantly |
| 1.0 - 2.0 | Moderate | Getting closer, should monitor |
| = 1.0 | Edge | Any price movement triggers liquidation |
| < 1.0 | Liquidatable | Anyone can seize collateral |
| MAX_UINT256 | No debt | User has collateral but zero borrows |

The health factor moves in real-time as asset prices change. A user who is safe at 3:00 PM could be liquidatable by 3:05 PM if prices crash.

---

## The Formula

```
                 total_collateral_in_USD x weighted_liquidation_threshold
health_factor = ──────────────────────────────────────────────────────────
                              total_debt_in_USD
```

### Breaking Down Each Component

**total_collateral_in_USD**: Sum of all supplied assets valued in USD:
```
For each asset where collateral bit = 1:
    collateral += asset_amount x asset_price_usd
```

**weighted_liquidation_threshold**: A weighted average of per-asset thresholds set by governance:
```
weighted_threshold = Sum(asset_collateral_usd x asset_threshold) / total_collateral_usd
```

**total_debt_in_USD**: Sum of all borrowed assets (including accrued interest):
```
For each asset where borrow bit = 1:
    debt += (principal + accrued_interest) x asset_price_usd
```

---

## LTV vs Liquidation Threshold

These two parameters are often confused. Both are per-asset, set by AAVE governance:

| | LTV (Loan-to-Value) | Liquidation Threshold |
|---|---|---|
| **Purpose** | Maximum you can borrow | When you get liquidated |
| **Relationship** | Always lower | Always higher |
| **Example** | 60% | 65% |
| **Used when** | User tries to borrow more | Checking if user is liquidatable |

### Why the gap?

The gap between LTV and liquidation threshold is the **safety buffer**:

```
|-------- LTV (60%) --------|-- buffer --|-- Liquidation Threshold (65%) --|
                              ^^^^^^^^^^^
                              This gap protects users from
                              immediate liquidation after borrowing
```

A user can borrow up to 60% of their collateral value (LTV), but won't be liquidated until debt exceeds 65% of collateral (threshold). This gives time to:
- Add more collateral
- Repay some debt
- React to price movements

### Typical Parameters (AAVE V3)

| Asset | LTV | Liquidation Threshold | Liquidation Bonus |
|-------|-----|----------------------|-------------------|
| ETH/APT (volatile) | 60-75% | 65-80% | 5-10% |
| USDC (stable) | 80-85% | 85-88% | 4-5% |
| USDT (stable) | 80-85% | 85-88% | 4-5% |
| Exotic tokens | 40-50% | 50-60% | 10-15% |

Stablecoins get higher LTV because their prices are... stable. Volatile assets get lower LTV because prices can swing rapidly.

---

## Worked Examples

### Example 1: Simple Position

**Position**:
- Collateral: 100 APT at $10 = $1,000 (threshold: 65%)
- Debt: 200 USDC at $1 = $200

```
health_factor = (1000 x 0.65) / 200
              = 650 / 200
              = 3.25
```

Health factor **3.25** — very safe. APT would need to drop ~69% before liquidation.

### Example 2: Multi-Collateral Position

**Position**:
- Collateral: 100 APT at $10 = $1,000 (threshold: 65%)
- Collateral: 500 USDC at $1 = $500 (threshold: 85%)
- Debt: 200 USDC borrowed = $200
- Debt: 50 USDT borrowed = $50

```
weighted_threshold = (1000 x 0.65 + 500 x 0.85) / 1500
                   = (650 + 425) / 1500
                   = 0.7167

health_factor = (1500 x 0.7167) / 250
              = 1075 / 250
              = 4.3
```

### Example 3: Price Crash Scenario

Same position, but APT drops from $10 to $0.50:

```
new_collateral = (100 x 0.50) + 500 = $550
weighted_threshold = (50 x 0.65 + 500 x 0.85) / 550
                   = (32.5 + 425) / 550
                   = 0.832

health_factor = (550 x 0.832) / 250
              = 457.5 / 250
              = 0.83  --> LIQUIDATABLE
```

The APT price crash from $10 to $0.50 brought the health factor from 4.3 to 0.83, below the critical 1.0 threshold.

---

## When Liquidation Happens

Liquidation becomes possible the instant `health_factor < 1.0`. This can happen due to:

1. **Collateral price drops** — most common cause
2. **Debt grows from interest** — slow but inevitable
3. **User borrows too much** — approaching LTV limit

### What Triggers It?

Nothing automatic. Liquidation is performed by **external actors** (liquidators/bots) who:
1. Monitor user health factors continuously
2. Detect HF < 1.0
3. Call `liquidation_call` on the AAVE contract
4. Receive a bonus (liquidation bonus) for their service

### The Liquidation Process

```
1. Liquidator identifies user with HF < 1.0
2. Liquidator calls: liquidation_call(
       collateral_asset: APT,
       debt_asset: USDC,
       user: 0x123...,
       debt_to_cover: 100 USDC
   )
3. Protocol:
   a. Verifies HF < 1.0
   b. Takes 100 USDC from liquidator (covering user's debt)
   c. Gives liquidator $105 worth of APT (100 + 5% bonus)
   d. Updates user's position
4. User's debt decreases, collateral decreases
5. If HF still < 1.0, more liquidation can happen
```

### Close Factor

A liquidator can only cover up to **50%** of a user's debt in a single liquidation (the "close factor"). This prevents a single liquidator from seizing all collateral at once, giving the user a chance to recover.

If HF drops below a critical level (e.g., 0.95), the close factor may increase to 100%, allowing full liquidation.

---

## Reading Health Factor from Aptos

On Aptos, the health factor is computed **on-chain** via a Move view function, not calculated locally:

```go
fn := fmt.Sprintf("%s::user_logic::get_user_account_data", poolAddr)
result := client.ViewFunction(ctx, fn, nil, []string{userAddr})

// Returns 6 u256 values:
totalCollateral      := result[0]  // in base currency units
totalDebt            := result[1]
availableBorrows     := result[2]
liquidationThreshold := result[3]  // basis points (e.g., 6500 = 65%)
ltv                  := result[4]  // basis points
healthFactor         := result[5]  // scaled by 10^18
```

### Why compute on-chain?

The on-chain computation uses:
- **Live oracle prices** (Pyth, Chainlink)
- **Accrued interest** (calculated to the current second)
- **Latest governance parameters** (thresholds can change via governance votes)

Replicating all of this off-chain would require tracking oracle feeds, interest rate models, and governance updates — calling the view function is simpler and guaranteed correct.

### Interpreting the Health Factor Value

The health factor is returned scaled by `10^18` (WAD precision):
- `1000000000000000000` = health factor of 1.0 (liquidation edge)
- `2500000000000000000` = health factor of 2.5 (safe)
- `115792089237316195423570985008687907853269984665640564039457584007913129639935` = MAX_UINT256 = no debt at all

```python
# Converting raw health factor to human-readable
raw_hf = 2500000000000000000
human_hf = raw_hf / 1e18  # 2.5
```

---

## Live Data: At-Risk Users on Aptos

From a live snapshot of 328 active users on Aptos AAVE V3:

- **13 users** had health factors below `1e18` (at risk of liquidation)
- **209 users** had active borrows (the rest were supply-only)
- **119 users** had no debt (health factor = MAX_UINT256)

The most common strategy — Supply APT, Borrow USDC — means these users are effectively **long APT**. If APT price drops sharply, their health factors decrease and liquidation risk increases. This creates a cascading risk: a sharp APT decline could trigger multiple liquidations simultaneously, further depressing APT price (liquidators sell the seized APT).
