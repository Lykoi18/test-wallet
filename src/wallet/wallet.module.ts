import { Module } from '@nestjs/common';

import { DecimalScalar } from '../common/decimal.scalar.js';
import { AccountResolver } from './account.resolver.js';
import { UserResolver } from './user.resolver.js';

@Module({
  providers: [DecimalScalar, UserResolver, AccountResolver],
})
export class WalletModule {}
