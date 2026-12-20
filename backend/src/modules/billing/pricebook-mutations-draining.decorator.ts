import { SetMetadata } from '@nestjs/common';

export const PRICEBOOK_MUTATION_ROUTE_KEY = 'pricebookMutationRoute';

/** Marks an HTTP handler as a pricebook mutation route subject to CUTOVER-503 draining. */
export const PricebookMutationRoute = () => SetMetadata(PRICEBOOK_MUTATION_ROUTE_KEY, true);