import { and, asc, count, desc, eq, gt, gte, inArray, isNotNull, isNull, lt, lte, sql } from "drizzle-orm";
import { getTableColumns } from "drizzle-orm";
import { database } from "@/lib/server/database";

type Where = Record<string, unknown>;
type Table = any;
type Projection = Record<string, true> | undefined;
type QueryOptions = {
  where?: Where;
  orderBy?: Record<string, "asc" | "desc">;
  take?: number;
  select?: Projection;
};
type Store = {
  selectMany(table: Table, options?: QueryOptions): Promise<Record<string, any>[]>;
  selectOne(table: Table, options?: QueryOptions): Promise<Record<string, any> | null>;
  countRows(table: Table, where?: Where): Promise<number>;
  insertOne(
    table: Table,
    values: Record<string, unknown>,
    selection?: Projection,
  ): Promise<Record<string, any>>;
  insertMany(table: Table, rows: Record<string, unknown>[]): Promise<{ count: number }>;
  updateRows(table: Table, where: Where, values: Record<string, unknown>): Promise<{ count: number }>;
  deleteRows(table: Table, where: Where): Promise<{ count: number }>;
  transaction<T>(callback: (transaction: Store) => Promise<T>): Promise<T>;
};

function columnsFor(table: Table) {
  return getTableColumns(table) as Record<string, any>;
}

function predicateFor(table: Table, where: Where = {}) {
  const columns = columnsFor(table);
  const predicates = Object.entries(where).map(([name, value]) => {
    const column = columns[name];
    if (!column) throw new Error(`Unknown database column: ${name}`);
    if (value === null) return isNull(column);
    if (value && typeof value === "object" && !(value instanceof Date) && !Array.isArray(value)) {
      const operators = value as Record<string, unknown>;
      const expressions = Object.entries(operators).map(([operator, operand]) => {
        if (operator === "in" && Array.isArray(operand))
          return operand.length ? inArray(column, operand as never[]) : sql`false`;
        if (operator === "gt") return gt(column, operand as never);
        if (operator === "gte") return gte(column, operand as never);
        if (operator === "lt") return lt(column, operand as never);
        if (operator === "lte") return lte(column, operand as never);
        if (operator === "not" && operand === null) return isNotNull(column);
        throw new Error(`Unsupported database filter: ${operator}`);
      });
      return and(...expressions);
    }
    return eq(column, value as never);
  });
  return predicates.length ? and(...predicates) : undefined;
}

function projectionFor(row: Record<string, unknown>, selection: Projection) {
  if (!selection) return row;
  return Object.fromEntries(
    Object.keys(selection)
      .filter((key) => selection[key])
      .map((key) => [key, row[key]]),
  );
}

function updateValues(table: Table, values: Record<string, unknown>) {
  const columns = columnsFor(table);
  const result: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(values)) {
    const column = columns[name];
    if (!column) throw new Error(`Unknown database column: ${name}`);
    if (value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date)) {
      const operator = value as Record<string, unknown>;
      if (typeof operator.increment === "number") {
        result[name] = sql`${column} + ${operator.increment}`;
        continue;
      }
      if (typeof operator.decrement === "number") {
        result[name] = sql`${column} - ${operator.decrement}`;
        continue;
      }
    }
    result[name] = value;
  }
  if (columns.updated_date && !Object.hasOwn(result, "updated_date")) result.updated_date = new Date();
  return result;
}

function createStore(executor: any): Store {
  return {
    async selectMany(
      table: Table,
      options: {
        where?: Where;
        orderBy?: Record<string, "asc" | "desc">;
        take?: number;
        select?: Projection;
      } = {},
    ) {
      let query = executor.select().from(table).where(predicateFor(table, options.where));
      if (options.orderBy) {
        const ordering = Object.entries(options.orderBy).map(([name, direction]) => {
          const column = columnsFor(table)[name];
          if (!column) throw new Error(`Unknown database sort column: ${name}`);
          return direction === "desc" ? desc(column) : asc(column);
        });
        query = query.orderBy(...ordering);
      }
      if (options.take !== undefined) query = query.limit(options.take);
      const rows = await query;
      return rows.map((row: Record<string, unknown>) => projectionFor(row, options.select));
    },

    async selectOne(
      table: Table,
      options: { where?: Where; orderBy?: Record<string, "asc" | "desc">; select?: Projection } = {},
    ) {
      const rows = await this.selectMany(table, { ...options, take: 1 });
      return rows[0] || null;
    },

    async countRows(table: Table, where: Where = {}) {
      const [result] = await executor
        .select({ total: count() })
        .from(table)
        .where(predicateFor(table, where));
      return Number(result?.total || 0);
    },

    async insertOne(table: Table, values: Record<string, unknown>, selection?: Projection) {
      const [row] = await executor.insert(table).values(values).returning();
      if (!row) throw new Error("The database did not return the inserted row");
      return projectionFor(row, selection);
    },

    async insertMany(table: Table, rows: Record<string, unknown>[]) {
      if (!rows.length) return { count: 0 };
      const inserted = await executor
        .insert(table)
        .values(rows)
        .onConflictDoNothing()
        .returning({ id: columnsFor(table).id });
      return { count: inserted.length };
    },

    async updateRows(table: Table, where: Where, values: Record<string, unknown>) {
      const changed = await executor
        .update(table)
        .set(updateValues(table, values))
        .where(predicateFor(table, where))
        .returning({ id: columnsFor(table).id });
      return { count: changed.length };
    },

    async deleteRows(table: Table, where: Where) {
      const deleted = await executor
        .delete(table)
        .where(predicateFor(table, where))
        .returning({ id: columnsFor(table).id });
      return { count: deleted.length };
    },

    async transaction<T>(callback: (transaction: ReturnType<typeof createStore>) => Promise<T>) {
      return executor.transaction((transaction: any) => callback(createStore(transaction)));
    },
  };
}

export const store = createStore(database);

export function isUniqueViolation(error: unknown) {
  return !!error && typeof error === "object" && "code" in error && error.code === "23505";
}
