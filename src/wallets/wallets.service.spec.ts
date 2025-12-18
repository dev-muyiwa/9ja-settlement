import { Test, TestingModule } from '@nestjs/testing';
import { WalletsService } from './wallets.service';
import { DatabaseService } from '../database/database.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma, TransactionType } from '@prisma/client';

describe('WalletsService', () => {
  let service: WalletsService;
  let databaseService: DatabaseService;

  const mockDatabaseService = {
    wallet: {
      create: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
    },
    transaction: {
      create: jest.fn(),
      findMany: jest.fn(),
      aggregate: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WalletsService,
        {
          provide: DatabaseService,
          useValue: mockDatabaseService,
        },
      ],
    }).compile();

    service = module.get<WalletsService>(WalletsService);
    databaseService = module.get<DatabaseService>(DatabaseService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a wallet with initial funding of 100,000', async () => {
      const createWalletDto = { name: 'John Doe' };
      const mockWallet = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'John Doe',
        created_at: new Date(),
        updated_at: new Date(),
      };

      mockDatabaseService.$transaction.mockImplementation(async (callback) => {
        const mockTx = {
          wallet: {
            create: jest.fn().mockResolvedValue(mockWallet),
          },
          transaction: {
            create: jest.fn().mockResolvedValue({}),
          },
        };
        return callback(mockTx);
      });

      const result = await service.create(createWalletDto);

      expect(result).toEqual({
        id: mockWallet.id,
        name: mockWallet.name,
        created_at: mockWallet.created_at,
        updated_at: mockWallet.updated_at,
        balance: 100000,
      });
    });
  });

  describe('findAll', () => {
    it('should return paginated wallets without balance', async () => {
      const mockWallets = [
        {
          id: '123e4567-e89b-12d3-a456-426614174000',
          name: 'John Doe',
          created_at: new Date(),
          updated_at: new Date(),
        },
        {
          id: '223e4567-e89b-12d3-a456-426614174001',
          name: 'Jane Smith',
          created_at: new Date(),
          updated_at: new Date(),
        },
      ];

      mockDatabaseService.wallet.findMany.mockResolvedValue(mockWallets);
      mockDatabaseService.wallet.count.mockResolvedValue(50);

      const result = await service.findAll(1, 10);

      expect(result).toEqual({
        data: mockWallets,
        meta: {
          total: 50,
          page: 1,
          limit: 10,
          totalPages: 5,
        },
      });
      expect(mockDatabaseService.wallet.findMany).toHaveBeenCalledWith({
        skip: 0,
        take: 10,
        orderBy: {
          created_at: 'desc',
        },
      });
    });
  });

  describe('findOne', () => {
    it('should return wallet with balance and transactions', async () => {
      const walletId = '123e4567-e89b-12d3-a456-426614174000';
      const mockWallet = {
        id: walletId,
        name: 'John Doe',
        created_at: new Date(),
        updated_at: new Date(),
      };
      const mockTransactions = [
        {
          id: '1',
          wallet_id: walletId,
          type: TransactionType.credit,
          amount: 100000,
          created_at: new Date(),
        },
      ];
      const mockBalance = [{ balance: 100000 }];

      mockDatabaseService.wallet.findUnique.mockResolvedValue(mockWallet);
      mockDatabaseService.transaction.findMany.mockResolvedValue(
        mockTransactions,
      );
      mockDatabaseService.$queryRaw.mockResolvedValue(mockBalance);

      const result = await service.findOne(walletId);

      expect(result).toMatchObject({
        id: walletId,
        name: 'John Doe',
        balance: 100000,
        transactions: mockTransactions,
      });
    });

    it('should throw NotFoundException if wallet does not exist', async () => {
      const walletId = '123e4567-e89b-12d3-a456-426614174000';

      mockDatabaseService.wallet.findUnique.mockResolvedValue(null);
      mockDatabaseService.transaction.findMany.mockResolvedValue([]);
      mockDatabaseService.$queryRaw.mockResolvedValue([{ balance: 0 }]);

      await expect(service.findOne(walletId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('transfer', () => {
    const fromWalletId = '123e4567-e89b-12d3-a456-426614174000';
    const recipientId = '223e4567-e89b-12d3-a456-426614174001';
    const transferDto = {
      recipient_id: recipientId,
      amount: 1000,
      narration: 'Test transfer',
    };

    it('should successfully transfer funds between wallets', async () => {
      const mockFromWallet = [
        {
          id: fromWalletId,
          name: 'John Doe',
          created_at: new Date(),
          updated_at: new Date(),
          balance: 100000,
        },
      ];
      const mockRecipientWallet = [
        {
          id: recipientId,
          name: 'Jane Smith',
          created_at: new Date(),
          updated_at: new Date(),
          balance: 50000,
        },
      ];
      const mockDebitTransaction = {
        id: 'txn-1',
        wallet_id: fromWalletId,
        type: TransactionType.debit,
        amount: 1000,
        created_at: new Date(),
      };

      mockDatabaseService.$transaction.mockImplementation(async (callback) => {
        const mockTx = {
          $queryRaw: jest
            .fn()
            .mockResolvedValueOnce(mockFromWallet)
            .mockResolvedValueOnce(mockRecipientWallet),
          transaction: {
            create: jest
              .fn()
              .mockResolvedValueOnce(mockDebitTransaction)
              .mockResolvedValueOnce({}),
          },
        };
        return callback(mockTx);
      });

      const result = await service.transfer(fromWalletId, transferDto);

      expect(result).toMatchObject({
        transaction: mockDebitTransaction,
        balance: 99000,
      });
    });

    it('should throw BadRequestException if transferring to same wallet', async () => {
      const sameWalletDto = {
        recipient_id: fromWalletId,
        amount: 1000,
        narration: 'Test transfer',
      };

      await expect(
        service.transfer(fromWalletId, sameWalletDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException if source wallet not found', async () => {
      mockDatabaseService.$transaction.mockImplementation(async (callback) => {
        const mockTx = {
          $queryRaw: jest.fn().mockResolvedValueOnce([]), // Empty array for wallet not found
        };
        return callback(mockTx);
      });

      await expect(service.transfer(fromWalletId, transferDto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException if insufficient balance', async () => {
      const mockFromWallet = [
        {
          id: fromWalletId,
          name: 'John Doe',
          created_at: new Date(),
          updated_at: new Date(),
          balance: 500, // Less than transfer amount
        },
      ];
      const mockRecipientWallet = [
        {
          id: recipientId,
          name: 'Jane Smith',
          created_at: new Date(),
          updated_at: new Date(),
          balance: 50000,
        },
      ];

      mockDatabaseService.$transaction.mockImplementation(async (callback) => {
        const mockTx = {
          $queryRaw: jest
            .fn()
            .mockResolvedValueOnce(mockFromWallet)
            .mockResolvedValueOnce(mockRecipientWallet),
        };
        return callback(mockTx);
      });

      await expect(service.transfer(fromWalletId, transferDto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
