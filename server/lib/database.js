import pg from "pg";

const { Pool, types } = pg;

types.setTypeParser(20, (value) => (value === null ? null : Number(value)));
types.setTypeParser(1700, (value) => (value === null ? null : Number(value)));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
});

let metadataPromise = null;

function splitTopLevel(input) {
  const parts = [];
  let depth = 0;
  let current = "";

  for (const char of input) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;

    if (char === "," && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseSelect(select) {
  const normalized = (select || "*").trim();
  if (!normalized) return [{ type: "star" }];

  return splitTopLevel(normalized).map((item) => {
    if (item === "*") {
      return { type: "star" };
    }

    const relationMatch =
      /^(?<alias>[a-zA-Z0-9_]+):(?<table>[a-zA-Z0-9_]+)(?:!(?<constraint>[a-zA-Z0-9_]+))?\((?<fields>.*)\)$/s.exec(
        item,
      );

    if (relationMatch?.groups) {
      return {
        type: "relation",
        alias: relationMatch.groups.alias,
        table: relationMatch.groups.table,
        constraint: relationMatch.groups.constraint || null,
        fields: splitTopLevel(relationMatch.groups.fields).map((field) => field.trim()),
      };
    }

    return {
      type: "column",
      column: item.trim(),
    };
  });
}

async function loadMetadata() {
  const client = await pool.connect();

  try {
    const columnsResult = await client.query(`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
      ORDER BY table_name, ordinal_position
    `);

    const primaryKeysResult = await client.query(`
      SELECT kcu.table_name, kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
       AND tc.table_schema = kcu.table_schema
      WHERE tc.table_schema = 'public'
        AND tc.constraint_type = 'PRIMARY KEY'
    `);

    const foreignKeysResult = await client.query(`
      SELECT
        tc.constraint_name,
        kcu.table_name AS source_table,
        kcu.column_name AS source_column,
        ccu.table_name AS target_table,
        ccu.column_name AS target_column
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
       AND tc.table_schema = kcu.table_schema
      JOIN information_schema.constraint_column_usage ccu
        ON ccu.constraint_name = tc.constraint_name
       AND ccu.table_schema = tc.table_schema
      WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema = 'public'
        AND ccu.table_schema = 'public'
    `);

    const columnsByTable = new Map();
    for (const row of columnsResult.rows) {
      if (!columnsByTable.has(row.table_name)) {
        columnsByTable.set(row.table_name, new Set());
      }
      columnsByTable.get(row.table_name).add(row.column_name);
    }

    const primaryKeysByTable = new Map();
    for (const row of primaryKeysResult.rows) {
      primaryKeysByTable.set(row.table_name, row.column_name);
    }

    const foreignKeysByTable = new Map();
    for (const row of foreignKeysResult.rows) {
      if (!foreignKeysByTable.has(row.source_table)) {
        foreignKeysByTable.set(row.source_table, []);
      }
      foreignKeysByTable.get(row.source_table).push(row);
    }

    return {
      columnsByTable,
      foreignKeysByTable,
      primaryKeysByTable,
    };
  } finally {
    client.release();
  }
}

export async function getMetadata() {
  if (!metadataPromise) {
    metadataPromise = loadMetadata();
  }
  return metadataPromise;
}

function assertTable(metadata, table) {
  if (!metadata.columnsByTable.has(table)) {
    throw new Error(`Tabela não suportada: ${table}`);
  }
}

function assertColumn(metadata, table, column) {
  assertTable(metadata, table);
  if (!metadata.columnsByTable.get(table).has(column)) {
    throw new Error(`Coluna inválida: ${table}.${column}`);
  }
}

function buildWhereClause(metadata, table, filters = [], params = []) {
  const clauses = [];
  let index = params.length + 1;

  const addClause = (sql, value) => {
    clauses.push(sql.replaceAll("?", `$${index}`));
    params.push(value);
    index += 1;
  };

  const parseBasicValue = (value) => {
    if (value === "null") return null;
    if (value === "true") return true;
    if (value === "false") return false;
    return value;
  };

  const addSimpleFilter = ({ operator, column, value }) => {
    assertColumn(metadata, table, column);

    switch (operator) {
      case "eq":
        addClause(`b."${column}" = ?`, value);
        break;
      case "neq":
        addClause(`b."${column}" <> ?`, value);
        break;
      case "gt":
        addClause(`b."${column}" > ?`, value);
        break;
      case "gte":
        addClause(`b."${column}" >= ?`, value);
        break;
      case "lt":
        addClause(`b."${column}" < ?`, value);
        break;
      case "lte":
        addClause(`b."${column}" <= ?`, value);
        break;
      case "like":
        addClause(`b."${column}" LIKE ?`, value);
        break;
      case "ilike":
        addClause(`b."${column}" ILIKE ?`, value);
        break;
      case "is":
        if (value === null) {
          clauses.push(`b."${column}" IS NULL`);
        } else {
          addClause(`b."${column}" IS NOT DISTINCT FROM ?`, value);
        }
        break;
      case "in":
        addClause(`b."${column}" = ANY(?)`, value);
        break;
      default:
        throw new Error(`Operador não suportado: ${operator}`);
    }
  };

  for (const filter of filters) {
    if (filter.type === "or") {
      const orClauses = splitTopLevel(filter.value).map((item) => {
        const parts = item.split(".");
        const [column, operator, ...rest] = parts;
        const rawValue = rest.join(".");
        assertColumn(metadata, table, column);
        const parsedValue = parseBasicValue(rawValue);
        const placeholder = `$${index}`;
        index += 1;
        params.push(parsedValue);

        switch (operator) {
          case "eq":
            return `b."${column}" = ${placeholder}`;
          case "lt":
            return `b."${column}" < ${placeholder}`;
          case "lte":
            return `b."${column}" <= ${placeholder}`;
          case "gt":
            return `b."${column}" > ${placeholder}`;
          case "gte":
            return `b."${column}" >= ${placeholder}`;
          case "ilike":
            return `b."${column}" ILIKE ${placeholder}`;
          default:
            throw new Error(`Operador OR não suportado: ${operator}`);
        }
      });

      clauses.push(`(${orClauses.join(" OR ")})`);
      continue;
    }

    if (filter.type === "match") {
      for (const [column, value] of Object.entries(filter.value || {})) {
        addSimpleFilter({ operator: "eq", column, value });
      }
      continue;
    }

    addSimpleFilter(filter);
  }

  return {
    clause: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "",
    params,
  };
}

function buildRelationSelect(metadata, baseTable, relation, joins, selectedColumns) {
  const foreignKeys = metadata.foreignKeysByTable.get(baseTable) || [];
  const foreignKey = relation.constraint
    ? foreignKeys.find((item) => item.constraint_name === relation.constraint)
    : foreignKeys.find((item) => item.target_table === relation.table);

  if (!foreignKey) {
    throw new Error(`Relação não encontrada: ${baseTable} -> ${relation.table}`);
  }

  const joinAlias = `j_${relation.alias}`;
  if (!joins.some((join) => join.alias === joinAlias)) {
    joins.push({
      alias: joinAlias,
      table: relation.table,
      sourceColumn: foreignKey.source_column,
      targetColumn: foreignKey.target_column,
    });
  }

  for (const field of relation.fields) {
    assertColumn(metadata, relation.table, field);
  }

  const primaryColumn =
    metadata.primaryKeysByTable.get(relation.table) || foreignKey.target_column || "id";
  const jsonArgs = relation.fields
    .flatMap((field) => [`'${field}'`, `${joinAlias}."${field}"`])
    .join(", ");

  selectedColumns.push(
    `CASE WHEN ${joinAlias}."${primaryColumn}" IS NULL THEN NULL ELSE json_build_object(${jsonArgs}) END AS "${relation.alias}"`,
  );
}

export async function executeQuery(spec) {
  const metadata = await getMetadata();
  const table = spec.table;

  assertTable(metadata, table);

  if (spec.action === "select") {
    const parsedSelect = parseSelect(spec.select);
    const joins = [];
    const selectedColumns = [];

    for (const item of parsedSelect) {
      if (item.type === "star") {
        selectedColumns.push("b.*");
        continue;
      }

      if (item.type === "column") {
        assertColumn(metadata, table, item.column);
        selectedColumns.push(`b."${item.column}"`);
        continue;
      }

      buildRelationSelect(metadata, table, item, joins, selectedColumns);
    }

    if (!selectedColumns.length) {
      selectedColumns.push("b.*");
    }

    const where = buildWhereClause(metadata, table, spec.filters || []);
    const joinSql = joins
      .map(
        (join) =>
          `LEFT JOIN public."${join.table}" ${join.alias} ON b."${join.sourceColumn}" = ${join.alias}."${join.targetColumn}"`,
      )
      .join(" ");
    const orderSql = (spec.orders || [])
      .map((order) => {
        assertColumn(metadata, table, order.column);
        return `b."${order.column}" ${order.ascending === false ? "DESC" : "ASC"}`;
      })
      .join(", ");
    const limitSql = Number.isFinite(spec.limit) ? `LIMIT ${Number(spec.limit)}` : "";

    if (spec.options?.head && spec.options?.count === "exact") {
      const countResult = await pool.query(
        `SELECT COUNT(*)::int AS count FROM public."${table}" b ${joinSql} ${where.clause}`,
        where.params,
      );
      return { data: null, count: countResult.rows[0]?.count ?? 0 };
    }

    const sql = `
      SELECT ${selectedColumns.join(", ")}
      FROM public."${table}" b
      ${joinSql}
      ${where.clause}
      ${orderSql ? `ORDER BY ${orderSql}` : ""}
      ${limitSql}
    `;

    const result = await pool.query(sql, where.params);
    let count = null;

    if (spec.options?.count === "exact") {
      const countResult = await pool.query(
        `SELECT COUNT(*)::int AS count FROM public."${table}" b ${joinSql} ${where.clause}`,
        where.params,
      );
      count = countResult.rows[0]?.count ?? 0;
    }

    return { data: result.rows, count };
  }

  if (spec.action === "insert") {
    const rows = Array.isArray(spec.values) ? spec.values : [spec.values];
    if (!rows.length) {
      return { data: [], count: 0 };
    }

    const columns = [...new Set(rows.flatMap((row) => Object.keys(row || {})))];
    for (const column of columns) {
      assertColumn(metadata, table, column);
    }

    const params = [];
    const valueGroups = rows.map((row) => {
      const placeholders = columns.map((column) => {
        params.push(row[column] ?? null);
        return `$${params.length}`;
      });
      return `(${placeholders.join(", ")})`;
    });

    const returningSql = spec.returning ? "RETURNING *" : "";
    const sql = `
      INSERT INTO public."${table}" (${columns.map((column) => `"${column}"`).join(", ")})
      VALUES ${valueGroups.join(", ")}
      ${returningSql}
    `;

    const result = await pool.query(sql, params);
    return { data: spec.returning ? result.rows : null, count: null };
  }

  if (spec.action === "update") {
    const values = spec.values || {};
    const columns = Object.keys(values);
    if (!columns.length) {
      return { data: [], count: 0 };
    }

    for (const column of columns) {
      assertColumn(metadata, table, column);
    }

    const params = [];
    const setSql = columns.map((column) => {
      params.push(values[column]);
      return `"${column}" = $${params.length}`;
    });

    const where = buildWhereClause(metadata, table, spec.filters || [], params);
    const returningSql = spec.returning ? "RETURNING *" : "";
    const sql = `
      UPDATE public."${table}" b
      SET ${setSql.join(", ")}
      ${where.clause}
      ${returningSql}
    `;

    const result = await pool.query(sql, where.params);
    return { data: spec.returning ? result.rows : null, count: null };
  }

  if (spec.action === "delete") {
    const where = buildWhereClause(metadata, table, spec.filters || []);
    const returningSql = spec.returning ? "RETURNING *" : "";
    const sql = `
      DELETE FROM public."${table}" b
      ${where.clause}
      ${returningSql}
    `;

    const result = await pool.query(sql, where.params);
    return { data: spec.returning ? result.rows : null, count: null };
  }

  if (spec.action === "upsert") {
    const rows = Array.isArray(spec.values) ? spec.values : [spec.values];
    if (!rows.length) {
      return { data: [], count: 0 };
    }

    const columns = [...new Set(rows.flatMap((row) => Object.keys(row || {})))];
    for (const column of columns) {
      assertColumn(metadata, table, column);
    }

    const params = [];
    const valueGroups = rows.map((row) => {
      const placeholders = columns.map((column) => {
        params.push(row[column] ?? null);
        return `$${params.length}`;
      });
      return `(${placeholders.join(", ")})`;
    });

    const conflictColumns = splitTopLevel(spec.onConflict || "id").map((column) => column.trim());
    for (const column of conflictColumns) {
      assertColumn(metadata, table, column);
    }

    const updateColumns = columns.filter((column) => !conflictColumns.includes(column));
    const updateSql = updateColumns.length
      ? `DO UPDATE SET ${updateColumns
          .map((column) => `"${column}" = EXCLUDED."${column}"`)
          .join(", ")}`
      : "DO NOTHING";

    const returningSql = spec.returning ? "RETURNING *" : "";
    const sql = `
      INSERT INTO public."${table}" (${columns.map((column) => `"${column}"`).join(", ")})
      VALUES ${valueGroups.join(", ")}
      ON CONFLICT (${conflictColumns.map((column) => `"${column}"`).join(", ")})
      ${updateSql}
      ${returningSql}
    `;

    const result = await pool.query(sql, params);
    return { data: spec.returning ? result.rows : null, count: null };
  }

  throw new Error(`Ação não suportada: ${spec.action}`);
}

const rpcArgOrder = {
  set_current_user_id: ["user_uuid"],
  generate_recharge_code: [],
  aplicar_recarga: ["p_codigo", "p_chatbot_id", "p_usuario_id"],
  consumir_bbs: ["p_chatbot_id", "p_tokens_usados"],
  get_chatbot_logs: ["p_chatbot_id", "p_user_id", "p_start_date", "p_end_date", "p_limit"],
  get_chatbot_statistics: ["p_chatbot_id", "p_user_id", "p_start_date", "p_end_date"],
  admin_upsert_pacote: [
    "p_user_id",
    "p_nome",
    "p_bbs_incluidos",
    "p_preco_kz",
    "p_custo_por_bb",
    "p_tipo",
    "p_pacote_id",
    "p_ativo",
    "p_detalhes",
  ],
  save_chatbot: ["p_user_id", "p_chatbot_id", "p_payload"],
};

export async function callRpc(name, args = {}) {
  const orderedArgs = rpcArgOrder[name];

  if (!orderedArgs) {
    throw new Error(`RPC não suportada: ${name}`);
  }

  if (name === "set_current_user_id") {
    return { data: null, error: null };
  }

  const values = orderedArgs.map((argName) => (argName in args ? args[argName] : null));
  const placeholders = orderedArgs.map((_, index) => `$${index + 1}`).join(", ");
  const sql =
    name === "generate_recharge_code"
      ? `SELECT public.${name}() AS result`
      : `SELECT * FROM public.${name}(${placeholders})`;

  const result = await pool.query(sql, values);

  if (name === "generate_recharge_code") {
    return { data: result.rows[0]?.result ?? null, error: null };
  }

  if (name === "aplicar_recarga" || name === "consumir_bbs") {
    const firstValue = Object.values(result.rows[0] || {})[0] ?? null;
    return { data: firstValue, error: null };
  }

  if (name === "admin_upsert_pacote") {
    const firstValue = Object.values(result.rows[0] || {})[0] ?? null;
    return { data: firstValue, error: null };
  }

  return { data: result.rows, error: null };
}

export async function query(sql, params = []) {
  return pool.query(sql, params);
}

export async function closePool() {
  await pool.end();
}
