import Dexie, { Table } from "dexie";

export interface Task {
    id?: number;
    taskName: string;
    pomoTime: number;
    breakTime: number;
    rounds: number;
    createdAt: Date;  
}

export interface TimerEntry {
    id?: number;
    taskId: number;
    runDuration: number;
    createdAt: Date;
}

class PomodDB extends Dexie {

    tasks!: Table<Task, number>;
    entries!: Table<TimerEntry, number>;

    constructor() {
        super('PomodDB');
        this.version(1).stores({
            tasks: '++id, taskName, pomoTime, breakTime, round, createdAt',
            entries: '++id, taskId, runDuration, createdAt'
        });
    }

}

export const db = new PomodDB()