import DataLoader from 'dataloader';

import { Account, Prisma, Transaction } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MonthlyStatModel } from './models/monthly-stat.model.js';
import { AccountTotals, getAccountTotals } from './account-totals.js';

type StatsRow = {
  userId: number;
  month: string;
  currency: string;
  income: string;
  expense: string;
  count: number;
};

export const createLoaders = (prisma: PrismaService) => ({
  accountsByUser: new DataLoader<number, Account[]>(async (userIds) => {
    const accounts = await prisma.account.findMany({
      where: { userId: { in: [...userIds] } },
      orderBy: { id: 'asc' },
    });

    return userIds.map((id) => accounts.filter((a) => a.userId === id));
  }),

  totalsByAccount: new DataLoader<number, AccountTotals>(async (accountIds) => {
    const totals = await getAccountTotals(prisma, [...accountIds]);
    const zero = new Prisma.Decimal(0);

    return accountIds.map(
      (id) => totals.get(id) ?? { balance: zero, available: zero },
    );
  }),

  transactionsByAccount: new DataLoader<number, Transaction[]>(
    async (accountIds) => {
      const ids = [...accountIds];
      const txs = await prisma.transaction.findMany({
        where: {
          OR: [{ accountFromId: { in: ids } }, { accountToId: { in: ids } }],
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });

      return ids.map((id) =>
        txs.filter((t) => t.accountFromId === id || t.accountToId === id),
      );
    },
  ),

  monthlyStatsByUser: new DataLoader<number, MonthlyStatModel[]>(
    async (userIds) => {
      const ids = [...userIds];

      const rows = await prisma.$queryRaw<StatsRow[]>`
      SELECT acc.user_id AS "userId",
        to_char(date_trunc('month', t.created_at AT TIME ZONE 'UTC'), 'YYYY-MM') AS month,
        acc.currency,
        COALESCE(SUM(t.amount) FILTER (WHERE t.account_to = acc.id), 0)::text AS income,
        COALESCE(SUM(t.amount) FILTER (WHERE t.account_from = acc.id), 0)::text AS expense,
        COUNT(*)::int AS count
      FROM accounts acc
      JOIN transactions t ON t.account_from = acc.id OR t.account_to = acc.id
      LEFT JOIN accounts other ON other.id =
        CASE WHEN t.account_from = acc.id THEN t.account_to ELSE t.account_from END
      WHERE acc.user_id = ANY(${ids}::int[])
        AND t.status = 'COMPLETED'
        AND other.user_id IS DISTINCT FROM acc.user_id
      GROUP BY acc.user_id, month, acc.currency
      ORDER BY month, acc.currency
    `;

      return ids.map((id) =>
        rows
          .filter((row) => row.userId === id)
          .map((row) => ({
            month: row.month,
            currency: row.currency,
            income: new Prisma.Decimal(row.income),
            expense: new Prisma.Decimal(row.expense),
            count: row.count,
          })),
      );
    },
  ),
});

export type Loaders = ReturnType<typeof createLoaders>;
export type GqlContext = { loaders: Loaders };
