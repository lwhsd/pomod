import { db, Task, TimerEntry, TaskV1, TimerEntryV1 } from "./db";

// ---------------------------------------------------------------------------
// Schema & type constants (shared across serialize / deserialize / validate)
// ---------------------------------------------------------------------------

export const BACKUP_FORMAT = "pomod-backup";

/**
 * Schema version written by export. Backward-compatible with v1 imports.
 * Export always writes v2 (schemaVersion = 2).
 */
export const SCHEMA_VERSION = 2;

// ---------------------------------------------------------------------------
// Public shapes
// ---------------------------------------------------------------------------

export interface PomodBackup {
  format: string;
  schemaVersion: number;
  exportedAt: string;
  tasks: Task[];
  /** V1 entries (runDuration) or V2 entries (focusDuration + breakDuration). */
  entries: (TimerEntry | TimerEntryV1)[];
}

export type ValidationResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string };

// ---------------------------------------------------------------------------
// Serialization — DOM Date → ISO string (v2 shape)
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
// Deserialization — ISO string → Date (v2 shape)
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
// Migration helper — convert v1 entries to v2 shape
// ---------------------------------------------------------------------------

/**
 * Convert legacy (v1) entries to v2 shape using the same rules as the
 * in-app migration. Used by importData for version-1 backups.
 */
function convertEntriesV1ToV2(
  entries: TimerEntryV1[],
  tasks: TaskV1[]
): TimerEntry[] {
  const result: TimerEntry[] = [];

  // Collect valid task IDs for orphan detection
  const validTaskIds = new Set<number>();
  for (const t of tasks) {
    if (typeof t.id === "number") {
      validTaskIds.add(t.id);
    }
  }

  for (const e of entries) {
    // Rule 0: skip zero-length entries
    if (e.runDuration === 0) continue;

    // Orphan stripping: taskId must match a known task
    if (!validTaskIds.has(e.taskId)) continue;

    const task = tasks.find(
      (t) => t.id === e.taskId
    ) as TaskV1 | undefined;

    let focusDuration: number;
    let breakDuration: number;

    if (
      task &&
      typeof task.pomoTime === "number" &&
      typeof task.breakTime === "number"
    ) {
      const P = task.pomoTime;
      const B = task.breakTime;
      const R = e.runDuration;

      if (P > 0 && B > 0) {
        const optionAValid = (R + B) % (P + B) === 0;
        const optionBValid = R % (P + B) === 0;

        if (optionAValid && !optionBValid) {
          const k = (R + B) / (P + B);
          if (k >= 1) {
            focusDuration = Math.round(k * P);
            breakDuration = Math.round((k - 1) * B);
          } else {
            focusDuration = Math.round((R * P) / (P + B));
            breakDuration = R - focusDuration;
          }
        } else if (optionBValid && !optionAValid) {
          const k = R / (P + B);
          if (k >= 1) {
            focusDuration = Math.round(k * P);
            breakDuration = Math.round(k * B);
          } else {
            focusDuration = Math.round((R * P) / (P + B));
            breakDuration = R - focusDuration;
          }
        } else if (optionAValid && optionBValid) {
          // Both valid — prefer option B
          const k = R / (P + B);
          focusDuration = Math.round(k * P);
          breakDuration = Math.round(k * B);
        } else {
          // Neither valid — ratio split
          focusDuration = Math.round((R * P) / (P + B));
          breakDuration = R - focusDuration;
        }
      } else {
        focusDuration = R;
        breakDuration = 0;
      }
    } else {
      // Task missing or P/B not positive — ratio split
      focusDuration = e.runDuration;
      breakDuration = 0;
    }

    result.push({
      id: e.id,
      taskId: e.taskId,
      focusDuration,
      breakDuration,
      legacy: true,
      createdAt: new Date(e.createdAt),
    });
  }

  return result;
}

// ---------------------------------------------------------------------------
// Export — pure function (no DB side-effects)
// ---------------------------------------------------------------------------

export async function exportData(): Promise<PomodBackup> {
  const allTasks = await db.tasks.toArray();
  const allEntries = await db.entries.toArray();

  // Defensive filter: skip nested arrays or unexpected entries
  const tasks = allTasks.filter(
    (t) =>
      t && typeof t === "object" && typeof (t as Task).taskName === "string"
  ) as Task[];
  const entries = allEntries.filter(
    (e) =>
      e && typeof e === "object" && typeof (e as TimerEntry).taskId === "number"
  ) as TimerEntry[];

  return {
    format: BACKUP_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    tasks: tasks.map(serializeTask),
    entries: entries.map(serializeEntry),
  };
}

// ---------------------------------------------------------------------------
// Import / replace — single transaction, pure validation first
// ---------------------------------------------------------------------------

