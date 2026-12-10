import { Context, Parent, ResolveField, Resolver } from '@nestjs/graphql';

import { Prisma } from '../generated/prisma/client.js';
import { AccountModel } from './models/account.model.js';
import { TransactionModel } from './models/transaction.model.js';

import type { GqlContext } from './wallet.loaders.js';

@Resolver(() => AccountModel)
export class AccountResolver {
  @ResolveField(() => Prisma.Decimal)
  async balance(@Parent() account: AccountModel, @Context() ctx: GqlContext) {
    const totals = await ctx.loaders.totalsByAccount.load(account.id);

    return totals.balance;
  }

  @ResolveField(() => Prisma.Decimal)
  async available(@Parent() account: AccountModel, @Context() ctx: GqlContext) {
    const totals = await ctx.loaders.totalsByAccount.load(account.id);

    return totals.available;
  }

  @ResolveField(() => [TransactionModel])
  transactions(@Parent() account: AccountModel, @Context() ctx: GqlContext) {
    return ctx.loaders.transactionsByAccount.load(account.id);
  }
}
