import { Wallet as PrismaWallet, Transaction } from '@prisma/client';

export class Wallet implements PrismaWallet {
  id: string;
  name: string;
  created_at: Date;
  updated_at: Date;
}

export class WalletWithBalance extends Wallet {
  balance: number;

  constructor(wallet: PrismaWallet, balance: number) {
    super();
    this.id = wallet.id;
    this.name = wallet.name;
    this.created_at = wallet.created_at;
    this.updated_at = wallet.updated_at;
    this.balance = balance;
  }
}

export class WalletWithBalanceAndTransactions extends WalletWithBalance {
  transactions: Transaction[];
}
