import Dexie, { Table, Transaction } from "dexie";

// ---------------------------------------------------------------------------
// Schema v1 (kept for upgrade; never dropped)
// ---------------------------------------------------------------------------

export interface TaskV1 {
  id?: number;
  taskName: string;
  pomoTime: number;
  breakTime: number;
  rounds: number;
  createdAt: Date;
  [key: string]: unknown;
}

export interface TimerEntryV1 {
  id?: number;
  taskId: number;
  runDuration: number;
  createdAt: Date;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Schema v2 (active shape)
// ---------------------------------------------------------------------------

export interface Task {
  id?: number;
  taskName: string;
  pomoTime: number;
  breakTime: number;
  rounds: number;
  createdAt: Date;
  archivedAt?: Date;
  [key: string]: unknown;
}

export interface TimerEntry {
  id?: number;
  taskId: number;
  focusDuration: number;
  breakDuration: number;
  completed?: boolean;
  startedAt?: Date;
  legacy?: boolean;
  createdAt: Date;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Dexie upgrade: v1 -> v2
// ---------------------------------------------------------------------------

class PomodDB extends Dexie {
  tasks!: Table<Task | TaskV1, number>;
  entries!: Table<TimerEntry | TimerEntryV1, number>;

  constructor() {
    super("PomodDB");

    // v1 store declaration (initial state)
    this.version(1).stores({
      tasks: "++id, taskName, pomoTime, breakTime, round, createdAt",
      entries: "++id, taskId, runDuration, createdAt",
    });

    // v2 upgrade: new fields + corrected indexes
    this.version(2).upgrade(async (transaction: Transaction) => {
      // Access the old database before the upgrade
      const oldDb = (transaction as unknown as { db: PomodDB }).db;

      // 2a. tasks - add archivedAt index
      const oldTasks = await oldDb.tasks.toArray();

      // Idempotent: skip if tasks are already v2 (have archivedAt field)
      if (oldTasks.length > 0 && !(oldTasks[0] as Task).archivedAt === undefined) {
        const firstHasRounds = oldTasks.some((t: TaskV1) => t.rounds !== undefined);
        if (firstHasRounds) {
          return; // already migrated
        }
      }

      const tasksV2: Task[] = oldTasks.map((t: TaskV1) => ({
        id: t.id,
        taskName: t.taskName,
        rounds: t.rounds,
        pomoTime: t.pomoTime,
        breakTime: t.breakTime,
        createdAt: new Date(t.createdAt as unknown as string | number | Date),
        archivedAt: undefined,
      }));

      // Clear old data first, then write fresh v2 data
      await oldDb.tasks.clear();
      for (const task of tasksV2) {
        await oldDb.tasks.put(task);
      }

      // 2b. entries - convert runDuration -> focusDuration + breakDuration
      const oldEntries = await oldDb.entries.toArray();
      const entriesV2: TimerEntry[] = [];

      for (const e of oldEntries) {
        const taskId = (e as TimerEntryV1).taskId as number;
        const createdAt = e.createdAt as unknown as string | number | Date;
        const runDuration = (e as TimerEntryV1).runDuration as number;

        // Rule 0: skip zero-length entries
        if (runDuration === 0) continue;

        // Look up the task to get pomoTime / breakTime
        const tasks = await oldDb.tasks.toArray();
        const task = tasks.find(
          (t: TaskV1) => t.id === taskId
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
          const R = runDuration;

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
              // Both valid -> prefer option B
              const k = R / (P + B);
              focusDuration = Math.round(k * P);
              breakDuration = Math.round(k * B);
            } else {
              // Neither valid -> ratio split
              focusDuration = Math.round((R * P) / (P + B));
              breakDuration = R - focusDuration;
            }
          } else {
            focusDuration = R;
            breakDuration = 0;
          }
        } else {
          // Task missing or P/B not positive -> orphan / bad data
          focusDuration = runDuration;
          breakDuration = 0;
        }

        entriesV2.push({
          id: e.id,
          taskId,
          focusDuration,
          breakDuration,
          legacy: true,
          createdAt: new Date(createdAt),
        });
      }

      // Drop old entries, write new ones
      await oldDb.entries.clear();
      for (const entry of entriesV2) {
        await oldDb.entries.put(entry);
      }
    });

    // v2 store indexes
    this.version(2).stores({
      tasks: "++id, taskName, archivedAt, createdAt",
      entries: "++id, taskId, createdAt, [taskId+createdAt]",
    });
  }
}

export const db = new PomodDB();
