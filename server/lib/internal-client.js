import { callRpc, executeQuery } from "./database.js";

class InternalQueryBuilder {
  constructor(table) {
    this.table = table;
    this.action = "select";
    this.selectClause = "*";
    this.options = {};
    this.filters = [];
    this.orders = [];
    this.limitValue = null;
    this.values = null;
    this.returning = false;
    this.singleMode = null;
    this.onConflict = null;
  }

  select(select = "*", options = {}) {
    this.selectClause = select || "*";
    this.options = options;
    if (this.action !== "select") {
      this.returning = true;
    }
    return this;
  }

  insert(values) {
    this.action = "insert";
    this.values = values;
    return this;
  }

  update(values) {
    this.action = "update";
    this.values = values;
    return this;
  }

  delete() {
    this.action = "delete";
    return this;
  }

  upsert(values, options = {}) {
    this.action = "upsert";
    this.values = values;
    this.onConflict = options.onConflict || "id";
    return this;
  }

  eq(column, value) {
    this.filters.push({ operator: "eq", column, value });
    return this;
  }

  neq(column, value) {
    this.filters.push({ operator: "neq", column, value });
    return this;
  }

  gt(column, value) {
    this.filters.push({ operator: "gt", column, value });
    return this;
  }

  gte(column, value) {
    this.filters.push({ operator: "gte", column, value });
    return this;
  }

  lt(column, value) {
    this.filters.push({ operator: "lt", column, value });
    return this;
  }

  lte(column, value) {
    this.filters.push({ operator: "lte", column, value });
    return this;
  }

  like(column, value) {
    this.filters.push({ operator: "like", column, value });
    return this;
  }

  ilike(column, value) {
    this.filters.push({ operator: "ilike", column, value });
    return this;
  }

  is(column, value) {
    this.filters.push({ operator: "is", column, value });
    return this;
  }

  in(column, value) {
    this.filters.push({ operator: "in", column, value });
    return this;
  }

  match(value) {
    this.filters.push({ type: "match", value });
    return this;
  }

  or(value) {
    this.filters.push({ type: "or", value });
    return this;
  }

  order(column, options = {}) {
    this.orders.push({
      column,
      ascending: options.ascending !== false,
    });
    return this;
  }

  limit(value) {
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

  async execute() {
    try {
      const result = await executeQuery({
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
      });

      let data = result.data;
      if (this.singleMode === "single") {
        if (!data || data.length !== 1) {
          return {
            data: null,
            count: result.count ?? null,
            error: { message: "Esperava exatamente um registo" },
          };
        }
        data = data[0];
      }

      if (this.singleMode === "maybeSingle") {
        if (!data || data.length === 0) {
          data = null;
        } else if (data.length === 1) {
          data = data[0];
        } else {
          return {
            data: null,
            count: result.count ?? null,
            error: { message: "Esperava no máximo um registo" },
          };
        }
      }

      return {
        data,
        count: result.count ?? null,
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        count: null,
        error: { message: error.message || "Erro interno" },
      };
    }
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

export function createInternalClient() {
  return {
    from(table) {
      return new InternalQueryBuilder(table);
    },
    rpc(name, args) {
      return callRpc(name, args);
    },
  };
}
