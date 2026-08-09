import { useState, useEffect, useCallback, useMemo } from 'react';
import styles from '@/app/ui/timer.module.css'
import animate from '@/app/styles/animations.module.css';
import DurationPicker, { Duration } from '@/app/ui/DurationPicker'
import Button from '@/app/ui/Button';
import { Task, addtask, getTasks } from '../lib';
import Dropdown, { Option } from './Dropdown';
import { clsx } from "clsx";
import { X } from 'lucide-react';

type SetTimerProps = {
    onSubmit: (value: { id?: number, taskName: string; rounds: number; pomoTime: number; breakTime: number, taskId: number }) => void
    onCancel: () => void;
};

export default function SetTimer({ onSubmit, onCancel }: SetTimerProps) {

    const [tasks, setTasks] = useState<Task[]>([]);
    const [selected, setSelected] = useState<Option | null>(null)
    const [isSelectTask, setIsSelectTask] = useState<boolean>(false)
    const [isLoading, setIsLoading] = useState<boolean>(false)
    const [error, setError] = useState<string | null>('')

    const [formState, setFormState] = useState<
        {
            id: number | undefined;
            taskName: string;
            pomodoro: Duration;
            breakDuration: Duration;
            rounds: number;
        }>(({
            id: undefined,
            taskName: '',
            pomodoro: { hours: 0, minutes: 0, seconds: 0 },
            breakDuration: { hours: 0, minutes: 0, seconds: 0 },
            rounds: 1
        }))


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
            } catch (error) {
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

    const populateSettingForm = (value: Task) => {

        const pomod = formattedTime(value?.pomoTime)
        const breakT = formattedTime(value?.breakTime)

        setFormState({
            id: value?.id,
            taskName: value?.taskName,
            pomodoro: pomod,
            breakDuration: breakT,
            rounds: value?.rounds
        })
    }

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
    }, [selected, tasks])


    const formattedTime = (num: number) => {
        const hours = Math.floor(num / 3600);
        const minutes = Math.floor((num % 3600) / 60);
        const seconds = num % 60;

        return { hours, minutes, seconds }
    }

    return (
        <div className={clsx(`${styles.settimer} fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50`)}>
            <div className={clsx(`${styles.settimer, animate.bounceModal} bg-white p-6 rounded-lg shadow-lg w-90 flex flex-col`)}>

                <button
                    onClick={onCancel}
                    className="absolute -top-3 -right-3 w-12 h-12 
                        rounded-full bg-gray-100 hover:bg-gray-200 
                        flex items-center justify-center border border-gray-300 
                        transition-colors cursor-pointer"
                    aria-label="Close dialog"
                >
                    <X size={24} color={'var(--accent-highlight)'} />
                </button>
                <div className="flex text-timer-highlight justify-center">
                    <h2 className="text-lg font-bold">Settings</h2>
                </div>

                {isLoading && <p className="text-blue-500 text-sm my-2">Loading tasks...</p>}
                {error && <p className="text-red-500 text-sm my-2">{error}</p>}

                {isSelectTask ? (
                    <div className='mt-4'>
                        <Dropdown
                            options={taskOptions}
                            selected={selected}
                            onSelect={(opt) => setSelected(opt)}
                        />

                        <button
                            className={'flex text-right w-full text-blue-500 cursor-pointer hover:text-gray-600 pr-2 pb-2 pt-3 justify-end '}
                            onClick={handleNewTask}

                        >
                            New task ...
                        </button>
                    </div>

                ) : (
                    <>
                        <input
                            type="string"
                            placeholder="Task name"
                            value={formState.taskName}
                            onChange={(e) => setFormState({ ...formState, taskName: e.target.value })}
                            className={`${styles.input} text-gray-600 border border-gray-200 p-2 rounded w-full mb-2 mt-4`}
                        />
                        {tasks?.length >= 1 ? (
                            <button
                                className={'flex text-right w-full text-blue-500 cursor-pointer hover:text-gray-600 pr-2 pb-2 justify-end '}
                                onClick={handleSelectTask}
                            >
                                Select task ...
                            </button>
                        ) : ""}

                    </>
                )}

                <div className="flex items-center gap-2 text-gray-600 mt-2 pl-2">
                    <label htmlFor="rounds" className="text-md text-left whitespace-nowrap">Rounds</label>
                    <input
                        type="number"
                        min={1}
                        value={formState.rounds}
                        onChange={(e) => setFormState({ ...formState, rounds: parseInt(e.target.value) || 1 })}
                        className="flex-1 w-10 border-gray-200 border rounded p-1 text-center"
                    />
                </div>

                <div className='item-center text-gray-600 mt-2'>
                    <span className='flex text-gray-600 pt-4 pb-2 gap-2'>
                        <TimerIcon />
                        <label className="text-md">Pomodoro</label>
                    </span>
                    <DurationPicker value={formState.pomodoro} onChange={(value) => setFormState({ ...formState, pomodoro: value })} />

                    <span className='flex text-gray-600 pt-4 pb-2 gap-2'>
                        <TimerIcon />
                        <label className="text-md">Break</label>
                    </span>
                    <DurationPicker value={formState.breakDuration} onChange={(value) => setFormState({ ...formState, breakDuration: value })} />
                </div>


                <div className="flex space-x-2 justify-center mt-4">

                    <Button
                        className={`${styles.button} bg-timer-highlight text-white px-4 py-2`}
                        onClick={handleSubmit}
                        label={'submit'}
                        icon={<SubmitIcon />}
                        disabled={isLoading}
                    />


                    {/* <Button
                        className={`${styles.button} bg-red-500 text-white px-4 py-2`}
                        onClick={onCancel}
                        label={'cancel'}
                        icon={<CancelIcon />}
                        disabled={isLoading}
                    /> */}
                </div>
            </div>
        </div >
    );
}

