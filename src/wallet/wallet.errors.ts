import { GraphQLError } from 'graphql';

export type WalletErrorCode =
  | 'INVALID_AMOUNT'
  | 'ACCOUNT_NOT_FOUND'
  | 'SAME_ACCOUNT'
  | 'CURRENCY_MISMATCH'
  | 'INSUFFICIENT_FUNDS'
  | 'IDEMPOTENCY_CONFLICT';

export const walletError = (code: WalletErrorCode, message: string) =>
  new GraphQLError(message, { extensions: { code } });
