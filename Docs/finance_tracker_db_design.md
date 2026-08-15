# Finance Tracker — Production Database Design

> **Status:** Initial architecture  
> **Database:** PostgreSQL  
> **Purpose:** Personal finance tracker designed to evolve into a production-grade financial management application.
>
> **Important:** This is a living schema. Tables and relationships can be added, removed, or redesigned as the product direction becomes clearer.

---

## 1. Core Mental Model

The most important concepts are:

- **User** → who is using the application
- **Household** → whose finances are being managed
- **Account** → where money is held
- **Transaction** → what happened to money
- **Category** → what the money was for
- **Merchant** → where the money was spent/received
- **Transaction Split** → how one transaction is divided
- **Transfer** → money moved between accounts owned by the user/household

The core relationship is:

```text
User
  │
  ▼
Household
  │
  ├── Accounts
  │     │
  │     └── Transactions
  │             │
  │             └── Transaction Splits
  │                     │
  │                     └── Categories
  │
  ├── Merchants
  ├── Budgets
  ├── Goals
  ├── Tags
  └── Recurring Transactions
```

---

# 2. Tables

## 2.1 `users`

### Purpose

Represents a person who uses the application.

### Example

```text
Bhargav
email: bhargav@gmail.com
currency: INR
timezone: Asia/Kolkata
```

### Used for

- Registration
- Login
- Authentication
- User preferences
- Ownership
- Authorization

### Fields

```text
id                  UUID PK
email               VARCHAR UNIQUE
password_hash       TEXT
first_name          VARCHAR
last_name           VARCHAR
timezone            VARCHAR
default_currency_id UUID FK
created_at          TIMESTAMPTZ
updated_at          TIMESTAMPTZ
deleted_at          TIMESTAMPTZ
```

---

# 3. `households`

### Purpose

Represents a financial workspace.

Initially this can simply represent one person's finances, but it allows the application to support shared/family finances later.

### Example

```text
Personal Finance
```

or:

```text
Guthula Family
```

### Why it exists

Instead of directly attaching every financial record to a user:

```text
user -> transactions
```

we can use:

```text
user -> household -> financial data
```

This makes future multi-user support much easier.

### Fields

```text
id
name
base_currency_id
created_at
updated_at
```

---

# 4. `household_members`

### Purpose

Connects users to households.

### Example

```text
Bhargav → Personal Finance → OWNER
Dad     → Family Finance   → MEMBER
```

### Used for

- Authorization
- Shared finances
- Multiple users
- Role-based access

### Fields

```text
id
household_id FK
user_id FK
role
created_at
```

### Roles

```text
OWNER
ADMIN
MEMBER
VIEWER
```

---

# 5. `currencies`

### Purpose

Stores supported currencies.

Do not hardcode `₹`, `$`, etc. throughout the application.

### Example

```text
INR
USD
EUR
JPY
GBP
```

### Fields

```text
id
code UNIQUE
name
symbol
decimal_places
is_active
```

### Example

```text
code: INR
name: Indian Rupee
symbol: ₹
decimal_places: 2
```

---

# 6. `accounts`

### Purpose

Represents where money is held.

### Examples

```text
HDFC Savings
ICICI Credit Card
Cash
Paytm
Zerodha
```

### Important distinction

> **Account = where the money is.**

> **Transaction = what happened to the money.**

### Example

```text
HDFC Savings
Current balance: ₹50,000
```

### Fields

```text
id
household_id FK
name
account_type
institution_name
currency_id FK
initial_balance
current_balance
is_active
is_archived
created_at
updated_at
```

### Account types

```text
BANK
CASH
CREDIT_CARD
DEBIT_CARD
WALLET
INVESTMENT
LOAN
OTHER
```

---

# 7. `categories`

### Purpose

Answers:

> What was the money used for?

### Example hierarchy

