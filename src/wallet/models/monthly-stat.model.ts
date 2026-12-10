import { Field, Int, ObjectType } from '@nestjs/graphql';
import { Prisma } from '../../generated/prisma/client.js';

@ObjectType('MonthlyStat')
export class MonthlyStatModel {
  @Field()
  month!: string;

  @Field()
  currency!: string;

  @Field(() => Prisma.Decimal)
  income!: Prisma.Decimal;

  @Field(() => Prisma.Decimal)
  expense!: Prisma.Decimal;

  @Field(() => Int)
  count!: number;
}
