import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType('Account')
export class AccountModel {
  @Field(() => Int)
  id!: number;

  @Field()
  currency!: string;
}
