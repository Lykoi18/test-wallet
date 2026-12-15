import {
  Args,
  Context,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';

import { PrismaService } from '../prisma/prisma.service.js';
import { AccountModel } from './models/account.model.js';
import { UserModel } from './models/user.model.js';
import { MonthlyStatModel } from './models/monthly-stat.model.js';

import type { GqlContext } from './wallet.loaders.js';

@Resolver(() => UserModel)
export class UserResolver {
  constructor(private readonly prisma: PrismaService) {}

  @Query(() => UserModel, { nullable: true })
  user(@Args('name') name: string) {
    return this.prisma.user.findFirst({
      where: { name },
      orderBy: { id: 'asc' },
    });
  }

  @Query(() => [UserModel])
  users() {
    return this.prisma.user.findMany({ orderBy: { id: 'asc' } });
  }

  @ResolveField(() => [AccountModel])
  accounts(@Parent() user: UserModel, @Context() ctx: GqlContext) {
    return ctx.loaders.accountsByUser.load(user.id);
  }

  @ResolveField(() => [MonthlyStatModel])
  monthlyStats(@Parent() user: UserModel, @Context() ctx: GqlContext) {
    return ctx.loaders.monthlyStatsByUser.load(user.id);
  }
}
