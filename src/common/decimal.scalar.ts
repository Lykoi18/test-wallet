import { CustomScalar, Scalar } from '@nestjs/graphql';
import { Kind, ValueNode } from 'graphql';

import { Prisma } from '../generated/prisma/client.js';

// up to 16 integer digits and 2 decimals, no sign: "10", "10.5", "10.50"
const MONEY = /^\d{1,16}(\.\d{1,2})?$/;

const toDecimal = (value: unknown): Prisma.Decimal => {
  if (typeof value !== 'string' || !MONEY.test(value)) {
    throw new TypeError('Decimal must be a string like "10.50"');
  }
  return new Prisma.Decimal(value);
};

@Scalar('Decimal', () => Prisma.Decimal)
export class DecimalScalar implements CustomScalar<string, Prisma.Decimal> {
  description = 'Money amount as a string with two decimals';

  serialize = (value: unknown): string => {
    if (!Prisma.Decimal.isDecimal(value)) {
      throw new TypeError('Decimal expected');
    }

    return value.toFixed(2);
  };

  parseValue = (value: unknown): Prisma.Decimal => toDecimal(value);

  parseLiteral = (ast: ValueNode): Prisma.Decimal => {
    if (ast.kind !== Kind.STRING) {
      throw new TypeError('Decimal must be a string');
    }

    return toDecimal(ast.value);
  };
}
