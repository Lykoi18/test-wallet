import { Args, Mutation, Resolver } from '@nestjs/graphql';

import {
  DepositInput,
  TransferInput,
  WithdrawInput,
} from './models/mutation.inputs.js';
import { TransactionModel } from './models/transaction.model.js';
import { WalletService } from './wallet.service.js';

@Resolver()
export class WalletResolver {
  constructor(private readonly wallet: WalletService) {}

  @Mutation(() => TransactionModel)
  deposit(@Args('input') input: DepositInput) {
    return this.wallet.deposit(
      input.accountId,
      input.amount,
      input.idempotencyKey,
    );
  }

  @Mutation(() => TransactionModel)
  withdraw(@Args('input') input: WithdrawInput) {
    return this.wallet.withdraw(
      input.accountId,
      input.amount,
      input.idempotencyKey,
    );
  }

  @Mutation(() => TransactionModel)
  transfer(@Args('input') input: TransferInput) {
    return this.wallet.transfer(
      input.fromAccountId,
      input.toAccountId,
      input.amount,
      input.idempotencyKey,
    );
  }
}
