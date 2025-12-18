import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateWalletDto } from './dto/create-wallet.dto';
import { TransferDto } from './dto/transfer.dto';
import { DatabaseService } from '../database/database.service';
import { Prisma, TransactionType } from '@prisma/client';
import {
  WalletWithBalance,
  WalletWithBalanceAndTransactions,
} from './entities/wallet.entity';

@Injectable()
export class WalletsService {
  constructor(private readonly db: DatabaseService) {}

  async create(createWalletDto: CreateWalletDto): Promise<WalletWithBalance> {
    const result = await this.db.$transaction(async (tx) => {
      const wallet = await tx.wallet.create({
        data: {
          name: createWalletDto.name,
        },
      });

      await tx.transaction.create({
        data: {
          wallet_id: wallet.id,
          type: TransactionType.credit,
          amount: new Prisma.Decimal(100000),
          related_wallet_id: null,
          reference: `FUND-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          narration: 'Initial wallet funding',
        },
      });

      return wallet;
    });

    return new WalletWithBalance(result, 100000);
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
  ): Promise<{
    data: any[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const skip = (page - 1) * limit;

    const [wallets, total] = await Promise.all([
      this.db.wallet.findMany({
        skip,
        take: limit,
        orderBy: {
          created_at: 'desc',
        },
      }),
      this.db.wallet.count(),
    ]);

    return {
      data: wallets,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<WalletWithBalanceAndTransactions> {
    const [wallet, transactions, balanceResult] = await Promise.all([
      this.db.wallet.findUnique({
        where: { id },
      }),
      this.db.transaction.findMany({
        where: { wallet_id: id },
        orderBy: { created_at: 'desc' },
        take: 20,
      }),
      this.db.$queryRaw<Array<{ balance: number }>>`
        SELECT
          CAST(
            COALESCE(
              SUM(CASE WHEN type = 'credit' THEN amount ELSE -amount END),
              0
            ) AS FLOAT
          ) as balance
        FROM transactions
        WHERE wallet_id = ${id}::uuid
      `,
    ]);

    if (!wallet) {
      throw new NotFoundException(`Wallet with ID ${id} not found`);
    }

    const balance = balanceResult[0]?.balance || 0;
    const walletWithBalance = new WalletWithBalance(wallet, balance);

    return Object.assign(walletWithBalance, {
      transactions,
    });
  }

  async transfer(from_wallet_id: string, transferDto: TransferDto) {
    const { recipient_id, amount, narration } = transferDto;

    if (from_wallet_id === recipient_id) {
      throw new BadRequestException('Cannot transfer to the same wallet');
    }

    return this.db.$transaction(
      async (tx) => {
        const [fromWalletData, recipientWalletData] = await Promise.all([
          tx.$queryRaw<
            Array<{
              id: string;
              name: string;
              created_at: Date;
              updated_at: Date;
              balance: number;
            }>
          >`
            SELECT
              w.id,
              w.name,
              w.created_at,
              w.updated_at,
              CAST(
                COALESCE(
                  SUM(CASE WHEN t.type = 'credit' THEN t.amount ELSE -t.amount END),
                  0
                ) AS FLOAT
              ) AS balance
            FROM wallets w
            LEFT JOIN transactions t ON w.id = t.wallet_id
            WHERE w.id = ${from_wallet_id}::uuid
            GROUP BY w.id, w.name, w.created_at, w.updated_at
          `,
          tx.$queryRaw<
            Array<{
              id: string;
              name: string;
              created_at: Date;
              updated_at: Date;
              balance: number;
            }>
          >`
            SELECT
              w.id,
              w.name,
              w.created_at,
              w.updated_at,
              CAST(
                COALESCE(
                  SUM(CASE WHEN t.type = 'credit' THEN t.amount ELSE -t.amount END),
                  0
                ) AS FLOAT
              ) AS balance
            FROM wallets w
            LEFT JOIN transactions t ON w.id = t.wallet_id
            WHERE w.id = ${recipient_id}::uuid
            GROUP BY w.id, w.name, w.created_at, w.updated_at
          `,
        ]);

        if (!fromWalletData || fromWalletData.length === 0) {
          throw new NotFoundException(
            `Source wallet with ID ${from_wallet_id} not found`,
          );
        }

        if (!recipientWalletData || recipientWalletData.length === 0) {
          throw new NotFoundException(
            `Destination wallet with ID ${recipient_id} not found`,
          );
        }

        const fromWallet = fromWalletData[0];
        const recipientWallet = recipientWalletData[0];
        const currentBalance = fromWallet.balance;

        if (currentBalance < amount) {
          throw new BadRequestException(
            `Insufficient balance. Current balance: ${currentBalance}, Transfer amount: ${amount}`,
          );
        }

        const reference = `TXN-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

        const debitTransaction = await tx.transaction.create({
          data: {
            wallet_id: fromWallet.id,
            type: TransactionType.debit,
            amount: new Prisma.Decimal(amount),
            related_wallet_id: recipientWallet.id,
            reference: reference,
            narration: narration,
          },
        });

        await tx.transaction.create({
          data: {
            wallet_id: recipientWallet.id,
            type: TransactionType.credit,
            amount: new Prisma.Decimal(amount),
            related_wallet_id: fromWallet.id,
            reference: reference,
            narration: narration,
          },
        });

        const newBalance = currentBalance - amount;

        return {
          transaction: debitTransaction,
          balance: newBalance,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  }
}
