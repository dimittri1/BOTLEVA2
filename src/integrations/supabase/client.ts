import type { Database } from "./types";

type QueryFilter =
  | { operator: string; column: string; value: unknown }
  | { type: "or"; value: string }
  | { type: "match"; value: Record<string, unknown> };

type QueryOrder = {
  column: string;
  ascending: boolean;
};

type QueryResult<T> = {
  data: T;
  error: { message: string; context?: { status: number } } | null;
  count?: number | null;
};

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/+$/, "");
const STORAGE_PUBLIC_BASE = "/storage/public";
const POLL_INTERVAL_MS = 10000;

type ChannelSubscription = {
  name: string;
  listeners: Array<{
    config: Record<string, unknown>;
    callback: (payload: unknown) => void;
  }>;
  timer: number | null;
  statusCallback?: (status: string) => void;
};

const activeChannels = new Set<ChannelSubscription>();

function buildApiUrl(path: string) {
  return `${API_BASE_URL}${path}`;
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<QueryResult<T>> {
  try {
    const response = await fetch(buildApiUrl(path), init);
    const contentType = response.headers.get("content-type") || "";
    const payload = contentType.includes("application/json")
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const message =
        typeof payload === "string"
          ? payload
          : payload?.error?.message || payload?.error || "Erro de rede";
      return {
        data: null as T,
        error: {
          message,
          context: { status: response.status },
        },
        count: null,
      };
    }

    return {
      data: payload?.data ?? payload,
      error: payload?.error ?? null,
      count: payload?.count ?? null,
    };
  } catch (error: any) {
    return {
      data: null as T,
      error: { message: error?.message || "Erro de rede" },
      count: null,
    };
  }
}

function notifyTableListeners(table: string) {
  for (const channel of activeChannels) {
    for (const listener of channel.listeners) {
      if (listener.config.table === table) {
        listener.callback({
          eventType: listener.config.event || "UPDATE",
          table,
        });
      }
    }
  }
}

class BrowserQueryBuilder<T = any> implements PromiseLike<QueryResult<T>> {
  private table: string;
  private action: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private selectClause = "*";
  private options: Record<string, unknown> = {};
  private filters: QueryFilter[] = [];
  private orders: QueryOrder[] = [];
  private limitValue: number | null = null;
  private values: unknown = null;
  private returning = false;
  private singleMode: "single" | "maybeSingle" | null = null;
  private onConflict: string | null = null;

  constructor(table: string) {
    this.table = table;
  }

  select(select = "*", options: Record<string, unknown> = {}) {
    this.selectClause = select || "*";
    this.options = options;
    if (this.action !== "select") {
      this.returning = true;
    }
    return this;
  }

  insert(values: unknown) {
    this.action = "insert";
    this.values = values;
    return this;
  }

  update(values: unknown) {
    this.action = "update";
    this.values = values;
    return this;
  }

  delete() {
    this.action = "delete";
    return this;
  }

  upsert(values: unknown, options: { onConflict?: string } = {}) {
    this.action = "upsert";
    this.values = values;
    this.onConflict = options.onConflict || "id";
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters.push({ operator: "eq", column, value });
    return this;
  }

  neq(column: string, value: unknown) {
    this.filters.push({ operator: "neq", column, value });
    return this;
  }

  gt(column: string, value: unknown) {
    this.filters.push({ operator: "gt", column, value });
    return this;
  }

  gte(column: string, value: unknown) {
    this.filters.push({ operator: "gte", column, value });
    return this;
  }

  lt(column: string, value: unknown) {
    this.filters.push({ operator: "lt", column, value });
    return this;
  }

  lte(column: string, value: unknown) {
    this.filters.push({ operator: "lte", column, value });
    return this;
  }

  like(column: string, value: unknown) {
    this.filters.push({ operator: "like", column, value });
    return this;
  }

  ilike(column: string, value: unknown) {
    this.filters.push({ operator: "ilike", column, value });
    return this;
  }

  is(column: string, value: unknown) {
    this.filters.push({ operator: "is", column, value });
    return this;
  }

  in(column: string, value: unknown) {
    this.filters.push({ operator: "in", column, value });
    return this;
  }

  match(value: Record<string, unknown>) {
    this.filters.push({ type: "match", value });
    return this;
  }

  or(value: string) {
    this.filters.push({ type: "or", value });
    return this;
  }

  order(column: string, options: { ascending?: boolean } = {}) {
    this.orders.push({
      column,
      ascending: options.ascending !== false,
    });
    return this;
  }

  limit(value: number) {
    this.limitValue = value;
    return this;
  }

