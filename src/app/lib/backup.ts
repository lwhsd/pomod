import { db, Task, TimerEntry } from './db';

// ---------------------------------------------------------------------------
// Schema & type constants (shared across serialize / deserialize / validate)
// ---------------------------------------------------------------------------

export const BACKUP_FORMAT = 'pomod-backup';
export const SCHEMA_VERSION = 1;

// ---------------------------------------------------------------------------
// Public shapes
// ---------------------------------------------------------------------------

export interface PomodBackup {
  format: string;
  schemaVersion: number;
  exportedAt: string;
  tasks: Task[];
  entries: TimerEntry[];
}

export type ValidationResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string };

// ---------------------------------------------------------------------------
// Serialization – DOM Date → ISO string
// ---------------------------------------------------------------------------

function serializeTask(t: Task): Task {
  return {
    ...t,
    createdAt: new Date(t.createdAt.getTime()),
  };
}

function serializeEntry(e: TimerEntry): TimerEntry {
  return {
    ...e,
    createdAt: new Date(e.createdAt.getTime()),
  };
}

// ---------------------------------------------------------------------------
// Deserialization – ISO string → Date
// ---------------------------------------------------------------------------

function deserializeTask(t: Task): Task {
  return {
    ...t,
    createdAt: new Date(t.createdAt),
  };
}

function deserializeEntry(e: TimerEntry): TimerEntry {
  return {
    ...e,
    createdAt: new Date(e.createdAt),
  };
}

// ---------------------------------------------------------------------------
// Export – pure function (no DB side-effects)
// ---------------------------------------------------------------------------

export async function exportData(): Promise<PomodBackup> {
  const tasks = await db.tasks.toArray();
  const entries = await db.entries.toArray();

  return {
    format: BACKUP_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    tasks: tasks.map(serializeTask),
    entries: entries.map(serializeEntry),
  };
}

// ---------------------------------------------------------------------------
// Import / replace – single transaction, pure validation first
// ---------------------------------------------------------------------------

export function validateBackup(
  raw: unknown,
): ValidationResult<PomodBackup> {
  // 1. Must be an object
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'File does not contain a JSON object.' };
  }

  const obj = raw as Record<string, unknown>;

  // 2. Format marker
  if (obj.format !== BACKUP_FORMAT) {
    return { ok: false, error: 'Missing format marker "pomod-backup".' };
  }

  // 3. Schema version
  if (obj.schemaVersion !== SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported schema version ${obj.schemaVersion}. Expected ${SCHEMA_VERSION}.`,
    };
  }

  // 4. Must have tasks + entries arrays
  if (!Array.isArray(obj.tasks)) {
    return { ok: false, error: 'Missing or invalid "tasks" array.' };
  }
  if (!Array.isArray(obj.entries)) {
    return { ok: false, error: 'Missing or invalid "entries" array.' };
  }

  // 5. Validate each task
  for (let i = 0; i < obj.tasks.length; i++) {
    const t = obj.tasks[i] as Record<string, unknown>;
    if (!t.taskName || typeof t.taskName !== 'string') {
      return { ok: false, error: `Invalid task at index ${i}: missing taskName.` };
    }
    if (typeof t.pomoTime !== 'number' || t.pomoTime <= 0) {
      return { ok: false, error: `Invalid task at index ${i}: non-positive pomoTime.` };
    }
    if (typeof t.breakTime !== 'number' || t.breakTime <= 0) {
      return { ok: false, error: `Invalid task at index ${i}: non-positive breakTime.` };
    }
    if (typeof t.rounds !== 'number' || t.rounds < 1) {
      return { ok: false, error: `Invalid task at index ${i}: invalid rounds.` };
    }
    // createdAt is either Date or ISO string – coerce to Date
    const ts = t.createdAt;
    if (ts == null || ts === '' || !(ts instanceof Date) && typeof ts !== 'string') {
      return { ok: false, error: `Invalid task at index ${i}: invalid createdAt.` };
    }
  }

  // 6. Collect valid task IDs, validate entries, strip orphans
  const taskIds = new Set<number>();
  for (const t of obj.tasks as Record<string, unknown>[]) {
    if (typeof t.id === 'number') {
      taskIds.add(t.id);
    }
  }

  // Validate each entry: silently strip dirty entries, keep valid ones.
  const entries: TimerEntry[] = [];
  for (let i = 0; i < (obj.entries as Record<string, unknown>[]).length; i++) {
    const e = (obj.entries as Record<string, unknown>[])[i];
    const taskId = e.taskId;

    // Skip entries with non-numeric, zero, or negative taskId (orphan / invalid)
    if (typeof taskId !== 'number' || taskId <= 0) {
      continue;
    }

    // Skip orphaned entry (taskId valid but no matching task)
    if (!taskIds.has(taskId)) {
      continue;
    }

    // Skip entries with zero or negative runDuration (dirty data)
    if (typeof e.runDuration !== 'number' || e.runDuration <= 0) {
      continue;
    }

    // Skip entries with invalid createdAt
    const ts = e.createdAt;
    if (ts == null || ts === '' || !(ts instanceof Date) && typeof ts !== 'string') {
      continue;
    }

    // Keep this entry
    entries.push(e as unknown as TimerEntry);
  }

  return {
    ok: true,
    data: {
      format: obj.format,
      schemaVersion: obj.schemaVersion,
      exportedAt: obj.exportedAt as string,
      tasks: obj.tasks as Task[],
      entries,
    },
  };
}

/**
 * Import parsed and validated data by replacing all tasks and entries
 * in a single read-write transaction (all-or-nothing).
 *
 * @param backup – already validated PomodBackup object
 * @returns the number of tasks and entries imported
 */
export async function importData(backup: PomodBackup): Promise<{ tasks: number; entries: number }> {
  const tasks = backup.tasks.map(deserializeTask);
  const entries = backup.entries.map(deserializeEntry);

  await db.transaction('rw', [db.tasks, db.entries], async () => {
    // Clear existing data first
    await db.tasks.clear();
    await db.entries.clear();

    // Write imported data (preserves IDs from the backup)
    for (const t of tasks) {
      await db.tasks.put(t);
    }
    for (const e of entries) {
      await db.entries.put(e);
    }
  });

  return { tasks: tasks.length, entries: entries.length };
}
