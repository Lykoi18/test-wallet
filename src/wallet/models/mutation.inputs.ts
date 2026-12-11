import { Field, InputType, Int } from '@nestjs/graphql';

import { Prisma } from '../../generated/prisma/client.js';

@InputType()
export class DepositInput {
  @Field(() => Int)
  accountId!: number;

  @Field(() => Prisma.Decimal)
  amount!: Prisma.Decimal;

  @Field({ nullable: true })
  idempotencyKey?: string;
}

@InputType()
export class WithdrawInput extends DepositInput {}

@InputType()
export class TransferInput {
  @Field(() => Int)
  fromAccountId!: number;

  @Field(() => Int)
  toAccountId!: number;

  @Field(() => Prisma.Decimal)
  amount!: Prisma.Decimal;

  @Field({ nullable: true })
  idempotencyKey?: string;
}
