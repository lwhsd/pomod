import { db, Task, TimerEntry, TaskV1, TimerEntryV1 } from "@/app/lib/db";

// ---------------------------------------------------------------------------
// Public helpers – all work with the v2 shape
// ---------------------------------------------------------------------------

async function addtask(task: Task): Promise<number> {
  try {
    return await db.transaction("rw", [db.tasks], async () => {
      const taskId = await db.tasks.put(task);
      return taskId;
    });
  } catch {
    console.log("Error adding a task!!!");
  }
  return -1;
}

/**
 * v2 signature: focusDuration + breakDuration stored separately.
 * completed defaults to false; legacy stays unset (false by omission).
 */
async function addEntries({
  taskId,
  focusDuration,
  breakDuration,
  completed = false,
}: {
  taskId: number;
  focusDuration: number;
  breakDuration: number;
  completed?: boolean;
}): Promise<number | undefined> {
  // Skip write when both durations are zero
  if (focusDuration === 0 && breakDuration === 0) return undefined;

  try {
    return await db.transaction("rw", [db.entries], async () => {
      const entryId = await db.entries.add({
        taskId,
        focusDuration,
        breakDuration,
        completed,
        legacy: false,
        createdAt: new Date(),
      });
      return entryId;
    });
  } catch {
    console.log("Error adding entry!!!");
  }
}

async function deleteTask(taskId: number) {
  try {
    return await db.transaction("rw", [db.tasks], async () => {
      await db.tasks.delete(taskId);
    });
  } catch {
    console.log("Error deleting task!!!");
  }
  return -1;
}

async function getTasks(): Promise<Task[]> {
  try {
    const all = await db.transaction("r", [db.tasks], async () => {
      return await db.tasks.toArray();
    });
    // Defensive filter: skip nested arrays or other unexpected entries
    return all.filter(
      (x) =>
        x && typeof x === "object" && typeof (x as Task).taskName === "string"
    ) as Task[];
  } catch {
    console.log("Error Getting TASK LIST!!");
  }
  return [];
}

/**
 * Returns tasks with their entries, weekly and monthly data.
 * The chart still receives minutes (computed from focus+break or legacy
 * runDuration) so existing chart numbers don't change.
 */
async function getTasksEntries() {
  try {
    const entries = await db.entries.toArray();
    const taskEntriesMap = new Map<number, (TimerEntry | TimerEntryV1)[]>();
    for (const e of entries) {
      const tid = e.taskId;
      const list = taskEntriesMap.get(tid) || [];
      list.push(e);
      taskEntriesMap.set(tid, list);
    }

    const tasks = await db.tasks.toArray();
    const taskEntries: Array<
      Task & {
        entries: (TimerEntry | TimerEntryV1)[];
        weekly?: Array<{ name: string; value: number }>;
        monthly?: Array<{ name: string; value: number }>;
      }
    > = [];

    for (const t of tasks) {
      const tid = (t as Record<string, unknown>).id as number;
      const entries = taskEntriesMap.get(tid) || [];
      taskEntries.push({
        ...t,
        entries,
        weekly: getWeeklyData(entries),
        monthly: getMonthlyData(entries),
      } as (typeof taskEntries)[number]);
    }

    return taskEntries;
  } catch {
    //
  }
}

/**
 * Weekly chart – returns minutes per day-of-week.
 * - v2 entries: (focusDuration + breakDuration) / 60
 * - v1 entries: runDuration / 60
 */
function getWeeklyData(
  data: (TimerEntry | TimerEntryV1)[] | undefined
): Array<{ name: string; value: number }> {
  try {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 7);

    const dayMap = Array.from({ length: 7 }, (_, i) => ({
      name: new Date(startOfWeek.getTime() + i * 86400000).toLocaleDateString(
        "en-US",
        { weekday: "short" }
      ),
      value: 0,
    }));

    for (const x of data ?? []) {
      const date = new Date((x as TimerEntry).createdAt);
      if (date >= startOfWeek && date < endOfWeek) {
        const dayIndex = date.getDay();
        // v2 shape: focusDuration + breakDuration; v1 shape: runDuration
        const totalDuration =
          "runDuration" in x
            ? (x as TimerEntryV1).runDuration
            : (x as TimerEntry).focusDuration + (x as TimerEntry).breakDuration;
        const minutes = Math.round(totalDuration / 60);
        dayMap[dayIndex].value += minutes;
      }
    }

    return dayMap;
  } catch {
    console.log("Error generating weekly data");
    return [];
  }
}

/**
 * Monthly chart – returns minutes per week of month.
 * Same v1/v2 handling as getWeeklyData.
 */
function getMonthlyData(
  data: (TimerEntry | TimerEntryV1)[] | undefined
): Array<{ name: string; value: number }> {
  try {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    const firstOfMonth = new Date(year, month, 1);
    const lastOfMonth = new Date(year, month + 1, 0);

    const totalWeeks = Math.ceil(
      (firstOfMonth.getDate() - 1 + lastOfMonth.getDate()) / 7
    );

    const weekly = Array.from({ length: totalWeeks }, (_, i) => ({
      name: `Week ${i + 1}`,
      value: 0,
    }));

    for (const i of data ?? []) {
      const date = new Date((i as TimerEntry).createdAt);

      if (date.getFullYear() === year && date.getMonth() === month) {
        const dayOfMonth = date.getDate();
        const weekIdx = Math.floor((dayOfMonth - 1) / 7);
        // v2 shape: focusDuration + breakDuration; v1 shape: runDuration
        const totalDuration =
          "runDuration" in i
            ? (i as TimerEntryV1).runDuration
            : (i as TimerEntry).focusDuration + (i as TimerEntry).breakDuration;
        const minutes = Math.round(totalDuration / 60);
        weekly[weekIdx].value += minutes;
      }
    }

    return weekly;
  } catch {
    console.log("Error generating monthly data");
    return [];
  }
}

export { deleteTask, addtask, addEntries, getTasks, getTasksEntries, getWeeklyData, getMonthlyData };
