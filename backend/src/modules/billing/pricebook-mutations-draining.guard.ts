import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  getPricebookMutationsDrainingRetryAfterSeconds,
  isPricebookMutationsDrainingEnabled,
} from './pricebook-mutations-draining.config';
import { PricebookMutationsDrainingException } from './pricebook-mutations-draining.errors';
import { PRICEBOOK_MUTATION_ROUTE_KEY } from './pricebook-mutations-draining.decorator';

@Injectable()
export class PricebookMutationsDrainingGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isMutationRoute = this.reflector.getAllAndOverride<boolean>(PRICEBOOK_MUTATION_ROUTE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!isMutationRoute) {
      return true;
    }
    if (!isPricebookMutationsDrainingEnabled()) {
      return true;
    }
    throw new PricebookMutationsDrainingException(getPricebookMutationsDrainingRetryAfterSeconds());
  }
}