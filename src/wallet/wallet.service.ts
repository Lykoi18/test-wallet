import { Injectable } from '@nestjs/common';

import { Prisma, Transaction } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { getAccountTotals } from './account-totals.js';
import { walletError } from './wallet.errors.js';

type Move = {
  fromId: number | null;
  toId: number | null;
  amount: Prisma.Decimal;
  idempotencyKey?: string;
};

type LockedAccount = { id: number; currency: string };

@Injectable()
export class WalletService {
  constructor(private readonly prisma: PrismaService) {}

  deposit = (
    accountId: number,
    amount: Prisma.Decimal,
    idempotencyKey?: string,
  ) => this.move({ fromId: null, toId: accountId, amount, idempotencyKey });

  withdraw = (
    accountId: number,
    amount: Prisma.Decimal,
    idempotencyKey?: string,
  ) => this.move({ fromId: accountId, toId: null, amount, idempotencyKey });

  transfer = (
    fromId: number,
    toId: number,
    amount: Prisma.Decimal,
    idempotencyKey?: string,
  ) => {
    if (fromId === toId) {
      throw walletError('SAME_ACCOUNT', 'Cannot transfer to the same account');
    }

    return this.move({ fromId, toId, amount, idempotencyKey });
  };

  private move = async (move: Move): Promise<Transaction> => {
    if (move.amount.lte(0)) {
      throw walletError('INVALID_AMOUNT', 'Amount must be greater than 0');
    }

    try {
      return await this.prisma.$transaction((tx) => this.moveInTx(tx, move));
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw walletError(
          'IDEMPOTENCY_CONFLICT',
          'Idempotency key is already used',
        );
      }

      throw e;
    }
  };

  private moveInTx = async (
    tx: Prisma.TransactionClient,
    { fromId, toId, amount, idempotencyKey }: Move,
  ): Promise<Transaction> => {
    const ids = [fromId, toId].filter((id): id is number => id !== null);

    const accounts = await tx.$queryRaw<LockedAccount[]>`
      SELECT id, currency FROM accounts
      WHERE id = ANY(${ids}::int[])
      ORDER BY id
      FOR UPDATE
    `;

    if (accounts.length !== ids.length) {
      throw walletError('ACCOUNT_NOT_FOUND', 'Account not found');
    }

    if (idempotencyKey) {
      const existing = await tx.transaction.findUnique({
        where: { idempotencyKey },
      });

      if (existing) {
        const same =
          existing.accountFromId === fromId &&
          existing.accountToId === toId &&
          existing.amount.equals(amount);

        if (!same) {
          throw walletError(
            'IDEMPOTENCY_CONFLICT',
            'Idempotency key is already used',
          );
        }

        return existing;
      }
    }

    if (
      accounts.length === 2 &&
      accounts[0].currency !== accounts[1].currency
    ) {
      throw walletError(
        'CURRENCY_MISMATCH',
        'Accounts have different currencies',
      );
    }

    if (fromId !== null) {
      const totals = await getAccountTotals(tx, [fromId]);
      const available = totals.get(fromId)?.available;

      if (!available || available.lt(amount)) {
        throw walletError('INSUFFICIENT_FUNDS', 'Not enough available funds');
      }
    }

    return tx.transaction.create({
      data: {
        accountFromId: fromId,
        accountToId: toId,
        amount,
        status: 'COMPLETED',
        idempotencyKey,
      },
    });
  };
}
