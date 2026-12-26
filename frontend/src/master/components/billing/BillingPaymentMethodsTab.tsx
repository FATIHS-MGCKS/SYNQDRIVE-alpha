import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../../lib/api';
import type { AdminOrgBillingRowDto, AdminPaymentMethodRowDto } from '../../types/admin-billing.types';
import { EmptyState, ErrorState, SkeletonCard } from '../../../components/patterns/states';
import {
  paymentMethodLabel,
  paymentMethodStatusLabel,
  paymentMethodStatusTone,
} from './admin-billing.utils';

interface BillingPaymentMethodsTabProps {
  organizations?: AdminOrgBillingRowDto[];
  /**
   * When set (including `[]`), skips `GET /admin/billing/payment-methods` so a parent
   * loader can hydrate org + PM data in one coordinated fetch (duplicate-query elimination).
   */
  paymentMethods?: AdminPaymentMethodRowDto[];
  /** Bumps internal refetch when payment methods are loaded inside this tab. */
  refreshToken?: number;
}

/** T4 / UR-003: single in-flight admin PM list per JS realm (Strict Mode + parallel mounts). */
let adminPaymentMethodsInflight: Promise<AdminPaymentMethodRowDto[]> | null = null;

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

export async function fetchAdminPaymentMethodsDeduped(
  signal?: AbortSignal,
): Promise<AdminPaymentMethodRowDto[]> {
  if (!adminPaymentMethodsInflight) {
    adminPaymentMethodsInflight = (api.billing.adminPaymentMethods() as Promise<AdminPaymentMethodRowDto[]>).finally(
      () => {
        adminPaymentMethodsInflight = null;
      },
    );
  }

  const res = await adminPaymentMethodsInflight;
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  return res;
}

export function buildAdminPaymentMethodRows(
  methods: AdminPaymentMethodRowDto[],
  organizations: AdminOrgBillingRowDto[],
): AdminPaymentMethodRowDto[] {
  const orgIdsWithMethod = new Set(methods.map((m) => m.organizationId));

  const missingOrgs = organizations
    .filter((o) => o.warnings.includes('PAYMENT_METHOD_MISSING'))
    .filter((o) => !orgIdsWithMethod.has(o.organization.id))
    .map((o) => ({
      id: `missing-${o.organization.id}`,
      organizationId: o.organization.id,
      organizationName: o.organization.companyName,
      hasPaymentMethod: false,
      type: 'NONE',
      brand: null,
      last4: null,
      expMonth: null,
      expYear: null,
      status: 'MISSING',
      isDefault: false,
      stripeCustomerId: null,
      warnings: ['PAYMENT_METHOD_MISSING'],
    })) as AdminPaymentMethodRowDto[];

  return [...methods, ...missingOrgs].sort((a, b) =>
    a.organizationName.localeCompare(b.organizationName),
  );
}

function useAdminPaymentMethodsQuery(enabled: boolean, refreshToken: number) {
  const [methods, setMethods] = useState<AdminPaymentMethodRowDto[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const requestId = ++requestIdRef.current;

    setLoading(true);
    setError(null);

    try {
      const res = await fetchAdminPaymentMethodsDeduped(controller.signal);
      if (requestId !== requestIdRef.current) return;
      setMethods(res);
    } catch (e) {
      if (isAbortError(e) || requestId !== requestIdRef.current) return;
      setError((e as Error).message);
      setMethods([]);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [enabled]);

  useEffect(() => {
    void reload();
    return () => {
      abortRef.current?.abort();
    };
  }, [reload, refreshToken]);

  return { methods, loading, error, reload };
}

export function BillingPaymentMethodsTab({
  organizations = [],
  paymentMethods: paymentMethodsProp,
  refreshToken = 0,
}: BillingPaymentMethodsTabProps) {
  const usesExternalMethods = paymentMethodsProp !== undefined;
  const query = useAdminPaymentMethodsQuery(!usesExternalMethods, refreshToken);

  const methods = usesExternalMethods ? paymentMethodsProp : query.methods;
  const loading = usesExternalMethods ? false : query.loading;
  const error = usesExternalMethods ? null : query.error;
  const load = query.reload;

  const rows = useMemo(
    () => buildAdminPaymentMethodRows(methods, organizations),
    [methods, organizations],
  );

  if (loading) return <SkeletonCard className="h-64" data-testid="master-payment-methods-loading" />;
  if (error) {
    return (
      <ErrorState
        title="Zahlungsmethoden nicht verfügbar"
        description={error}
        onRetry={() => void load()}
      />
    );
  }

  if (rows.length === 0) {
    return <EmptyState compact title="Keine Zahlungsmethoden-Daten" />;
  }

  return (
    <div
      className="overflow-x-auto rounded-xl border border-border/60"
      data-testid="master-payment-methods-table"
    >
      <table className="w-full min-w-[900px]">
        <thead>
          <tr className="bg-muted/40">
            {['Organisation', 'Vorhanden', 'Typ', 'Karte', 'Ablauf', 'Status', 'Stripe Customer'].map(
              (h) => (
                <th
                  key={h}
                  className="text-left px-3 py-2 text-[10px] font-semibold uppercase text-muted-foreground"
                >
                  {h}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-border/50 hover:bg-muted/20">
              <td className="px-3 py-2.5 text-xs font-semibold">{row.organizationName}</td>
              <td className="px-3 py-2.5 text-xs">{row.hasPaymentMethod ? 'Ja' : 'Nein'}</td>
              <td className="px-3 py-2.5 text-xs text-muted-foreground">
                {row.hasPaymentMethod ? paymentMethodLabel(row.type) : '—'}
              </td>
              <td className="px-3 py-2.5 text-xs">
                {row.brand && row.last4 ? `${row.brand} •••• ${row.last4}` : '—'}
              </td>
              <td className="px-3 py-2.5 text-xs text-muted-foreground">
                {row.expMonth && row.expYear
                  ? `${String(row.expMonth).padStart(2, '0')}/${row.expYear}`
                  : '—'}
              </td>
              <td className="px-3 py-2.5">
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${paymentMethodStatusTone(row.status)}`}
                >
                  {paymentMethodStatusLabel(row.status)}
                </span>
              </td>
              <td className="px-3 py-2.5 text-xs font-mono text-muted-foreground truncate max-w-[120px]">
                {row.stripeCustomerId ?? '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}