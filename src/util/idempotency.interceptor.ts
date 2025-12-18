import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  BadRequestException,
} from '@nestjs/common';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { DatabaseService } from '../database/database.service';
import { Request } from 'express';
import { validate as isValidUUID } from 'uuid';
import * as crypto from 'crypto';

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly db: DatabaseService) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<any>> {
    const request = context.switchToHttp().getRequest<Request>();
    const idempotencyKey = request.headers['x-idempotency-key'] as string;

    if (!idempotencyKey) {
      throw new BadRequestException('X-Idempotency-Key header is required');
    }

    if (!isValidUUID(idempotencyKey)) {
      throw new BadRequestException('X-Idempotency-Key must be a valid UUID');
    }

    const requestHash = this.hashRequest(request);

    const existingKey = await this.db.idempotencyKey.findUnique({
      where: { idempotency_key: idempotencyKey },
    });

    if (existingKey) {
      if (existingKey.request_hash !== requestHash) {
        throw new BadRequestException(
          'Idempotency key already used with different request parameters',
        );
      }

      return of(existingKey.response);
    }

    return next.handle().pipe(
      tap(async (response) => {
        await this.db.idempotencyKey.create({
          data: {
            idempotency_key: idempotencyKey,
            request_hash: requestHash,
            response: response,
            expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
          },
        });
      }),
    );
  }

  private hashRequest(request: Request): string {
    const payload = {
      method: request.method,
      url: request.url,
      body: request.body,
      params: request.params,
    };

    return crypto
      .createHash('sha256')
      .update(JSON.stringify(payload))
      .digest('hex');
  }
}
