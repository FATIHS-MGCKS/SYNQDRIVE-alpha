import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { Response } from 'express';
import { PricebookMutationsDrainingException } from './pricebook-mutations-draining.errors';

@Catch(PricebookMutationsDrainingException)
export class PricebookMutationsDrainingExceptionFilter implements ExceptionFilter {
  catch(exception: PricebookMutationsDrainingException, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    response.setHeader('Retry-After', String(exception.retryAfterSeconds));
    response.status(exception.getStatus()).json(exception.getResponse());
  }
}