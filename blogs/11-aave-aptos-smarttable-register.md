# AAVE on Aptos: SmartTable & the Register Function

## Table of Contents
1. [The Problem: Tracking Users on Move](#the-problem-tracking-users-on-move)
2. [What is a SmartTable?](#what-is-a-smarttable)
3. [How AAVE Stores Users](#how-aave-stores-users)
4. [The Register Flow](#the-register-flow)
5. [Reading the SmartTable from Off-Chain](#reading-the-smarttable-from-off-chain)
6. [Active vs Historical Users](#active-vs-historical-users)
7. [Key Takeaways](#key-takeaways)

---

## The Problem: Tracking Users on Move

On EVM chains, AAVE uses Solidity mappings and arrays to track users. But Aptos uses the **Move language**, where data storage works fundamentally differently:

- Move uses **resources** stored inside accounts
- There is no native way to iterate over a `Table` (Move's equivalent of a mapping)
- You can only read from a `Table` if you know the exact key

This creates a problem: how does AAVE enumerate all active users when it needs to? Enter the `SmartTable`.

---

## What is a SmartTable?

A `SmartTable` is an Aptos standard library data structure (`0x1::smart_table::SmartTable`) that works like a **hash map split into numbered buckets**:

```
SmartTable<address, UserConfigurationMap>
├── Bucket 0: [user_A -> config, user_D -> config, ...]
├── Bucket 1: [user_B -> config, user_F -> config, ...]
├── Bucket 2: [user_C -> config, ...]
└── ...N buckets
```

### Why SmartTable over a regular Table?

| Feature | Table | SmartTable |
|---------|-------|------------|
| Key-value lookup | Yes | Yes |
| Iterable | No | Yes (via buckets) |
| Enumerate all entries | Impossible | Read bucket 0, 1, 2...N |
| Gas efficiency | Better for single reads | Slightly more overhead |

The key advantage: you can **iterate all entries** by reading each numbered bucket sequentially. A regular `Table` would require knowing every key in advance.

### Bucket Structure

Each bucket is a vector of entries:

```json
[
  {
    "hash": "14229735043386023480",
    "key": "0x56ff2fc971...",
    "value": {
      "data": "0x09"
    }
  },
  {
    "hash": "9281740182735012844",
    "key": "0x50d8c4c935...",
    "value": {
      "data": "0x0e"
    }
  }
]
```

- **key**: the user's address
- **value.data**: the `UserConfigurationMap` bitmap (more on this in the next chapter)
- **hash**: internal hash used for bucket assignment

---

## How AAVE Stores Users

AAVE stores active users in a resource called `UsersConfig` on the pool contract:

```
{pool_address}::pool::UsersConfig
└── value
    ├── buckets
    │   └── inner
    │       └── handle: "0x71fe..."    <- table handle (pointer to on-chain storage)
    ├── num_buckets: 71                <- how many buckets to iterate
    └── size: 741                      <- total number of entries
```

### Reading the Metadata

To discover how many users exist and how to read them, you first fetch the `UsersConfig` resource:

```go
resourceType := fmt.Sprintf("%s::pool::UsersConfig", poolAddr)
res := client.GetAccountResource(ctx, poolAddr, resourceType)

// Navigate the nested JSON
handle := res.Data["value"]["buckets"]["inner"]["handle"]
numBuckets := res.Data["value"]["num_buckets"]  // e.g., 71
totalSize := res.Data["value"]["size"]            // e.g., 741
```

---

## The Register Flow

When a user **first interacts** with AAVE (e.g., their first `supply` call), the protocol automatically registers them:

```
User calls supply(APT, 100) for the first time
         │
         ▼
Pool Contract (Move)
         │
         ├── 1. Check: is user in SmartTable?
         │       └── No -> INSERT (address, empty bitmap)
         │
         ├── 2. Update bitmap: set "APT as collateral" bit
         │
         ├── 3. Transfer APT from user to pool
         │
         └── 4. Emit Supply event
```

There is **no separate `register()` function** users need to call. Registration happens implicitly inside `supply_logic::supply`, `borrow_logic::borrow`, and other entry functions. The first interaction creates the SmartTable entry.

### What Happens on Withdrawal?

When a user fully exits all positions (withdraws everything, repays all debt):

- Their bitmap goes to `0x00` (all bits cleared)
- The entry **may remain** in the SmartTable with a zero bitmap
- AAVE doesn't always aggressively prune empty entries

This is why in practice you'll see more entries in the SmartTable than truly active users. On Aptos AAVE, out of 741 SmartTable entries, only ~328 have non-zero bitmaps (active positions).

---

## Reading the SmartTable from Off-Chain

### Step 1: Get SmartTable Metadata

```bash
curl /accounts/{pool}/resource/{pool}::pool::UsersConfig
# Extract: handle, num_buckets, size
```

### Step 2: Iterate All Buckets

```go
for bucket := 0; bucket < numBuckets; bucket++ {
    entries := client.GetTableItem(
        handle,
        "u64",                    // key type (bucket index)
        "vector<Entry<address, UserConfigurationMap>>",  // value type
        strconv.Itoa(bucket),     // bucket number
    )

    for _, entry := range entries {
        userAddr := entry.Key
        bitmap := entry.Value.Data
        // Process user...
    }
}
```

### Step 3: Fetch User Position Data

For each user, call the on-chain view function:

```go
fn := fmt.Sprintf("%s::user_logic::get_user_account_data", poolAddr)
result := client.ViewFunction(ctx, fn, nil, []string{userAddr})

// Returns 6 u256 values:
// [0] total_collateral
// [1] total_debt
// [2] available_borrows
// [3] liquidation_threshold
// [4] ltv
// [5] health_factor
```

---

## Active vs Historical Users

AAVE on Aptos has two distinct user populations:

| | SmartTable (Active) | Event History (Historical) |
|---|---|---|
| **Source** | On-chain state read | Transaction event scanning |
| **Contains** | Users with current positions | Every address that ever interacted |
| **Count (Aptos)** | ~741 entries (~328 active) | ~92K+ addresses |
| **Updates** | Changes with each supply/withdraw/borrow/repay | Append-only (immutable history) |
| **Use case** | Monitor live risk, health factors | Analytics, total user count |

The SmartTable only gives you a snapshot of **right now**. To know everyone who ever used AAVE, you need to scan historical events from the blockchain — every `Supply`, `Borrow`, `Withdraw`, `Repay`, `Liquidation`, and `FlashLoan` event since deployment.

---

## Key Takeaways

1. **SmartTable is Move's answer to iterable mappings** — it splits entries into numbered buckets you can read sequentially
2. **Registration is implicit** — first interaction with AAVE auto-creates the SmartTable entry
3. **SmartTable size != active users** — empty bitmap entries linger, so always filter by bitmap > 0
4. **Off-chain reading requires 3 steps**: metadata -> bucket iteration -> per-user view function calls
5. **For total historical user count**, you must scan events, not the SmartTable
