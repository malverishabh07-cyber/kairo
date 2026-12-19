/**
 * Guest mode: lets visitors use the whole app without an account.
 * Data lives in localStorage for the current browser only.
 */

const FLAG = "synapse.guest";

export function isGuest(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(FLAG) === "1";
}

export function enableGuest() {
  window.localStorage.setItem(FLAG, "1");
}

export function disableGuest() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(FLAG);
}

export function clearGuestData() {
  if (typeof window === "undefined") return;
  Object.keys(window.localStorage)
    .filter((k) => k.startsWith("synapse.table."))
    .forEach((k) => window.localStorage.removeItem(k));
}

type Row = Record<string, unknown> & { id: string; created_at: string; updated_at: string };

function key(table: string) {
  return `synapse.table.${table}`;
}

function read(table: string): Row[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key(table));
    return raw ? (JSON.parse(raw) as Row[]) : [];
  } catch {
    return [];
  }
}

function write(table: string, rows: Row[]) {
  window.localStorage.setItem(key(table), JSON.stringify(rows));
}

export const guestDb = {
  list<T>(table: string): T[] {
    return read(table) as unknown as T[];
  },
  insert<T>(table: string, values: Record<string, unknown>): T {
    const now = new Date().toISOString();
    const row = {
      id: crypto.randomUUID(),
      user_id: "guest",
      created_at: now,
      updated_at: now,
      ...values,
    } as Row;
    write(table, [...read(table), row]);
    return row as unknown as T;
  },
  update<T>(table: string, id: string, patch: Record<string, unknown>): T {
    const rows = read(table);
    const next = rows.map((r) =>
      r.id === id ? { ...r, ...patch, updated_at: new Date().toISOString() } : r,
    );
    write(table, next);
    return next.find((r) => r.id === id) as unknown as T;
  },
  remove(table: string, id: string) {
    write(
      table,
      read(table).filter((r) => r.id !== id),
    );
  },
  upsertSingleton<T>(table: string, values: Record<string, unknown>): T {
    const rows = read(table);
    if (rows.length === 0) return guestDb.insert<T>(table, values);
    return guestDb.update<T>(table, rows[0]!.id, values);
  },
};