```text
Food
 ├── Groceries
 ├── Restaurants
 └── Fast Food

Transport
 ├── Fuel
 ├── Uber
 └── Bus

Entertainment
 ├── Games
 ├── Movies
 └── Subscriptions
```

### Important field

```text
parent_id
```

This allows hierarchical categories.

### Fields

```text
id
household_id FK
parent_id FK NULL
name
category_type
icon
color
is_system
is_active
created_at
updated_at
```

### Category types

```text
INCOME
EXPENSE
TRANSFER
```

---

# 8. `merchants`

### Purpose

Represents businesses or entities involved in transactions.

### Examples

```text
Amazon
Swiggy
Uber
Netflix
Spotify
```

### Why separate this from transactions?

It allows analytics such as:

- How much did I spend at Amazon?
- Which merchants cost me the most?
- Which merchants are recurring?
- Automatically categorize transactions by merchant.

### Fields

```text
id
household_id FK
name
normalized_name
website
logo_url
created_at
updated_at
```

---

# 9. `transactions`

## Most important table

### Purpose

Represents a financial event.

### Example

```text
15 Aug 2026
Swiggy
₹450
HDFC
Expense
```

### Important concept

A transaction is an event:

```text
₹450 left HDFC
```

### Fields

```text
id
household_id FK
account_id FK
merchant_id FK NULL
transaction_type
amount
currency_id FK
transaction_date
description
notes
status
source
external_id
created_at
updated_at
deleted_at
```

### Transaction types

```text
EXPENSE
INCOME
TRANSFER
REFUND
ADJUSTMENT
```

### Status

```text
PENDING
POSTED
CANCELLED
```

### Source

```text
MANUAL
IMPORT
BANK_SYNC
SYSTEM
```

---

# 10. `transaction_splits`

## Very important table

### Problem

Suppose:

```text
Amazon
₹5,000
```

But the purchase contains:

```text
Keyboard → ₹2,500 → Electronics
Shoes    → ₹1,500 → Clothing
Books    → ₹1,000 → Books
```

There is only one bank transaction but three categories.

### Solution

```text
transactions
      │
      ▼
transaction_splits
      ├── Electronics ₹2,500
      ├── Clothing    ₹1,500
      └── Books       ₹1,000
```

### Fields

```text
id
transaction_id FK
category_id FK
amount
notes
created_at
```

### Important invariant

For a normal split transaction:

```text
SUM(split.amount) = transaction.amount
```

This should eventually be enforced by application logic and carefully handled database transactions.

---

# 11. `transfers`

## Critical financial concept

A transfer is NOT an expense.

Example:

```text
HDFC → Cash
₹10,000
```

The money still belongs to you.

It simply moved between accounts.

### Without transfers

The application could incorrectly report:

```text
Income:   ₹50,000
Expense:  ₹10,000
Savings:  ₹40,000
```

when you actually did not spend the ₹10,000.

### Fields

```text
id
household_id FK
from_account_id FK
to_account_id FK
transaction_id FK
amount
currency_id FK
transfer_date
created_at
```

### Rule

```text
from_account_id != to_account_id
```

---

# 12. `budgets`

### Purpose

Defines spending limits/plans.

### Example

```text
August Budget

Food          ₹8,000
Transport     ₹5,000
Entertainment ₹2,000
Shopping      ₹4,000
```

### Fields

```text
id
household_id FK
name
period_type
start_date
end_date
amount
currency_id FK
created_at
updated_at
```

---

# 13. `budget_categories`

### Purpose

Connects categories to budgets.

### Example

```text
August Budget
    │
    ├── Food          ₹8,000
    ├── Transport     ₹5,000
    ├── Entertainment ₹2,000
    └── Shopping      ₹4,000
```

### Fields

```text
id
budget_id FK
category_id FK
allocated_amount
```

### Application calculation

```text
Budget
   ↓
Allocated Amount
   ↓
Actual Transactions
   ↓
Remaining Amount
```

Example:

```text
Food Budget: ₹8,000
Spent:       ₹6,500
Remaining:   ₹1,500
```

---

# 14. `recurring_transactions`

### Purpose

Represents financial events that repeat.

### Examples

```text
Salary       ₹50,000 → monthly
Rent         ₹12,000 → monthly
Netflix      ₹649    → monthly
Internet     ₹999    → monthly
```

### Important design decision

Do NOT create years of future transactions.

Store the rule:

```text
Netflix
₹649
MONTHLY
next_occurrence = 2026-09-15
```

The system creates the actual transaction when appropriate.

### Fields

```text
id
household_id FK
account_id FK
merchant_id FK NULL
category_id FK
amount
currency_id FK
frequency
start_date
end_date
next_occurrence
auto_create
description
is_active
created_at
updated_at
```

### Frequency

```text
DAILY
WEEKLY
MONTHLY
YEARLY
CUSTOM
```

---

# 15. `goals`

### Purpose

Represents financial objectives.

### Examples

```text
Emergency Fund
Target: ₹100,000

New Laptop
Target: ₹120,000
```

### Fields

```text
id
household_id FK
name
target_amount
currency_id FK
target_date
priority
status
created_at
updated_at
```

### Example dashboard

```text
Emergency Fund

₹42,000 / ₹100,000

42% complete
```

---

# 16. `goal_contributions`

### Purpose

Stores the history of money contributed toward a goal.

### Why not just store:

```text
goals.current_amount = ₹42,000
```

Because then you lose the history.

Instead:

```text
₹5,000
₹10,000
₹7,000
₹20,000
```

Then:

```text
SUM(contributions) = ₹42,000
```

### Fields

```text
id
goal_id FK
transaction_id FK
amount
contributed_at
```

---

# 17. `tags`

### Purpose

Categories describe **what** the spending was.

Tags describe **context**.

### Example

```text
Transaction:
Hotel
₹4,000

Category:
Travel

Tags:
#vacation
#goa
#2026-trip
```

Another:

```text
Restaurant
₹2,000

Category:
Food

Tags:
#birthday
#friends
```

### Fields

```text
id
household_id FK
name
color
```

---

# 18. `transaction_tags`

### Purpose

Many-to-many relationship between transactions and tags.

One transaction:

```text
₹4,000 Hotel
```

can have:

```text
#vacation
#goa
#2026-trip
```

### Fields

```text
transaction_id FK
tag_id FK
```

---

# 19. `attachments`

### Purpose

Stores metadata for receipts/invoices/documents.

### Example

```text
Amazon
₹15,000

Receipt:
invoice-123.pdf
```

Do NOT normally store the actual file inside PostgreSQL.

Store the file in:

```text
S3
Cloudflare R2
Azure Blob
```

and store its reference in PostgreSQL.

### Fields

```text
id
transaction_id FK
file_name
storage_key
mime_type
file_size
checksum
created_at
```

---

# 20. `account_balance_snapshots`

### Purpose

Stores historical account balances.

### Example

```text
Date       HDFC Balance
-----------------------
Aug 01     ₹50,000
Aug 05     ₹47,000
Aug 10     ₹55,000
Aug 15     ₹52,000
```

### Why?

Useful for:

- Balance history
- Charts
- Cash-flow analysis
- Faster historical dashboards

### Fields

```text
id
account_id FK
snapshot_date
balance
created_at
```

---

# 21. `net_worth_snapshots`

### Purpose

Tracks historical net worth.

### Formula

```text
NET WORTH = ASSETS - LIABILITIES
```

Example:

```text
Assets

HDFC        ₹50,000
Cash         ₹5,000
Investments ₹80,000

Total Assets = ₹135,000

Liabilities

Credit Card ₹10,000
Loan        ₹25,000

Total Debt = ₹35,000

Net Worth = ₹100,000
```

Store snapshots:

```text
Jan → ₹70,000
Feb → ₹76,000
Mar → ₹82,000
Apr → ₹91,000
May → ₹100,000
```

### Fields

```text
id
household_id FK
snapshot_date
assets
liabilities
net_worth
created_at
```

---

# 22. `audit_logs`

### Purpose

Records important changes.

Example:

```text
User: Bhargav
Entity: Transaction
Action: UPDATE

Before:
amount = ₹5,000

After:
amount = ₹500
```

### Why?

Useful for:

- Debugging
- Security
- Accountability
- Recovering from mistakes
- Production support

### Fields

```text
id
household_id FK
user_id FK
entity_type
entity_id
action
old_values JSONB
new_values JSONB
created_at
```

### Actions

```text
CREATE
UPDATE
DELETE
RESTORE
```

---

# 23. Future Tables

These should NOT necessarily be implemented in version 1.

## Investments

```text
investment_accounts
securities
investment_transactions
```

Useful for:

- Stocks
- ETFs
- Mutual funds
- Bonds
- Crypto
- Portfolio tracking
- P&L

---

## Loans

```text
loans
loan_payments
```

Useful for:

- Personal loans
- Education loans
- Car loans
- Home loans
- Interest tracking
- Principal remaining

---

## Import System

For CSV/bank imports:

```text
import_batches
import_rows
```

Recommended flow:

```text
CSV
 ↓
Import Batch
 ↓
Import Rows
 ↓
Validation
 ↓
Deduplication
 ↓
Transactions
```

Do NOT blindly insert imported rows directly into `transactions`.

---

# 24. Complete Relationship Overview

```text
                         ┌─────────────┐
                         │    USERS    │
                         └──────┬──────┘
                                │
                                ▼
                     ┌───────────────────┐
                     │ HOUSEHOLD_MEMBERS │
                     └─────────┬─────────┘
                               │
                               ▼
                       ┌─────────────┐
                       │ HOUSEHOLDS  │
                       └──────┬──────┘
                              │
       ┌──────────────────────┼──────────────────────────┐
       │                      │                          │
       ▼                      ▼                          ▼
  ACCOUNTS              CATEGORIES                 MERCHANTS
       │                      │                          │
       │                      │                          │
       └──────────────┐       │       ┌──────────────────┘
                      │       │       │
                      ▼       ▼       ▼
                 ┌─────────────────────┐
                 │    TRANSACTIONS     │
                 └──────────┬──────────┘
                            │
             ┌──────────────┼───────────────┐
             │              │               │
             ▼              ▼               ▼
      TRANSACTION       TRANSACTION     ATTACHMENTS
        SPLITS             TAGS
             │              │
             ▼              ▼
        CATEGORIES         TAGS


HOUSEHOLDS
   │
   ├── BUDGETS
   │      │
   │      └── BUDGET_CATEGORIES
   │
   ├── GOALS
   │      │
   │      └── GOAL_CONTRIBUTIONS
   │
   ├── RECURRING_TRANSACTIONS
   │
   ├── TRANSFERS
   │
   ├── NET_WORTH_SNAPSHOTS
   │
   └── AUDIT_LOGS
```

---

# 25. Core Financial Example

Suppose the user does this:

### Step 1 — Salary

```text
HDFC receives ₹50,000
```

Creates:

```text
Transaction
type = INCOME
amount = ₹50,000
account = HDFC
category = Salary
```

---

### Step 2 — Transfer

```text
HDFC → Cash
₹10,000
```

Creates:

```text
Transfer
from = HDFC
to = Cash
amount = ₹10,000
```

This is **not an expense**.

---

### Step 3 — Restaurant

```text
Cash → Restaurant
₹2,000
```

Creates:

```text
Transaction
type = EXPENSE
amount = ₹2,000
account = Cash
merchant = Restaurant
category = Food
```

---

### Step 4 — Amazon purchase

```text
Amazon
₹5,000
```

Split:

```text
Electronics → ₹3,000
Books       → ₹2,000
```

---

### Step 5 — Budget

```text
Food Budget = ₹8,000
```

Application calculates:

```text
Budget       ₹8,000
Spent        ₹2,000
Remaining    ₹6,000
```

---

### Step 6 — Net worth

The transfer:

```text
HDFC -₹10,000
Cash +₹10,000
```

has:

```text
Net worth impact = ₹0
```

The restaurant:

```text
Cash -₹2,000
```

has:

```text
Net worth impact = -₹2,000
```

This distinction is fundamental to the entire system.

---

# 26. MVP Tables

Do NOT build every table immediately.

Start with:

```text
users
households
household_members
currencies
accounts
categories
merchants
transactions
transaction_splits
transfers
```

Get these workflows correct first:

```text
1. Create account
2. Add income
3. Add expense
4. Split transaction
5. Transfer money
6. View account balance
7. View transaction history
8. View spending by category
```

Then add:

```text
budgets
recurring_transactions
goals
tags
```

Then:

```text
attachments
balance_snapshots
net_worth_snapshots
audit_logs
```

Finally:

```text
investments
loans
imports
bank synchronization
automation
financial forecasting
```

---

# 27. Production Rules

## Money

Do not use floating-point values for financial calculations.

Prefer:

```sql
NUMERIC(19,4)
```

or an integer smallest-unit representation where appropriate.

---

## IDs

Use UUIDs for externally exposed identifiers.

```text
UUID
```

instead of:

```text
1
2
3
4
```

---

## Dates

Use:

```text
DATE
```

when only the financial date matters.

Use:

```text
TIMESTAMPTZ
```

for system timestamps.

Example:

```text
transaction_date → DATE
created_at        → TIMESTAMPTZ
```

---

## Database Constraints

Do not rely only on application validation.

The database should protect itself.

Examples:

```text
amount > 0

from_account_id != to_account_id

unique household + category name

unique household + merchant normalized name
```

---

## Soft Deletes

For important financial records:

```text
deleted_at
```

is preferable to immediately destroying historical data.

---

# 28. Design Philosophy

The database should follow this rule:

> **Store facts, derive analytics.**

For example, don't blindly store:

```text
goal.current_amount = ₹42,000
```

when you can derive it from:

```text
goal_contributions
```

Likewise, don't treat:

```text
HDFC → Cash
```

as an expense.

Store the actual financial event and derive:

- spending
- savings
- net worth
- budget usage
- cash flow
- category analytics

from the underlying data.

---

# 29. Current Recommended Architecture

```text
                    FINANCE TRACKER
                           │
             ┌─────────────┴─────────────┐
             │                           │
        Identity                     Household
             │                           │
          Users                   Household Members
                                         │
                                         ▼
                              ┌────────────────────┐
                              │ Financial Core     │
                              ├────────────────────┤
                              │ Accounts           │
                              │ Transactions       │
                              │ Splits             │
                              │ Transfers          │
                              │ Categories         │
                              │ Merchants          │
                              └─────────┬──────────┘
                                        │
                         ┌──────────────┼──────────────┐
                         ▼              ▼              ▼
                      Budgets         Goals        Recurring
                         │              │          Transactions
                         │              │
                         ▼              ▼
                      Analytics     Financial Planning
                         │
                         ▼
                  Net Worth / Cash Flow
```

---

## 30. Important

This is intentionally a **starting architecture, not a frozen specification**.

As the project evolves, you may decide that:

- `households` is unnecessary for a single-user app
- investments deserve their own bounded context
- transactions should use a ledger/double-entry model
- bank synchronization needs separate provider tables
- budgets need monthly allocations
- currencies need exchange-rate history
- accounts need liabilities/assets separated
- analytics should use materialized views
- some data should move to an event-based architecture

Those are legitimate future changes.

The goal now is to establish a **strong financial core** without overengineering the first version.
