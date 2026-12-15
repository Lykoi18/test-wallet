# Decisions

Why this project is built the way it is, in the owner's own words. Each
`<!-- OWNER: ... -->` block is for you to replace with your answer.


## Money type

Chosen: `amount` is `NUMERIC(18, 2)` in the database, `Decimal` in code,
and a `Decimal` scalar (string like "10.50") in GraphQL.

I changed the template's Float / DOUBLE PRECISION. A double can't store 0.1
exactly, so sums drift: transactions 2 and 3 (0.10 + 0.20) add up to
0.30000000000000004 instead of 0.30, and the same noise would show up in the
balances in the README. NUMERIC keeps cents exact, and 18 digits is more than
enough for a wallet.

In GraphQL I return amounts as strings with two decimals, not Float, because
a Float would turn the exact value back into a double on the client. Input
amounts are strings too and must have at most two decimals. A CHECK
constraint in the database also rejects zero and negative amounts.


## Primary keys and seed data

Chosen: kept `SERIAL` ids, moved the sequences past the seeded ids in the
`money_and_indexes` migration.

The seed migration inserts rows with explicit ids (users 1-10, accounts
101-1001, transactions 1-70), which does not move the sequences. So the first
insert without an id would get id 1 and fail with a duplicate key error.

I fixed it with setval on each table's sequence to MAX(id), in a new
migration (I don't edit migrations that were already applied). If a table is
empty, the sequence is reset so the next id is 1. I checked it by inserting a
user in a transaction: it got id 11, then I rolled it back.


## Balance and available

Chosen: balance = completed in - completed out, available = balance - open outgoing holds

Balance counts only COMPLETED transactions: money that really came in minus
money that really went out. HELD is not counted because a hold can still go
either way, FAILED is not counted because no money moved.

For available I subtract outgoing holds that are still open. Such a hold will
most likely be captured, so if I did not subtract it the user could spend the
same money twice and go below zero later. Incoming holds are not added for the
same reason the other way round: the money is not there yet.

A hold is closed by a child transaction (parent_id). COMPLETED child = captured,
and the child has the real amount, which can be less than the hold (23 held 80,
24 took 64.50). FAILED child = hold released. No child = still open.

Refunds are just COMPLETED children going the other way (8 paid 199.99, 9, 13
and 21 returned it), so they are counted like any other completed transaction.

Example, account 101: 4->5 and 23->24 are captured holds, 25->26 is released,
22 is still open (-300 from available), 27 and 32 are incoming holds and 17
failed, so all of them are ignored. Result: balance 5723.68, available 5423.68.

If holds were closed by changing their own status, or one hold could have
several children, I would have to change how "open hold" is checked.

## Monthly stats

Chosen: months cut in UTC, COMPLETED only, own-account transfers excluded,
one row per month and currency (`currency` field added to MonthlyStat).

Months are cut in UTC. Timestamps in the data come with different offsets,
and some of them sit right on a month boundary: #11 (2026-01-31 23:30 -05)
is February in UTC, #21 (2026-03-01 01:00 +03) is February too, #10
(23:59:59.999) stays in January. UTC gives the same answer on every replica
and server, whatever the local time zone is.

Only COMPLETED transactions count, same as balance. Transfers between the
user's own accounts (#6, #31) are not income or expense, the money just moves
from one pocket to another. Refunds (#9, #13, #21) are counted as income,
because money really came in; netting them against expense could make
expense negative in some months. A currency exchange (#19 and #20) shows up as
an expense in USD and an income in EUR, since these are two deals with an
external FX desk.

Amounts in different currencies can't be added up, so there is one row per
month and currency, and I added a `currency` field to MonthlyStat. Without it
Alice would get two "2026-02" rows and no way to tell them apart. `count` is
the number of transactions in that row.

If the business wanted a single total per month, I would need exchange rates
for each date, which the data doesn't have.


## Mutations and concurrency

Chosen: one database transaction per mutation, accounts locked with
SELECT ... FOR UPDATE, balance checked after the lock.

Each mutation locks the account row in Postgres. A second withdrawal from
the same account waits for the first one, then sees the new balance and
fails if the money is gone. The lock is in the database, so it works with
any number of replicas. A lock in app memory or sticky nginx would not:
two replicas could still spend the same money.

A transfer locks both accounts in id order. Otherwise A->B and B->A at the
same time could each wait for the other forever (deadlock).

idempotencyKey is optional. A retry with the same key returns the
transaction that already exists, so money doesn't move twice. The same key
with other data gives IDEMPOTENCY_CONFLICT.

created_at comes from the database, because replicas can have different
clocks.

Checked with two app processes and 10 parallel withdrawals of 47.79 from
238.99: 5 passed, 5 failed with "Not enough available funds", 0.04 left.

## Nested data in GraphQL

Chosen: nested fields are loaded through DataLoader, one batched query
per field type for the whole request.

The user comes from one query. accounts, balance/available,
transactions and monthlyStats each have a loader. A loader collects the
ids from all parents and loads them with one query, so 10 accounts cost
the same as one: no N+1.

balance and available come from one query: both are sums over the same
transactions, so they share a loader.

monthlyStats is grouped in SQL, so only the totals leave the database,
not every transaction.

For the README query without transactions makes 4 database queries: user,
accounts, totals, monthly stats. With transactions it is 5. The number
does not grow with the number of accounts.


## Database initialization

Chosen: a one-off `migrate` service runs `prisma migrate deploy` before
the app starts.

Migrations run once per `docker compose up`, not in every replica, so
two replicas never migrate at the same time. The app waits for
`migrate` to exit with code 0. If a migration fails, the app does not
start at all.

When the database is already up to date, `migrate deploy` finds nothing
to apply, exits right away and the app starts as usual.

## Dockerfile

Chosen: three stages: deps -> build -> runtime, on node:24-alpine.

deps installs all packages, build generates the Prisma client and
compiles TypeScript. The final image gets only `dist` and production
packages, so dev tools stay out of it. `migrate` uses the build stage,
because it needs the Prisma CLI.

The image is 160 MB compressed, about 600 MB unpacked. `prisma` and
`typescript` still end up in it: `@prisma/client` lists them as optional
peers, so npm counts them as production packages. Removing them by hand
would break on the next Prisma update, so I left them.

The app starts in about 250 ms.


## Template conventions

Chosen: I haven’t touched the skills, but below I’ve described which ones I would remove.

- wallet: `number` for money gives rounding errors. No row locks is
  unsafe with two replicas, and nginx pinning does not fix it. A 30 s
  cache shows old balances. I use NUMERIC, `SELECT ... FOR UPDATE` and
  no cache.

- architecture: microservices and CQRS for one query and three
  mutations is too much. One Nest app.

- docker: migrations in every replica race on start. `make` in the
  image and a 17s interval are not needed. Three-stage build and a
  one-off `migrate` service instead.

- nestjs-graphql: one `include` loads every transaction to count
  totals. I use DataLoader and SQL aggregates.

- prisma: the generated client is built in the image, not committed.
  Data as migrations and never editing applied ones: kept.


## What I delegated

Chosen: I wrote the code and made the decisions. Tools did the generated parts.

- Myself: every decision in this file and all code in `src/`, `prisma/`, 
the Dockerfile and compose. I typed the code in and ran it myself.

- Tools: the template gave the project skeleton, schema and seed data. 
Prisma generated the client and my migrations.

- How I checked: queries in psql against the data; the `user` query in 
Apollo Sandbox for Alice, Bob and Charlie (the README has the real output); 
10 parallel withdrawals against two app processes, with the balance never going below zero; 
`docker compose up` from a clean volume.