function SubmitIcon() {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="size-6">
            <path fillRule="evenodd" d="M19.916 4.626a.75.75 0 0 1 .208 1.04l-9 13.5a.75.75 0 0 1-1.154.114l-6-6a.75.75 0 0 1 1.06-1.06l5.353 5.353 8.493-12.74a.75.75 0 0 1 1.04-.207Z" clipRule="evenodd" />
        </svg>
    )
}

function CancelIcon() {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="size-6">
            <path fillRule="evenodd" d="M5.47 5.47a.75.75 0 0 1 1.06 0L12 10.94l5.47-5.47a.75.75 0 1 1 1.06 1.06L13.06 12l5.47 5.47a.75.75 0 1 1-1.06 1.06L12 13.06l-5.47 5.47a.75.75 0 0 1-1.06-1.06L10.94 12 5.47 6.53a.75.75 0 0 1 0-1.06Z" clipRule="evenodd" />
        </svg>
    )
}

function TimerIcon() {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="size-5">
            <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-13a.75.75 0 0 0-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 0 0 0-1.5h-3.25V5Z" clipRule="evenodd" />
        </svg>
    )
}

function SettingIcon() {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="size-6">
            <path d="M17.004 10.407c.138.435-.216.842-.672.842h-3.465a.75.75 0 0 1-.65-.375l-1.732-3c-.229-.396-.053-.907.393-1.004a5.252 5.252 0 0 1 6.126 3.537ZM8.12 8.464c.307-.338.838-.235 1.066.16l1.732 3a.75.75 0 0 1 0 .75l-1.732 3c-.229.397-.76.5-1.067.161A5.23 5.23 0 0 1 6.75 12a5.23 5.23 0 0 1 1.37-3.536ZM10.878 17.13c-.447-.098-.623-.608-.394-1.004l1.733-3.002a.75.75 0 0 1 .65-.375h3.465c.457 0 .81.407.672.842a5.252 5.252 0 0 1-6.126 3.539Z" />
            <path fillRule="evenodd" d="M21 12.75a.75.75 0 1 0 0-1.5h-.783a8.22 8.22 0 0 0-.237-1.357l.734-.267a.75.75 0 1 0-.513-1.41l-.735.268a8.24 8.24 0 0 0-.689-1.192l.6-.503a.75.75 0 1 0-.964-1.149l-.6.504a8.3 8.3 0 0 0-1.054-.885l.391-.678a.75.75 0 1 0-1.299-.75l-.39.676a8.188 8.188 0 0 0-1.295-.47l.136-.77a.75.75 0 0 0-1.477-.26l-.136.77a8.36 8.36 0 0 0-1.377 0l-.136-.77a.75.75 0 1 0-1.477.26l.136.77c-.448.121-.88.28-1.294.47l-.39-.676a.75.75 0 0 0-1.3.75l.392.678a8.29 8.29 0 0 0-1.054.885l-.6-.504a.75.75 0 1 0-.965 1.149l.6.503a8.243 8.243 0 0 0-.689 1.192L3.8 8.216a.75.75 0 1 0-.513 1.41l.735.267a8.222 8.222 0 0 0-.238 1.356h-.783a.75.75 0 0 0 0 1.5h.783c.042.464.122.917.238 1.356l-.735.268a.75.75 0 0 0 .513 1.41l.735-.268c.197.417.428.816.69 1.191l-.6.504a.75.75 0 0 0 .963 1.15l.601-.505c.326.323.679.62 1.054.885l-.392.68a.75.75 0 0 0 1.3.75l.39-.679c.414.192.847.35 1.294.471l-.136.77a.75.75 0 0 0 1.477.261l.137-.772a8.332 8.332 0 0 0 1.376 0l.136.772a.75.75 0 1 0 1.477-.26l-.136-.771a8.19 8.19 0 0 0 1.294-.47l.391.677a.75.75 0 0 0 1.3-.75l-.393-.679a8.29 8.29 0 0 0 1.054-.885l.601.504a.75.75 0 0 0 .964-1.15l-.6-.503c.261-.375.492-.774.69-1.191l.735.267a.75.75 0 1 0 .512-1.41l-.734-.267c.115-.439.195-.892.237-1.356h.784Zm-2.657-3.06a6.744 6.744 0 0 0-1.19-2.053 6.784 6.784 0 0 0-1.82-1.51A6.705 6.705 0 0 0 12 5.25a6.8 6.8 0 0 0-1.225.11 6.7 6.7 0 0 0-2.15.793 6.784 6.784 0 0 0-2.952 3.489.76.76 0 0 1-.036.098A6.74 6.74 0 0 0 5.251 12a6.74 6.74 0 0 0 3.366 5.842l.009.005a6.704 6.704 0 0 0 2.18.798l.022.003a6.792 6.792 0 0 0 2.368-.004 6.704 6.704 0 0 0 2.205-.811 6.785 6.785 0 0 0 1.762-1.484l.009-.01.009-.01a6.743 6.743 0 0 0 1.18-2.066c.253-.707.39-1.469.39-2.263a6.74 6.74 0 0 0-.408-2.309Z" clipRule="evenodd" />
        </svg>
    )
}
