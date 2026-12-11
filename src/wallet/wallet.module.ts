import { Module } from '@nestjs/common';

import { DecimalScalar } from '../common/decimal.scalar.js';
import { AccountResolver } from './account.resolver.js';
import { UserResolver } from './user.resolver.js';
import { WalletService } from './wallet.service.js';
import { WalletResolver } from './wallet.resolver.js';

@Module({
  providers: [
    DecimalScalar,
    UserResolver,
    AccountResolver,
    WalletService,
    WalletResolver,
  ],
})
export class WalletModule {}