  single() {
    this.singleMode = "single";
    return this;
  }

  maybeSingle() {
    this.singleMode = "maybeSingle";
    return this;
  }

  private async execute(): Promise<QueryResult<T>> {
    const result = await apiRequest<any>("/db/query", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        table: this.table,
        action: this.action,
        select: this.selectClause,
        options: this.options,
        filters: this.filters,
        orders: this.orders,
        limit: this.limitValue,
        values: this.values,
        returning: this.returning,
        onConflict: this.onConflict,
      }),
    });

    if (result.error) {
      return result;
    }

    let data = result.data;
    if (this.singleMode === "single") {
      if (!Array.isArray(data) || data.length !== 1) {
        return {
          data: null as T,
          count: result.count ?? null,
          error: { message: "Esperava exatamente um registo" },
        };
      }
      data = data[0];
    }

    if (this.singleMode === "maybeSingle") {
      if (!Array.isArray(data) || data.length === 0) {
        data = null;
      } else if (data.length === 1) {
        data = data[0];
      } else {
        return {
          data: null as T,
          count: result.count ?? null,
          error: { message: "Esperava no máximo um registo" },
        };
      }
    }

    if (["insert", "update", "delete", "upsert"].includes(this.action)) {
      notifyTableListeners(this.table);
    }

    return {
      data,
      error: null,
      count: result.count ?? null,
    };
  }

  then<TResult1 = QueryResult<T>, TResult2 = never>(
    onfulfilled?:
      | ((value: QueryResult<T>) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?:
      | ((reason: any) => TResult2 | PromiseLike<TResult2>)
      | null,
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled ?? undefined, onrejected ?? undefined);
  }
}

class BrowserChannel {
  private subscription: ChannelSubscription;

  constructor(name: string) {
    this.subscription = {
      name,
      listeners: [],
      timer: null,
    };
  }

  on(
    _eventType: string,
    config: Record<string, unknown>,
    callback: (payload: unknown) => void,
  ) {
    this.subscription.listeners.push({ config, callback });
    return this;
  }

  subscribe(statusCallback?: (status: string) => void) {
    this.subscription.statusCallback = statusCallback;
    activeChannels.add(this.subscription);
    statusCallback?.("SUBSCRIBED");

    this.subscription.timer = window.setInterval(() => {
      for (const listener of this.subscription.listeners) {
        listener.callback({
          eventType: listener.config.event || "UPDATE",
          table: listener.config.table,
          filter: listener.config.filter,
        });
      }
    }, POLL_INTERVAL_MS);

    return this;
  }

  unsubscribe() {
    if (this.subscription.timer) {
      window.clearInterval(this.subscription.timer);
      this.subscription.timer = null;
    }
    activeChannels.delete(this.subscription);
  }
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}

export async function apiInvoke<T = any>(
  functionName: string,
  body?: unknown,
): Promise<QueryResult<T>> {
  const result = await apiRequest<T>(`/functions/${functionName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body ?? {}),
  });

  if (!result.error) {
    notifyTableListeners("chatbots");
    notifyTableListeners("logs_chatbot");
    notifyTableListeners("logs_n8n");
  }

  return result;
}

export const supabase = {
  from(table: keyof Database["public"]["Tables"] | string) {
    return new BrowserQueryBuilder(String(table));
  },
  rpc(functionName: string, args?: Record<string, unknown>) {
    return apiRequest(`/rpc/${functionName}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args ?? {}),
    });
  },
  functions: {
    invoke<T = any>(functionName: string, options?: { body?: unknown }) {
      return apiInvoke<T>(functionName, options?.body);
    },
  },
  storage: {
    from(bucket: string) {
      return {
        async upload(filePath: string, file: File, _options?: { upsert?: boolean }) {
          const formData = new FormData();
          formData.append("file", file);

          const response = await fetch(
            `${buildApiUrl(`/storage/upload/${bucket}`)}?path=${encodeURIComponent(filePath)}`,
            {
              method: "POST",
              body: formData,
            },
          );

          const payload = await response.json();
          return {
            data: payload?.data
              ? {
                  path: payload.data.path,
                  fullPath: payload.data.fullPath,
                }
              : null,
            error: payload?.error ?? null,
          };
        },
        getPublicUrl(filePath: string) {
          return {
            data: {
              publicUrl: `${STORAGE_PUBLIC_BASE}/${bucket}/${filePath}`,
            },
          };
        },
      };
    },
  },
  channel(name: string) {
    return new BrowserChannel(name);
  },
  removeChannel(channel: { unsubscribe: () => void }) {
    channel.unsubscribe();
  },
};
