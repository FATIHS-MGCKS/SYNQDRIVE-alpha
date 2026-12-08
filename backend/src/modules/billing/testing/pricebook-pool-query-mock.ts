import { Pool, PoolClient } from 'pg';

type QueryFn = PoolClient['query'];

export function interceptPoolConnectQueries(
  handler: (context: {
    sql: string;
    args: unknown[];
    client: PoolClient;
    originalQuery: QueryFn;
  }) => Promise<unknown> | unknown,
) {
  const nativeConnect = Pool.prototype.connect as (
    this: Pool,
  ) => Promise<PoolClient>;
  return jest.spyOn(Pool.prototype, 'connect').mockImplementation(function (this: Pool) {
    return nativeConnect.call(this).then((client) => {
      const originalQuery = client.query.bind(client) as QueryFn;
      client.query = ((...args: unknown[]) =>
        handler({
          sql: String(args[0] ?? ''),
          args,
          client,
          originalQuery,
        })) as QueryFn;
      return client;
    });
  });
}