export function validateBackup(
  raw: unknown
): ValidationResult<PomodBackup> {
  // 1. Must be an object (not null, not array)
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "File does not contain a JSON object." };
  }

  const obj = raw as Record<string, unknown>;

  // 2. Format marker
  if (obj.format !== BACKUP_FORMAT) {
    return {
      ok: false,
      error: 'Missing format marker "pomod-backup".',
    };
  }

  // 3. Schema version — accept 1 or 2
  if (obj.schemaVersion !== 1 && obj.schemaVersion !== 2) {
    return {
      ok: false,
      error: `Unsupported schema version ${obj.schemaVersion}. Expected 1 or 2.`,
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
    if (!t.taskName || typeof t.taskName !== "string") {
      return { ok: false, error: `Invalid task at index ${i}: missing taskName.` };
    }
    if (typeof t.pomoTime !== "number" || t.pomoTime <= 0) {
      return {
        ok: false,
        error: `Invalid task at index ${i}: non-positive pomoTime.`,
      };
    }
    if (typeof t.breakTime !== "number" || t.breakTime <= 0) {
      return {
        ok: false,
        error: `Invalid task at index ${i}: non-positive breakTime.`,
      };
    }
    if (typeof t.rounds !== "number" || t.rounds < 1) {
      return {
        ok: false,
        error: `Invalid task at index ${i}: invalid rounds.`,
      };
    }
    // createdAt is either Date or ISO string — coerce to Date
    const ts = t.createdAt;
    if (
      ts == null ||
      ts === "" ||
      !(ts instanceof Date) && typeof ts !== "string"
    ) {
      return {
        ok: false,
        error: `Invalid task at index ${i}: invalid createdAt.`,
      };
    }
  }

  // 6. Collect valid task IDs
  const taskIds = new Set<number>();
  for (const t of obj.tasks as Record<string, unknown>[]) {
    if (typeof t.id === "number") {
      taskIds.add(t.id);
    }
  }

  // 7. Validate entries — strip invalid entries silently
  let entries: (TimerEntry | TimerEntryV1)[] = [];

  if (obj.schemaVersion === 1) {
    // V1 backup: validate v1 entries
    entries = [];
    for (
      let i = 0;
      i < (obj.entries as Record<string, unknown>[]).length;
      i++
    ) {
      const e = (obj.entries as Record<string, unknown>[])[i];
      const taskId = e.taskId as number;

      if (typeof taskId !== "number" || taskId <= 0) continue;
      if (!taskIds.has(taskId)) continue;

      if (typeof e.runDuration !== "number" || e.runDuration <= 0) continue;

      const ts = e.createdAt;
      if (
        ts == null ||
        ts === "" ||
        !(ts instanceof Date) && typeof ts !== "string"
      ) {
        continue;
      }

      entries.push(e as unknown as TimerEntryV1);
    }
  } else {
    // V2 backup: validate v2 entries
    entries = [];
    for (
      let i = 0;
      i < (obj.entries as Record<string, unknown>[]).length;
      i++
    ) {
      const e = (obj.entries as Record<string, unknown>[])[i];
      const taskId = e.taskId as number;

      if (typeof taskId !== "number" || taskId <= 0) continue;
      if (!taskIds.has(taskId)) continue;

      if (typeof e.focusDuration !== "number" || e.focusDuration < 0) continue;
      if (typeof e.breakDuration !== "number" || e.breakDuration < 0) continue;

      const ts = e.createdAt;
      if (
        ts == null ||
        ts === "" ||
        !(ts instanceof Date) && typeof ts !== "string"
      ) {
        continue;
      }

      entries.push(e as unknown as TimerEntry);
    }
  }

  return {
    ok: true,
    data: {
      format: obj.format,
      schemaVersion: obj.schemaVersion as 1 | 2,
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
 * Handles both v1 and v2 backups. v1 backups are converted to v2 on
 * import; v2 backups are stored as-is.
 *
 * @param backup - already validated PomodBackup object
 * @returns the number of tasks and entries imported
 */
export async function importData(
  backup: PomodBackup
): Promise<{ tasks: number; entries: number }> {
  const tasks = backup.tasks.map(deserializeTask);
  let entries: TimerEntry[];

  // Convert v1 -> v2 if needed
  if (backup.schemaVersion === 1) {
    const v1Entries = backup.entries as unknown as TimerEntryV1[];
    const v1Tasks = backup.tasks as unknown as TaskV1[];
    entries = convertEntriesV1ToV2(v1Entries, v1Tasks);
  } else {
    // V2: just deserialize dates
    const v2Entries = backup.entries as unknown as TimerEntry[];
    entries = v2Entries.map(deserializeEntry);
  }

  await db.transaction("rw", [db.tasks, db.entries], async () => {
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
