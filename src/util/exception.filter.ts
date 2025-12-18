import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { error } from './response';
import { ValidationError } from 'class-validator';
import { BaseExceptionFilter } from '@nestjs/core';

@Catch()
export class GlobalExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'internal server error';
    let errors = null;

    // Log the exception with full details
    if (exception instanceof Error) {
      this.logger.error(
        `Exception caught: ${exception.name} - ${exception.message}`,
        {
          stack: exception.stack,
          url: request?.url,
          method: request?.method,
          userAgent: request?.get('User-Agent'),
          ip: request?.ip,
          body: request?.body,
          params: request?.params,
          query: request?.query,
        },
      );
    } else {
      this.logger.error(
        `Exception caught: ${exception?.constructor?.name || 'Unknown'}`,
        {
          exception: String(exception),
          url: request?.url,
          method: request?.method,
          userAgent: request?.get('User-Agent'),
          ip: request?.ip,
          body: request?.body,
          params: request?.params,
          query: request?.query,
        },
      );
    }

    if (exception instanceof HttpException) {
      const formatValidationErrors = (errors: any[]): any[] => {
        return errors.map((err) => {
          const messages = err.constraints
            ? Object.values(err.constraints)
            : [];
          return {
            field: err.property,
            messages,
          };
        });
      };
      status = exception.getStatus();
      const exceptionResponse: any = exception.getResponse();

      if (status !== HttpStatus.INTERNAL_SERVER_ERROR) {
        if (
          status === HttpStatus.BAD_REQUEST &&
          Array.isArray(exceptionResponse.message)
        ) {
          message = 'validation errors';
          errors = formatValidationErrors(exceptionResponse.message);
          this.logger.warn(`Validation error: ${JSON.stringify(errors)}`);
        } else {
          message =
            exceptionResponse.message ||
            exception.message ||
            'an error occurred';
          this.logger.warn(`HTTP Exception: ${message} (Status: ${status})`);
        }
      }
    }

    const errorResponse = error(message, errors);

    response.status(status).json(errorResponse);
  }
}
