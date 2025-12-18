import { Test, TestingModule } from '@nestjs/testing';
import { WalletsController } from './wallets.controller';
import { WalletsService } from './wallets.service';
import { IdempotencyInterceptor } from '../util/idempotency.interceptor';
import { DatabaseService } from '../database/database.service';

describe('WalletsController', () => {
  let controller: WalletsController;
  let service: WalletsService;

  const mockWalletsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    transfer: jest.fn(),
  };

  const mockDatabaseService = {
    idempotencyKey: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WalletsController],
      providers: [
        {
          provide: WalletsService,
          useValue: mockWalletsService,
        },
        IdempotencyInterceptor,
        {
          provide: DatabaseService,
          useValue: mockDatabaseService,
        },
      ],
    }).compile();

    controller = module.get<WalletsController>(WalletsController);
    service = module.get<WalletsService>(WalletsService);

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a wallet and return success response', async () => {
      const createWalletDto = { name: 'John Doe' };
      const mockWallet = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        name: 'John Doe',
        created_at: new Date(),
        updated_at: new Date(),
        balance: 100000,
      };

      mockWalletsService.create.mockResolvedValue(mockWallet);

      const result = await controller.create(createWalletDto);

      expect(result).toEqual({
        success: true,
        data: mockWallet,
        message: 'Wallet created successfully',
      });
      expect(service.create).toHaveBeenCalledWith(createWalletDto);
    });
  });

  describe('findAll', () => {
    it('should return paginated wallets with success response', async () => {
      const mockResponse = {
        data: [
          {
            id: '123e4567-e89b-12d3-a456-426614174000',
            name: 'John Doe',
            created_at: new Date(),
            updated_at: new Date(),
          },
        ],
        meta: {
          total: 50,
          page: 1,
          limit: 10,
          totalPages: 5,
        },
      };

      mockWalletsService.findAll.mockResolvedValue(mockResponse);

      const result = await controller.findAll(1, 10);

      expect(result).toEqual({
        success: true,
        data: mockResponse.data,
        message: 'Wallets retrieved successfully',
        meta: mockResponse.meta,
      });
      expect(service.findAll).toHaveBeenCalledWith(1, 10);
    });
  });

  describe('findOne', () => {
    it('should return a wallet with balance and transactions', async () => {
      const walletId = '123e4567-e89b-12d3-a456-426614174000';
      const mockWallet = {
        id: walletId,
        name: 'John Doe',
        created_at: new Date(),
        updated_at: new Date(),
        balance: 100000,
        transactions: [],
      };

      mockWalletsService.findOne.mockResolvedValue(mockWallet);

      const result = await controller.findOne(walletId);

      expect(result).toEqual({
        success: true,
        data: mockWallet,
        message: 'Wallet retrieved successfully',
      });
      expect(service.findOne).toHaveBeenCalledWith(walletId);
    });
  });

  describe('transfer', () => {
    it('should transfer funds and return success response', async () => {
      const fromWalletId = '123e4567-e89b-12d3-a456-426614174000';
      const transferDto = {
        recipient_id: '223e4567-e89b-12d3-a456-426614174001',
        amount: 1000,
        narration: 'Test transfer',
      };
      const mockTransferResult = {
        transaction: {
          id: 'txn-1',
          wallet_id: fromWalletId,
          type: 'debit',
          amount: 1000,
          created_at: new Date(),
        },
        balance: 99000,
      };

      mockWalletsService.transfer.mockResolvedValue(mockTransferResult);

      const result = await controller.transfer(fromWalletId, transferDto);

      expect(result).toEqual({
        success: true,
        data: mockTransferResult,
        message: 'Transfer completed successfully',
      });
      expect(service.transfer).toHaveBeenCalledWith(fromWalletId, transferDto);
    });
  });
});
