import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  exportData,
  importData,
  validateBackup,
  PomodBackup,
  BACKUP_FORMAT,
  SCHEMA_VERSION,
} from "./backup";
import { db } from "./db";
import { addEntries, getWeeklyData, getMonthlyData } from "./data";

// ---------------------------------------------------------------------------
// Helper: seed the DB with known data (explicit IDs for determinism)
// ---------------------------------------------------------------------------

async function clearDB(): Promise<void> {
  await db.transaction("rw", [db.tasks, db.entries], async () => {
    await db.tasks.clear();
    await db.entries.clear();
  });
}

// ---------------------------------------------------------------------------
// describe: SCHEMA_VERSION constant
// ---------------------------------------------------------------------------

describe("SCHEMA_VERSION constant", () => {
  beforeEach(async () => {
    await clearDB();
  });

  it("is 2 (v2 is the default export version)", () => {
    expect(SCHEMA_VERSION).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// describe: validateBackup accepts v1 and v2, rejects others
// ---------------------------------------------------------------------------

describe("validateBackup", () => {
  it("rejects schema version 3", () => {
    const res = validateBackup({
      format: BACKUP_FORMAT,
      schemaVersion: 3,
      exportedAt: "",
      tasks: [],
      entries: [],
    });
    expect(res).toEqual({
      ok: false,
      error: "Unsupported schema version 3. Expected 1 or 2.",
    });
  });

  it("accepts schema version 1 backup", () => {
    const res = validateBackup({
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      tasks: [
        {
          id: 1,
          taskName: "X",
          pomoTime: 600,
          breakTime: 120,
          rounds: 1,
          createdAt: new Date(),
        } as unknown as import("./db").Task,
      ],
      entries: [
        { id: 1, taskId: 1, runDuration: 720, createdAt: new Date() } as unknown as import("./db").TimerEntryV1,
      ],
    });
    expect(res).toMatchObject({ ok: true });
  });

  it("accepts schema version 2 backup", () => {
    const res = validateBackup({
      format: BACKUP_FORMAT,
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      tasks: [
        {
          id: 1,
          taskName: "X",
          pomoTime: 600,
          breakTime: 120,
          rounds: 1,
          createdAt: new Date(),
        } as unknown as import("./db").Task,
      ],
      entries: [
        {
          id: 1,
          taskId: 1,
          focusDuration: 600,
          breakDuration: 120,
          createdAt: new Date(),
        },
      ],
    });
    expect(res).toMatchObject({ ok: true });
  });
});

// ---------------------------------------------------------------------------
// describe: importData converts v1 → v2 (same logic as Dexie migration)
// ---------------------------------------------------------------------------

describe("importData migration", () => {
  beforeEach(async () => {
    await clearDB();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function makeV1BackupWithPomo(
    entries: { id: number; taskId: number; runDuration: number; createdAt: Date }[],
    pomoTime: number,
    breakTime: number
  ): unknown {
    return {
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      tasks: [
        {
          id: 1,
          taskName: "Pomo15_Break5",
          pomoTime,
          breakTime,
          rounds: 4,
          createdAt: new Date(),
        },
      ],
      entries,
    };
  }

  // ── Option A: (R + B) / (P + B) integer, R % (P + B) ≠ 0 ────────────
  // With P=1500, B=300 → P+B=1800
  // R=6900: (6900+300)%1800=0 ✓, 6900%1800=1500≠0 → Option A
  //   k = (6900+300)/(1500+300) = 4 → focus=4*1500=6000, break=(4-1)*300=900
  // R=3300: (3300+300)%1800=0 ✓, 3300%1800=1500≠0 → Option A
  //   k = (3300+300)/1800 = 2 → focus=3000, break=300

  it("Option A ((R + B) / (P + B)): R=6900 → focus 6000, break 900", async () => {
    const backup = makeV1BackupWithPomo(
      [{ id: 1, taskId: 1, runDuration: 6900, createdAt: new Date("2025-01-01") }],
      1500, 300
    );
    await importData(backup as unknown as PomodBackup);
    const entries = await db.entries.toArray();
    expect(entries).toHaveLength(1);
    const e = entries[0] as import("./db").TimerEntry;
    expect(e.id).toBe(1);
    expect(e.focusDuration).toBe(6000);
    expect(e.breakDuration).toBe(900);
    expect(e.legacy).toBe(true);
  });

  it("Option A (R=3300): focus 3000, break 300", async () => {
    const backup = makeV1BackupWithPomo(
      [{ id: 1, taskId: 1, runDuration: 3300, createdAt: new Date("2025-01-01") }],
      1500, 300
    );
    await importData(backup as unknown as PomodBackup);
    const entries = await db.entries.toArray();
    expect(entries).toHaveLength(1);
    const e = entries[0] as import("./db").TimerEntry;
    expect(e.id).toBe(1);
    expect(e.focusDuration).toBe(3000);
    expect(e.breakDuration).toBe(300);
    expect(e.legacy).toBe(true);
  });

  // ── Option B: R % (P + B) === 0, (R + B) % (P + B) ≠ 0 ───────────────
  // R=3600: 3600%1800=0 ✓, (3600+300)%1800=300≠0 → Option B
  //   k = 3600/1800 = 2 → focus=3000, break=2*300=600

  it("Option B (R=3600): focus 3000, break 600", async () => {
    const backup = makeV1BackupWithPomo(
      [{ id: 1, taskId: 1, runDuration: 3600, createdAt: new Date("2025-01-01") }],
      1500, 300
    );
    await importData(backup as unknown as PomodBackup);
    const entries = await db.entries.toArray();
    expect(entries).toHaveLength(1);
    const e = entries[0] as import("./db").TimerEntry;
    expect(e.id).toBe(1);
    expect(e.focusDuration).toBe(3000);
    expect(e.breakDuration).toBe(600);
    expect(e.legacy).toBe(true);
  });

  // ── Neither valid: ratio split ────────────────────────────────────────
  // R=1000, P=900, B=180 → P+B=1080
  // (1000+180)%1080=100≠0, 1000%1080=1000≠0 → neither
  //   focus = round(1000*900/1080) = 833, break = 167
  it("Neither valid (ratio split): R=1000 → focus 833, break 167", async () => {
    const backup = makeV1BackupWithPomo(
      [{ id: 1, taskId: 1, runDuration: 1000, createdAt: new Date("2025-01-01") }],
      900, 180
    );
    await importData(backup as unknown as PomodBackup);
    const entries = await db.entries.toArray();
    expect(entries).toHaveLength(1);
    const e = entries[0] as import("./db").TimerEntry;
    expect(e.id).toBe(1);
    expect(e.focusDuration).toBe(833);
    expect(e.breakDuration).toBe(167);
    expect(e.legacy).toBe(true);
  });

  it("R=0 entry is deleted", async () => {
    const backup = makeV1BackupWithPomo(
      [{ id: 1, taskId: 1, runDuration: 0, createdAt: new Date("2025-01-01") }],
      1500, 300
    );
    await importData(backup as unknown as PomodBackup);
    const entries = await db.entries.toArray();
    expect(entries).toHaveLength(0);
  });

  it("Orphan entry (no matching task) is deleted", async () => {
    const backup: unknown = {
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      tasks: [{ id: 1, taskName: "T", pomoTime: 600, breakTime: 120, rounds: 1, createdAt: new Date() }],
      entries: [
        { id: 1, taskId: 1, runDuration: 600, createdAt: new Date() },
        { id: 2, taskId: 99, runDuration: 300, createdAt: new Date() },
      ],
    };
    await importData(backup as unknown as PomodBackup);
    const entries = await db.entries.toArray();
    expect(entries[0] as import("./db").TimerEntry).toMatchObject({ id: 1, taskId: 1 });
  });

  it("No runDuration field remains on converted entries", async () => {
    const backup = makeV1BackupWithPomo(
      [{ id: 1, taskId: 1, runDuration: 3600, createdAt: new Date("2025-01-01") }],
      1500, 300
    );
    await importData(backup as unknown as PomodBackup);
    const entries = await db.entries.toArray();
    for (const e of entries) {
      const typed = e as import("./db").TimerEntry;
      expect(typed.runDuration).toBeUndefined();
      expect(typed.focusDuration).toBeDefined();
      expect(typed.breakDuration).toBeDefined();
      expect(typed.legacy).toBe(true);
    }
  });

  it("v1 import with orphan entry strips it", async () => {
    const v1Backup: unknown = {
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      tasks: [{ id: 1, taskName: "T", pomoTime: 600, breakTime: 120, rounds: 1, createdAt: new Date() }],
      entries: [
        { id: 1, taskId: 1, runDuration: 600, createdAt: new Date() },
        { id: 2, taskId: 99, runDuration: 300, createdAt: new Date() },
      ],
    };

    const result = await importData(v1Backup as unknown as PomodBackup);
    expect(result.entries).toBe(1);

    const entries = await db.entries.toArray();
    expect(entries).toHaveLength(1);
    expect((entries[0] as import("./db").TimerEntry).taskId).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// describe: export always writes v2
// ---------------------------------------------------------------------------

describe("export writes schema v2", () => {
  beforeEach(async () => {
    await clearDB();
  });

  it("export with schemaVersion = 2", async () => {
    const backup = await exportData();
    expect(backup.schemaVersion).toBe(2);
    expect(backup.entries).toEqual([]);
    expect(backup.tasks).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// describe: importData converts v1 → v2 and stores v2 (all 5 worked
// examples together, same as Dexie migration)
// ---------------------------------------------------------------------------

describe("importData v1 → v2", () => {
  beforeEach(async () => {
    await clearDB();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("import v1 backup with all worked examples", async () => {
    // P=1500, B=300 → P+B=1800
    const v1Backup: unknown = {
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      tasks: [
        {
          id: 1,
          taskName: "Pomo15_Break5",
          pomoTime: 1500,
          breakTime: 300,
          rounds: 4,
          createdAt: new Date("2025-01-01"),
        },
      ],
      entries: [
        { id: 1, taskId: 1, runDuration: 6900, createdAt: new Date("2025-01-01") }, // Option A, k=4
        { id: 2, taskId: 1, runDuration: 3300, createdAt: new Date("2025-01-02") }, // Option A, k=2
        { id: 3, taskId: 1, runDuration: 3600, createdAt: new Date("2025-01-03") }, // Option B, k=2
        { id: 4, taskId: 1, runDuration: 1000, createdAt: new Date("2025-01-04") }, // Neither: ratio split
        { id: 5, taskId: 1, runDuration: 0, createdAt: new Date("2025-01-05") },    // deleted
      ],
    };

    await importData(v1Backup as unknown as PomodBackup);

    const entries = await db.entries.toArray();
    const entry1 = entries[0] as import("./db").TimerEntry;

    // Option A, k = 4: focus 6000, break 900
    expect(entry1).toBeDefined();
    expect(entry1.id).toBe(1);
    expect(entry1.focusDuration).toBe(6000);
    expect(entry1.breakDuration).toBe(900);
    expect(entry1.legacy).toBe(true);

    // Option A, k = 2: focus 3000, break 300
    const entry2 = entries[1] as import("./db").TimerEntry;
    expect(entry2).toBeDefined();
    expect(entry2.id).toBe(2);
    expect(entry2.focusDuration).toBe(3000);
    expect(entry2.breakDuration).toBe(300);

    // Option B, k = 2: focus 3000, break 600
    const entry3 = entries[2] as import("./db").TimerEntry;
    expect(entry3).toBeDefined();
    expect(entry3.id).toBe(3);
    expect(entry3.focusDuration).toBe(3000);
    expect(entry3.breakDuration).toBe(600);

    // Neither: ratio split → focus 833, break 167
    const entry4 = entries[3] as import("./db").TimerEntry;
    expect(entry4).toBeDefined();
    expect(entry4.id).toBe(4);
    expect(entry4.focusDuration).toBe(833);
    expect(entry4.breakDuration).toBe(167);

    // R=0 entry deleted
    expect(entries.find((e) => (e as import("./db").TimerEntry).id === 5)).toBeUndefined();
  });

  it("import v2 backup stores entries as-is", async () => {
    const v2Backup: PomodBackup = {
      format: BACKUP_FORMAT,
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      tasks: [
        {
          id: 1,
          taskName: "NewTask",
          pomoTime: 900,
          breakTime: 180,
          rounds: 4,
          createdAt: new Date(),
        },
      ],
      entries: [
        {
          id: 10,
          taskId: 1,
          focusDuration: 1500,
          breakDuration: 300,
          completed: false,
          legacy: false,
          createdAt: new Date(),
        },
      ],
    };

    await importData(v2Backup);

    const entries = await db.entries.toArray();
    expect(entries).toHaveLength(1);
    const e = entries[0] as import("./db").TimerEntry;
    expect(e.id).toBe(10);
    expect(e.taskId).toBe(1);
    expect(e.focusDuration).toBe(1500);
    expect(e.breakDuration).toBe(300);
    expect(e.completed).toBe(false);
    expect(e.legacy).toBe(false);
  });

  it("v1 import with orphan entry strips it", async () => {
    const v1Backup: unknown = {
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      tasks: [{ id: 1, taskName: "T", pomoTime: 600, breakTime: 120, rounds: 1, createdAt: new Date() }],
      entries: [
        { id: 1, taskId: 1, runDuration: 600, createdAt: new Date() },
        { id: 2, taskId: 99, runDuration: 300, createdAt: new Date() },
      ],
    };

    const result = await importData(v1Backup as unknown as PomodBackup);
    expect(result.entries).toBe(1);

    const entries = await db.entries.toArray();
    expect(entries).toHaveLength(1);
    expect((entries[0] as import("./db").TimerEntry).taskId).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// describe: Data layer – addEntries saves v2 shape
// ---------------------------------------------------------------------------

describe("addEntries saves v2 shape", () => {
  beforeEach(async () => {
    await clearDB();
  });

  async function seedTask(): Promise<number> {
    await db.tasks.put({
      id: 1,
      taskName: "TestTask",
      pomoTime: 900,
      breakTime: 180,
      rounds: 4,
      createdAt: new Date(),
    });
    return 1;
  }

  it("saves focusDuration + breakDuration separately", async () => {
    const taskId = await seedTask();
    await addEntries({ taskId, focusDuration: 1500, breakDuration: 300 });

    const entries = await db.entries.toArray();
    expect(entries).toHaveLength(1);
    const e = entries[0] as import("./db").TimerEntry;
    expect(e.focusDuration).toBe(1500);
    expect(e.breakDuration).toBe(300);
    expect(e.completed).toBe(false);
    expect(e.legacy).toBe(false);
  });

  it("skips write when both durations are 0", async () => {
    const taskId = await seedTask();
    await addEntries({ taskId, focusDuration: 0, breakDuration: 0 });

    const entries = await db.entries.toArray();
    expect(entries).toHaveLength(0);
  });

  it("auto-completion sets completed = true", async () => {
    const taskId = await seedTask();
    await addEntries({
      taskId,
      focusDuration: 6000,
      breakDuration: 900,
      completed: true,
    });

    const entries = await db.entries.toArray();
    const e = entries[0] as import("./db").TimerEntry;
    expect(e.completed).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// describe: Chart data compatibility (weekly/monthly still minutes)
// ---------------------------------------------------------------------------

describe("getWeeklyData returns minutes for v2 entries", () => {
  afterEach(() => vi.useRealTimers());

  it("sums focusDuration + breakDuration and converts to minutes", () => {
    // Fake "now" so the entry falls on a Sunday in the current week
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-06-15T12:00:00Z")); // Sunday

    const data = [
      {
        id: 1,
        taskId: 1,
        focusDuration: 1500,
        breakDuration: 300,
        createdAt: new Date("2025-06-15T12:00:00Z"),
      },
    ];

    const result = getWeeklyData(data);
    // 1500 + 300 = 1800 sec = 30 minutes
    const sundayData = result.find((r: { name: string; value: number }) => r.name === "Sun");
    expect(sundayData).toBeDefined();
    expect(sundayData!.value).toBe(30);
  });
});

describe("getMonthlyData returns minutes for v2 entries", () => {
  afterEach(() => vi.useRealTimers());

  it("sums focusDuration + breakDuration and converts to minutes", () => {
    // Fake "now" so we're in June 2025
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-06-15T12:00:00Z"));

    const data = [
      {
        id: 1,
        taskId: 1,
        focusDuration: 900,
        breakDuration: 180,
        createdAt: new Date("2025-06-05"),
      },
    ];

    const result = getMonthlyData(data);
    // 900 + 180 = 1080 sec = 18 minutes
    const week0 = result.find((r: { name: string; value: number }) => r.name === "Week 1");
    expect(week0).toBeDefined();
    expect(week0!.value).toBe(18);
  });
});
