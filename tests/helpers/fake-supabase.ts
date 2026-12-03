/**
 * Supabase istemcisinin zincirlenebilir sorgu kurucusunun asgari taklidi.
 * Her sorgu sonlandığında `respond` çağrılır; kayıtlı çağrılar testte incelenebilir.
 */
export type Call = {
  table: string;
  op: "select" | "insert" | "update" | "upsert" | "delete";
  payload?: unknown;
  filters: [string, string, unknown][];
  options?: unknown;
};
type Result = { data?: unknown; error?: unknown; count?: number | null };

export function fakeSupabase(respond: (call: Call) => Result = () => ({ data: [] })) {
  const calls: Call[] = [];
  const storageCalls: { bucket: string; op: string; arg: unknown }[] = [];
  let storageRespond: (op: string, arg: unknown) => Result = () => ({ data: [] });

  function builder(table: string) {
    const call: Call = { table, op: "select", filters: [] };
    const run = () => {
      calls.push(call);
      const r = respond(call);
      return Promise.resolve({ data: r.data ?? null, error: r.error ?? null, count: r.count ?? null });
    };
    const chain: Record<string, unknown> = {};
    const filter = (name: string) => (col: string, val?: unknown) => {
      call.filters.push([name, col, val]);
      return chain;
    };
    for (const f of ["eq", "neq", "not", "is", "lt", "lte", "gt", "gte", "in"]) chain[f] = filter(f);
    for (const f of ["order", "range", "limit"]) chain[f] = () => chain;
    chain.select = (_cols?: string, opts?: unknown) => {
      if (call.op === "select") call.options = opts;
      return chain;
    };
    for (const op of ["insert", "update", "upsert"] as const) {
      chain[op] = (payload: unknown, options?: unknown) => {
        call.op = op;
        call.payload = payload;
        call.options = options;
        return chain;
      };
    }
    chain.delete = () => {
      call.op = "delete";
      return chain;
    };
    chain.single = run;
    chain.maybeSingle = run;
    chain.then = (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) => run().then(ok, fail);
    return chain;
  }

  const client = {
    from: builder,
    // RPC çağrıları "rpc:<ad>" tablosu olarak kaydedilir
    rpc: (fn: string, args?: unknown) => {
      const call: Call = { table: `rpc:${fn}`, op: "select", payload: args, filters: [] };
      calls.push(call);
      const r = respond(call);
      return Promise.resolve({ data: r.data ?? null, error: r.error ?? null });
    },
    storage: {
      from: (bucket: string) => ({
        list: (prefix: string, opts: unknown) => {
          storageCalls.push({ bucket, op: "list", arg: { prefix, opts } });
          return Promise.resolve({ data: null, error: null, ...storageRespond("list", prefix) });
        },
        remove: (keys: string[]) => {
          storageCalls.push({ bucket, op: "remove", arg: keys });
          return Promise.resolve({ data: null, error: null, ...storageRespond("remove", keys) });
        },
      }),
    },
  };
  return {
    // Servisler gerçek istemci tipini bekler; test taklidi bilinçli olarak dönüştürülür
    supabase: client as never,
    calls,
    storageCalls,
    onStorage(fn: (op: string, arg: unknown) => Result) {
      storageRespond = fn;
    },
  };
}
