import { Field, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { Prisma, TransactionStatus } from '../../generated/prisma/client.js';

registerEnumType(TransactionStatus, { name: 'TransactionStatus' });

@ObjectType('Transaction')
export class TransactionModel {
  @Field(() => Int)
  id!: number;

  @Field(() => Int, { nullable: true })
  accountFromId!: number | null;

  @Field(() => Int, { nullable: true })
  accountToId!: number | null;

  @Field(() => Prisma.Decimal)
  amount!: Prisma.Decimal;

  @Field(() => TransactionStatus)
  status!: TransactionStatus;

  @Field()
  createdAt!: Date;
}
