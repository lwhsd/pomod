import { useState, useEffect, useCallback, useMemo } from 'react';
import animate from '@/app/styles/animations.module.css';
import DurationPicker, { Duration } from '@/app/ui/DurationPicker';
import { Task, addtask, getTasks, deleteTask } from '../lib';
import Dropdown, { Option } from './Dropdown';
import { clsx } from "clsx";

type SetTimerProps = {
    onSubmit: (value: { id?: number, taskName: string; rounds: number; pomoTime: number; breakTime: number, taskId: number }) => void
    onCancel: () => void;
};

export default function SetTimer({ onSubmit, onCancel }: SetTimerProps) {

    const [tasks, setTasks] = useState<Task[]>([]);
    const [selected, setSelected] = useState<Option | null>(null)
    const [isSelectTask, setIsSelectTask] = useState<boolean>(false)
    const [isLoading, setIsLoading] = useState<boolean>(false)
    const [error, setError] = useState<string | null>(null)

    const [formState, setFormState] = useState<
        {
            id: number | undefined;
            taskName: string;
            pomodoro: Duration;
            breakDuration: Duration;
            rounds: number;
        }>({
            id: undefined,
            taskName: '',
            pomodoro: { hours: 0, minutes: 0, seconds: 0 },
            breakDuration: { hours: 0, minutes: 0, seconds: 0 },
            rounds: 1
        })


    const taskOptions = useMemo<Option[]>(
        () => tasks.map(t => ({
            id: t.id!,
            value: t.taskName,
            label: t.taskName
        })), [tasks]
    );

    const isFormvalid = useMemo(() => {
        const pomoTime = (formState.pomodoro?.hours ?? 0) * 3600 + (formState.pomodoro?.minutes ?? 0) * 60 + (formState.pomodoro?.seconds ?? 0)
        const breakTime = (formState.breakDuration?.hours ?? 0) * 3600 + (formState.breakDuration?.minutes ?? 0) * 60 + (formState.breakDuration?.seconds ?? 0)

        return formState.taskName !== '' && formState.rounds >= 1 && pomoTime > 0 && breakTime > 0;
    }, [formState])

    useEffect(() => {
        async function fetchTask() {
            try {
                setIsLoading(true)
                const taskList = await getTasks()
                setTasks(taskList)
            } catch {
                setError('Failed to load tasks')
            } finally {
                setIsLoading(false)
            }
        }

        fetchTask();
    }, [])

    const handleSubmit = async () => {

        if (!isFormvalid) {
            setError("Form validation failed. Please fill all fields.")
            return;
        }

        setIsLoading(true);
        setError(null);

        const pomoTime = (formState.pomodoro?.hours ?? 0) * 3600 + (formState.pomodoro?.minutes ?? 0) * 60 + (formState.pomodoro?.seconds ?? 0)
        const breakTime = (formState.breakDuration?.hours ?? 0) * 3600 + (formState.breakDuration?.minutes ?? 0) * 60 + (formState.breakDuration?.seconds ?? 0)

        if (!isNaN(pomoTime) && !isNaN(breakTime)) {
            const taskId = await addtask({ id: formState.id, taskName: formState?.taskName, pomoTime, breakTime, rounds: formState?.rounds, createdAt: new Date() });
            onSubmit({
                id: formState.id,
                taskName: formState.taskName,
                rounds: formState.rounds,
                pomoTime,
                breakTime,
                taskId,
            });
        }
    };

    const populateSettingForm = useCallback((value: Task) => {
        const pomod = formattedTime(value?.pomoTime)
        const breakT = formattedTime(value?.breakTime)

        setFormState({
            id: value?.id,
            taskName: value?.taskName,
            pomodoro: pomod,
            breakDuration: breakT,
            rounds: value?.rounds
        })
    }, [])

    const handleSelectTask = useCallback(() => {
        setIsSelectTask(true)
        if (tasks?.length > 0 && taskOptions[0]) {
            const selectedtask = tasks?.find(t => t.id === taskOptions[0].id)
            if (selectedtask) {
                setSelected({ id: selectedtask?.id, label: selectedtask.taskName, value: selectedtask.taskName })
                populateSettingForm(selectedtask)
            }
        }
    }, [taskOptions, tasks, populateSettingForm])


    const handleDelete = useCallback((option: Option) => {
        if (option.id) { 
            deleteTask(option.id)

            setTasks((prev) => prev.filter(t => t.id !== option.id))
        }    
    }, [])

    const handleNewTask = useCallback(() => {
        setIsSelectTask(false)
        setSelected(null)

        setFormState({
            id: undefined,
            taskName: '',
            pomodoro: { hours: 0, minutes: 0, seconds: 0 },
            breakDuration: { hours: 0, minutes: 0, seconds: 0 },
            rounds: 1
        })
    }, [])

    useEffect(() => {
        if (selected?.id) {
            const selectedtask = tasks?.find(t => t.id === selected.id)
            if (selectedtask) populateSettingForm(selectedtask)
        }
    }, [selected, tasks, populateSettingForm])


    const formattedTime = (num: number) => {
        const hours = Math.floor(num / 3600);
        const minutes = Math.floor((num % 3600) / 60);
        const seconds = num % 60;

        return { hours, minutes, seconds }
    }
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 
            backdrop-blur-xs p-4 animate-in fade-in duration-200">

            <div className={clsx(animate.bounceModal, 'w-full max-w-[420px] bg-timer-surface text-timer-text border  border-timer-highlight rounded-2xl shadow-xl overflow-hidden flex flex-col')}>

                <div className="flex items-center justify-between px-6 py-4 border-b border-timer-highlight">
                    <h2 className="text-base font-semibold tracking-wide">Settings</h2>
                    <button
                        onClick={onCancel}
                        className="p-1.5 rounded-lg text-timer-muted hover:text-timer-text hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                        aria-label="Close settings"
                    >
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M18 6L6 18M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* {isLoading && <p className="text-blue-500 text-sm my-2">Loading tasks...</p>}
                {error && <p className="text-red-500 text-sm my-2">{error}</p>} */}


                <div className="p-6 space-y-5 text-sm">

                    {isSelectTask ? (
                        <div className="space-y-1.5">
                            <div className="flex justify-between items-center">
                                <label htmlFor="taskName" className="font-medium text-timer-text mb-1">
                                    Task Name
                                </label>
                                <button
                                    type="button"
                                    className="text-xs font-medium text-timer-accent 
                                        hover:underline"
                                    onClick={handleNewTask}
                                >
                                    New task ...
                                </button>
                            </div>
                            <Dropdown
                                options={taskOptions}
                                selected={selected}
                                onSelect={(opt) => setSelected(opt)}
                                onDelete={handleDelete}
                            />
                        </div>

                    ) : (
                        <div className="space-y-1.5">
                            <div className="flex justify-between items-center">
                                <label htmlFor="taskName" className="font-medium text-timer-text mb-1">
                                    Task Name
                                </label>
                                <button
                                    type="button"
                                    className="text-xs font-medium text-timer-accent 
                                        hover:underline"
                                    onClick={handleSelectTask}
                                >
                                    Select task...
                                </button>
                            </div>
                            <input
                                id="taskName"
                                type="text"
                                placeholder="What are you focusing on?"
                                value={formState.taskName}
                                onChange={(e) => setFormState({ ...formState, taskName: e.target.value })}
                                className="w-full px-3.5 py-2.5 rounded-xl bg-timer-bg border 
                                    border-timer-highlight text-timer-text placeholder:text-timer-muted 
                                    focus:outline-none focus:ring-2 focus:ring-timer-accent/50 transition-all"
                            />
                        </div>
                    )}

                    {/* Rounds Input */}
                    <div className="flex items-center justify-between">
                        <label htmlFor="rounds" className="font-medium text-timer-text">
                            Target Rounds
                        </label>
                        <input
                            id="rounds"
                            type="number"
                            min="1"
                            max="12"
                            value={formState.rounds}
                            onChange={(e) => setFormState({ ...formState, rounds: parseInt(e.target.value) || 1 })}
                            className="w-20 px-3 py-1.5 text-center rounded-xl bg-timer-bg border border-timer-highlight text-timer-text font-medium focus:outline-none focus:ring-2 focus:ring-timer-accent/50 transition-all"
                        />
                    </div>

                    <hr className="border-timer-highlight" />

                    {/* Pomodoro Duration Settings */}
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 font-medium text-timer-text">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" className="text-timer-accent">
                                <circle cx="12" cy="12" r="10" />
                                <polyline points="12 6 12 12 16 14" />
                            </svg>
                            <span>Pomodoro Duration</span>
                        </div>

                        <DurationPicker value={formState.pomodoro} onChange={(value) => setFormState({ ...formState, pomodoro: value })} />

                    </div>

                    {/* Break Duration Settings */}
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 font-medium text-timer-text">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" className="text-timer-accent">
                                <path d="M18 8h1a4 4 0 010 8h-1" />
                                <path d="M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8z" />
                            </svg>
                            <span>Break Duration</span>
                        </div>


                        <DurationPicker value={formState.breakDuration} onChange={(value) => setFormState({ ...formState, breakDuration: value })} />
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-2">

                        {isLoading && <p className="text-blue-500 text-sm my-2">Loading tasks...</p>}
                        {error && <p className="text-red-500 text-sm my-2">{error}</p>}

                        <button
                            type="submit"
                            className="w-full py-2.5 rounded-xl bg-timer-accent text-white font-medium flex items-center justify-center gap-2 shadow-sm hover:opacity-90 active:scale-[0.98] transition-all"
                            onClick={handleSubmit}
                            disabled={isLoading}
                        >
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                            <span>Save Settings</span>
                        </button>
                    </div>

                </div>

            </div>

        </div>
    );
}
