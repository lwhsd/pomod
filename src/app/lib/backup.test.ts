import { describe, it, expect, beforeEach } from 'vitest';
import {
  exportData,
  importData,
  validateBackup,
  PomodBackup,
  BACKUP_FORMAT,
  SCHEMA_VERSION,
} from './backup';
import { db } from './db';

// ---------------------------------------------------------------------------
// Helper: seed the DB with known data (explicit IDs for determinism)
// ---------------------------------------------------------------------------

async function seedTasks(): Promise<number[]> {
  return db.transaction('rw', db.tasks, async () => {
    // put() with explicit id overwrites; use it for deterministic IDs
    await db.tasks.put({
      id: 1,
      taskName: 'Test Task 1',
      pomoTime: 1500,
      breakTime: 300,
      rounds: 4,
      createdAt: new Date('2025-01-01T00:00:00Z'),
    });
    await db.tasks.put({
      id: 2,
      taskName: 'Test Task 2',
      pomoTime: 900,
      breakTime: 180,
      rounds: 2,
      createdAt: new Date('2025-06-15T12:00:00Z'),
    });
    return [1, 2];
  });
}

async function seedEntries(taskIds: number[]): Promise<number[]> {
  return db.transaction('rw', db.entries, async () => {
    await db.entries.put({
      id: 1,
      taskId: taskIds[0],
      runDuration: 2400,
      createdAt: new Date('2025-01-01T01:00:00Z'),
    });
    await db.entries.put({
      id: 2,
      taskId: taskIds[1],
      runDuration: 1200,
      createdAt: new Date('2025-06-15T13:00:00Z'),
    });
    return [1, 2];
  });
}

function clearDB(): Promise<void> {
  return db.transaction('rw', [db.tasks, db.entries], async () => {
    await db.tasks.clear();
    await db.entries.clear();
  });
}

// ---------------------------------------------------------------------------
// describe: export / import round-trip
// ---------------------------------------------------------------------------

describe('export/import round-trip', () => {
  beforeEach(async () => {
    await clearDB();
  });

  it('exports tasks and entries with dates as real Date objects', async () => {
    const taskIds = await seedTasks();
    await seedEntries(taskIds);

    const backup = await exportData();

    expect(backup.format).toBe(BACKUP_FORMAT);
    expect(backup.schemaVersion).toBe(SCHEMA_VERSION);
    expect(backup.tasks).toHaveLength(2);
    expect(backup.entries).toHaveLength(2);
    expect(backup.tasks[0].createdAt).toBeInstanceOf(Date);
    expect(backup.entries[0].createdAt).toBeInstanceOf(Date);
  });

  it('round-trip preserves all ids and Date instances', async () => {
    const taskIds = await seedTasks();
    await seedEntries(taskIds);

    // Snapshot the ids
    const backup = await exportData();
    expect(backup.tasks.map(t => t.id)).toEqual([1, 2]);
    expect(backup.entries.map(e => e.id)).toEqual([1, 2]);

    // Clear and re-import
    await clearDB();
    const result = await importData(backup);
    expect(result.tasks).toBe(2);
    expect(result.entries).toBe(2);

    // Verify ids are preserved
    const restoredTasks = await db.tasks.toArray();
    const restoredEntries = await db.entries.toArray();
    expect(restoredTasks.map(t => t.id)).toEqual([1, 2]);
    expect(restoredEntries.map(e => e.id)).toEqual([1, 2]);

    // Verify Date instances survived
    expect(restoredTasks[0].createdAt).toBeInstanceOf(Date);
    expect(restoredEntries[0].createdAt).toBeInstanceOf(Date);
    expect(restoredTasks[0].createdAt.getTime()).toBe(
      new Date('2025-01-01T00:00:00Z').getTime()
    );
  });

  it('replaces existing data on import', async () => {
    await seedTasks();

    const foreignBackup: PomodBackup = {
      format: BACKUP_FORMAT,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      tasks: [
        {
          id: 10,
          taskName: 'Imported',
          pomoTime: 600,
          breakTime: 120,
          rounds: 3,
          createdAt: new Date(),
        },
      ],
      entries: [],
    };

    const result = await importData(foreignBackup);
    expect(result.tasks).toBe(1);

    const tasks = await db.tasks.toArray();
    expect(tasks).toHaveLength(1);
    expect(tasks[0].taskName).toBe('Imported');
    expect(tasks[0].id).toBe(10);
  });
});

// ---------------------------------------------------------------------------
// describe: validation errors
// ---------------------------------------------------------------------------

