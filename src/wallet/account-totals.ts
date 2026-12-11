import { Prisma } from '../generated/prisma/client.js';

export type AccountTotals = {
  balance: Prisma.Decimal;
  available: Prisma.Decimal;
};

type TotalsRow = {
  id: number;
  balance: string;
  held: string;
};

type Db = Pick<Prisma.TransactionClient, '$queryRaw'>;

export const getAccountTotals = async (
  db: Db,
  ids: number[],
): Promise<Map<number, AccountTotals>> => {
  const rows = await db.$queryRaw<TotalsRow[]>`
    SELECT a.id,
      (COALESCE(SUM(t.amount) FILTER (WHERE t.status = 'COMPLETED' AND t.account_to = a.id), 0)
       - COALESCE(SUM(t.amount) FILTER (WHERE t.status = 'COMPLETED' AND t.account_from = a.id), 0)
      )::text AS balance,
      COALESCE(SUM(t.amount) FILTER (
        WHERE t.status = 'HELD' AND t.account_from = a.id
          AND NOT EXISTS (SELECT 1 FROM transactions c WHERE c.parent_id = t.id)
      ), 0)::text AS held
    FROM accounts a
    LEFT JOIN transactions t ON t.account_from = a.id OR t.account_to = a.id
    WHERE a.id = ANY(${ids}::int[])
    GROUP BY a.id
  `;

  return new Map(
    rows.map((row) => {
      const balance = new Prisma.Decimal(row.balance);
      const held = new Prisma.Decimal(row.held);

      return [row.id, { balance, available: balance.minus(held) }];
    }),
  );
};
