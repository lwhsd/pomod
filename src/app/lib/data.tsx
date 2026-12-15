import { db, Task, TimerEntry } from '@/app/lib/db'


async function addtask(task: Task): Promise<number> {
    try {
        return await db.transaction('rw', [db.tasks], async () => {
            const taskId = await db.tasks.put(task)
            return taskId;
        });

    } catch (error) {
        console.log("Error adding  a task!!!");
    }
    return -1;
}

async function addEntries({ taskId, runDuration }: { taskId: number, runDuration: number }) {
    try {
        return await db.transaction('rw', [db.entries], async () => {
            const entryId = await db.entries.add({
                taskId,
                runDuration,
                createdAt: new Date()
            })
            return entryId;
        })
    } catch (error) {
        console.log("Error adding entry!!!")
    }
}

async function deleteTask(taskId: number) {
    try {
        return await db.transaction('rw', [db.tasks], async () => {
            await db.tasks.delete(taskId);
        })
    } catch (error) {
        console.log("Error deleting task!!!");
    }
    return -1;
}  

async function getTasks(): Promise<Task[]> {
    try {
        return await db.transaction('r', [db.tasks], async () => {
            return await db.tasks.toArray();
        })
    } catch (error) {
        console.log("Error:", error)
        console.log("Error Getting TASK LIST!!")
    }
    return []
}

async function getTasksEntries() {

    try {
        const entriesMap = new Map<number | undefined, TimerEntry[]>()
        const entries = await db.entries.toArray()
        const taskIds = [...new Set(entries.map(x => x.taskId))]

        const tasks = await db.tasks.where('id').anyOf(taskIds).toArray()
        entries.forEach(e => entriesMap.set(e.taskId, entries.filter(i => i.taskId === e.taskId)))


        const taskEntries = tasks.map(t => ({
            ...t,
            entries: entriesMap.get(t.id),
            weekly: getWeeklyData(entriesMap.get(t.id)),
            monthly: getMonthlyData(entriesMap.get(t.id))
        }))

        return taskEntries
    } catch (error) {

    }
}

function getWeeklyData(data: TimerEntry[] | undefined) {
    try {
        const now = new Date()
        const startOfWeek = new Date(now)
        startOfWeek.setDate(now.getDate() - now.getDay());
        startOfWeek.setHours(0, 0, 0, 0)

        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 7);

        const dayMap = Array.from({ length: 7 }, (_, i) => ({
            name: new Date(startOfWeek.getTime() + i * 86400000).toLocaleDateString('en-US', { weekday: 'short' }),
            value: 0
        }));

        for (const x of data ?? []) {
            const date = new Date(x.createdAt)
            if (date >= startOfWeek && date < endOfWeek) {
                const dayIndex = date.getDay()
                const minutes = Math.round(x.runDuration / 60)
                dayMap[dayIndex].value += minutes
            }
        }

        return dayMap
    } catch (error) {
        console.log("Error generating weekly data")
    }
}

function getMonthlyData(data: TimerEntry[] | undefined) {
    try {

        const now = new Date()
        const year = now.getFullYear()
        const month = now.getMonth()

        const firstOfMonth = new Date(year, month, 1)
        const lastOfMonth = new Date(year, month + 1, 0)

        const totalWeeks = Math.ceil((firstOfMonth.getDate() - 1 + lastOfMonth.getDate()) / 7)

        const weekly = Array.from({ length: totalWeeks }, (_, i) => ({
            name: `Week ${i + 1}`,
            value: 0
        }))

        for (const i of data ?? []) {
            const date = new Date(i.createdAt)

            if (date.getFullYear() === year && date.getMonth() === month) {

                const dayOfMonth = date.getDate()
                const weekIdx = Math.floor((dayOfMonth - 1) / 7)
                const minutes = Math.round(i.runDuration / 60)
                weekly[weekIdx].value += minutes

            }
        }

        return weekly
    } catch (error) {

    }
}


export { deleteTask, addtask, addEntries, getTasks, getTasksEntries, getWeeklyData, getMonthlyData }