describe('validateBackup', () => {
  it('rejects non-object', () => {
    expect(validateBackup('not an object')).toEqual({
      ok: false,
      error: 'File does not contain a JSON object.',
    });
    expect(validateBackup(null)).toEqual({
      ok: false,
      error: 'File does not contain a JSON object.',
    });
    expect(validateBackup([])).toEqual({
      ok: false,
      error: 'File does not contain a JSON object.',
    });
  });

  it('rejects missing format marker', () => {
    const res = validateBackup({ format: 'wrong', schemaVersion: 1, exportedAt: '', tasks: [], entries: [] });
    expect(res).toEqual({ ok: false, error: 'Missing format marker "pomod-backup".' });
  });

  it('rejects wrong schema version', () => {
    const res = validateBackup({
      format: BACKUP_FORMAT,
      schemaVersion: 2,
      exportedAt: '',
      tasks: [],
      entries: [],
    });
    expect(res).toEqual({ ok: false, error: `Unsupported schema version 2. Expected 1.` });
  });

  it('rejects missing tasks array', () => {
    const res = validateBackup({
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: '',
      entries: [],
    });
    expect(res).toEqual({ ok: false, error: 'Missing or invalid "tasks" array.' });
  });

  it('rejects missing entries array', () => {
    const res = validateBackup({
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: '',
      tasks: [],
    });
    expect(res).toEqual({ ok: false, error: 'Missing or invalid "entries" array.' });
  });

  it('rejects task with invalid pomoTime', () => {
    const res = validateBackup({
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: '',
      tasks: [{ id: 1, taskName: 'X', pomoTime: 0, breakTime: 60, rounds: 1, createdAt: new Date() }],
      entries: [],
    });
    expect(res).toEqual({ ok: false, error: 'Invalid task at index 0: non-positive pomoTime.' });
  });

  it('rejects entry with non-numeric taskId', () => {
    const res = validateBackup({
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: '',
      tasks: [{ id: 1, taskName: 'X', pomoTime: 600, breakTime: 120, rounds: 1, createdAt: new Date() }],
      entries: [{ id: 1, taskId: 'abc' as unknown as number, runDuration: 600, createdAt: new Date() }],
    });
    // Non-numeric taskId is silently stripped (dirty data handling)
    expect(res).toEqual({
      ok: true,
      data: {
        format: BACKUP_FORMAT,
        schemaVersion: 1,
        exportedAt: expect.any(String),
        tasks: [{ id: 1, taskName: 'X', pomoTime: 600, breakTime: 120, rounds: 1, createdAt: expect.any(Date) }],
        entries: [],
      },
    });
  });

  it('strips orphan entries whose taskId has no matching task', () => {
    const res = validateBackup({
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      tasks: [{ id: 1, taskName: 'X', pomoTime: 600, breakTime: 120, rounds: 1, createdAt: new Date() }],
      entries: [
        { id: 1, taskId: 1, runDuration: 300, createdAt: new Date() },
        { id: 2, taskId: 99, runDuration: 600, createdAt: new Date() },
      ],
    });
    expect(res).toEqual({
      ok: true,
      data: {
        format: BACKUP_FORMAT,
        schemaVersion: 1,
        exportedAt: expect.any(String),
        tasks: [{ id: 1, taskName: 'X', pomoTime: 600, breakTime: 120, rounds: 1, createdAt: expect.any(Date) }],
        entries: [{ id: 1, taskId: 1, runDuration: 300, createdAt: expect.any(Date) }],
      },
    });
  });

  it('strips entries with zero or invalid taskId', () => {
    const res = validateBackup({
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      tasks: [{ id: 1, taskName: 'X', pomoTime: 600, breakTime: 120, rounds: 1, createdAt: new Date() }],
      entries: [
        { id: 1, taskId: 1, runDuration: 300, createdAt: new Date() },
        { id: 2, taskId: 0, runDuration: 900, createdAt: new Date() },
      ],
    });
    expect(res.data?.entries).toEqual([{ id: 1, taskId: 1, runDuration: 300, createdAt: expect.any(Date) }]);
  });

  it('strips entries with zero runDuration', () => {
    const res = validateBackup({
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      tasks: [{ id: 1, taskName: 'X', pomoTime: 600, breakTime: 120, rounds: 1, createdAt: new Date() }],
      entries: [
        { id: 1, taskId: 1, runDuration: 300, createdAt: new Date() },
        { id: 2, taskId: 1, runDuration: 0, createdAt: new Date() },
      ],
    });
    expect(res.data?.entries).toEqual([{ id: 1, taskId: 1, runDuration: 300, createdAt: expect.any(Date) }]);
  });

  it('accepts valid backup with empty arrays', () => {
    const res = validateBackup({
      format: BACKUP_FORMAT,
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      tasks: [],
      entries: [],
    });
    expect(res).toEqual({
      ok: true,
      data: {
        format: BACKUP_FORMAT,
        schemaVersion: 1,
        exportedAt: expect.any(String),
        tasks: [],
        entries: [],
      },
    });
  });
});

// ---------------------------------------------------------------------------
// describe: importData – import with valid data replaces everything
// ---------------------------------------------------------------------------

describe('importData', () => {
  beforeEach(async () => {
    await clearDB();
  });

  it('imports tasks and entries and preserves their ids', async () => {
    const backup: PomodBackup = {
      format: BACKUP_FORMAT,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      tasks: [
        { id: 5, taskName: 'A', pomoTime: 600, breakTime: 120, rounds: 1, createdAt: new Date('2025-03-01') },
      ],
      entries: [
        { id: 7, taskId: 5, runDuration: 300, createdAt: new Date('2025-03-02') },
      ],
    };

    await importData(backup);

    const tasks = await db.tasks.toArray();
    const entries = await db.entries.toArray();
    expect(tasks.map(t => t.id)).toEqual([5]);
    expect(entries.map(e => e.id)).toEqual([7]);
    expect(tasks[0].createdAt).toBeInstanceOf(Date);
    expect(entries[0].createdAt).toBeInstanceOf(Date);
  });
});
