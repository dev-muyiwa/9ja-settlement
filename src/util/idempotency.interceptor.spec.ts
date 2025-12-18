import { Test, TestingModule } from '@nestjs/testing';
import { IdempotencyInterceptor } from './idempotency.interceptor';
import { DatabaseService } from '../database/database.service';
import {
  BadRequestException,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { of } from 'rxjs';
import * as crypto from 'crypto';

describe('IdempotencyInterceptor', () => {
  let interceptor: IdempotencyInterceptor;
  let databaseService: DatabaseService;

  const mockDatabaseService = {
    idempotencyKey: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IdempotencyInterceptor,
        {
          provide: DatabaseService,
          useValue: mockDatabaseService,
        },
      ],
    }).compile();

    interceptor = module.get<IdempotencyInterceptor>(IdempotencyInterceptor);
    databaseService = module.get<DatabaseService>(DatabaseService);

    jest.clearAllMocks();
  });

  const createMockExecutionContext = (
    headers: any,
    body: any = {},
  ): ExecutionContext => {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          headers,
          body,
          method: 'POST',
          url: '/wallets/123/transfer',
          params: { id: '123' },
        }),
      }),
    } as ExecutionContext;
  };

  const createMockCallHandler = (response: any): CallHandler => {
    return {
      handle: () => of(response),
    } as CallHandler;
  };

  const calculateRequestHash = (
    method: string,
    url: string,
    body: any,
    params: any,
  ): string => {
    const payload = { method, url, body, params };
    return crypto
      .createHash('sha256')
      .update(JSON.stringify(payload))
      .digest('hex');
  };

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  describe('intercept', () => {
    const validUUID = '550e8400-e29b-41d4-a716-446655440000';

    it('should throw BadRequestException if idempotency key is missing', async () => {
      const context = createMockExecutionContext({});
      const next = createMockCallHandler({});

      await expect(interceptor.intercept(context, next)).rejects.toThrow(
        BadRequestException,
      );
      await expect(interceptor.intercept(context, next)).rejects.toThrow(
        'X-Idempotency-Key header is required',
      );
    });

    it('should throw BadRequestException if idempotency key is not a valid UUID', async () => {
      const context = createMockExecutionContext({
        'x-idempotency-key': 'invalid-uuid',
      });
      const next = createMockCallHandler({});

      await expect(interceptor.intercept(context, next)).rejects.toThrow(
        BadRequestException,
      );
      await expect(interceptor.intercept(context, next)).rejects.toThrow(
        'X-Idempotency-Key must be a valid UUID',
      );
    });

    it('should return cached response if idempotency key exists with same request', async () => {
      const cachedResponse = {
        success: true,
        data: { transaction: { id: 'txn-1' }, balance: 99000 },
        message: 'Transfer completed successfully',
      };

      const requestBody = {
        recipient_id: 'recipient-123',
        amount: 1000,
        narration: 'Test',
      };
      const context = createMockExecutionContext(
        { 'x-idempotency-key': validUUID },
        requestBody,
      );
      const next = createMockCallHandler({});

      const requestHash = calculateRequestHash(
        'POST',
        '/wallets/123/transfer',
        requestBody,
        { id: '123' },
      );

      mockDatabaseService.idempotencyKey.findUnique.mockResolvedValue({
        id: '1',
        idempotency_key: validUUID,
        request_hash: requestHash,
        response: cachedResponse,
        created_at: new Date(),
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      const result = await interceptor.intercept(context, next);
      const response = await new Promise((resolve) => {
        result.subscribe((value) => resolve(value));
      });

      expect(response).toEqual(cachedResponse);
      expect(
        mockDatabaseService.idempotencyKey.findUnique,
      ).toHaveBeenCalledWith({
        where: { idempotency_key: validUUID },
      });
    });

    it('should throw BadRequestException if idempotency key exists with different request', async () => {
      const context = createMockExecutionContext(
        { 'x-idempotency-key': validUUID },
        {
          recipient_id: 'different-recipient',
          amount: 2000,
          narration: 'Different',
        },
      );
      const next = createMockCallHandler({});

      mockDatabaseService.idempotencyKey.findUnique.mockResolvedValue({
        id: '1',
        idempotency_key: validUUID,
        request_hash: 'different-hash',
        response: {},
        created_at: new Date(),
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      await expect(interceptor.intercept(context, next)).rejects.toThrow(
        BadRequestException,
      );
      await expect(interceptor.intercept(context, next)).rejects.toThrow(
        'Idempotency key already used with different request parameters',
      );
    });

    it('should process request and store response if idempotency key is new', async () => {
      const responseData = {
        success: true,
        data: { transaction: { id: 'txn-1' }, balance: 99000 },
        message: 'Transfer completed successfully',
      };

      const context = createMockExecutionContext(
        { 'x-idempotency-key': validUUID },
        { recipient_id: 'recipient-123', amount: 1000, narration: 'Test' },
      );
      const next = createMockCallHandler(responseData);

      mockDatabaseService.idempotencyKey.findUnique.mockResolvedValue(null);
      mockDatabaseService.idempotencyKey.create.mockResolvedValue({});

      const result = await interceptor.intercept(context, next);
      const response = await new Promise((resolve) => {
        result.subscribe((value) => resolve(value));
      });

      expect(response).toEqual(responseData);
      expect(
        mockDatabaseService.idempotencyKey.findUnique,
      ).toHaveBeenCalledWith({
        where: { idempotency_key: validUUID },
      });

      // Wait a bit for the tap to execute
      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(mockDatabaseService.idempotencyKey.create).toHaveBeenCalled();
    });
  });
});
