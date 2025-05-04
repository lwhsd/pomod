'use client'

import styles from '@/app/ui/timer.module.css'
import { clsx } from 'clsx';
import { useEffect, useState } from 'react';


type TimerProps = {
    value: {
        taskName: string
        pomoTime: number
        breakTime: number
    };
    onSessionEnd?: () => void
    onBreakEnd?: () => void
}

export default function Timer({ value, onSessionEnd, onBreakEnd }: TimerProps) {
    const [seconds, setSeconds] = useState(0)
    const [isRunning, setIsRunning] = useState(false)
    const [breaks, setBreaks] = useState(0)
    const [isBreaks, setIsBreaks] = useState(false)


    useEffect(() => {
        if (value.pomoTime !== seconds) setSeconds(value.pomoTime)
        if (value.breakTime !== breaks) setBreaks(value.breakTime)
    }, [value.breakTime, value.pomoTime])

    useEffect(() => {

        if (value != undefined) {
            setSeconds(value.pomoTime)
            setBreaks(value.breakTime)
        }

        if (!isRunning && !isBreaks) return

        const interval = setInterval(() => {

            if (!isBreaks) {
                setSeconds((prev) => {
                    if (prev > 0) {
                        return prev - 1
                    } else {
                        clearInterval(interval)
                        setIsRunning(false)
                        setIsBreaks(true)
                        onSessionEnd?.()
                        return 0
                    }
                })
            } else {
                setBreaks((prev) => {
                    if (prev > 0) {
                        return prev - 1
                    } else {
                        clearInterval(interval)
                        setIsBreaks(false)
                        onBreakEnd?.()
                        return 0
                    }
                })
            }

        }, 1000)

        return () => clearInterval(interval);
    }, [isBreaks, isRunning, value])


    const handleStart = () => setIsRunning(true)
    const handleStop = () => setIsRunning(false)

    return (
        <>

            <div className={`${styles.timercontainer} ${isBreaks ? 'bg-gray-100' : ''} sm:w-96`} >
               
                <div className={clsx(`${styles.timerdisplay} text-center mb-4`)} id="timer">


                    {formatTime(isBreaks ? breaks : seconds)}
                </div>
            </div>

            <div className="flex gap-4 items-center flex-col sm:flex-row ">
                {!isRunning ? (
                    <button
                        className={`${styles.button} ${styles.primary} flex items-center justify-center bg-foreground text-background gap-2 hover:bg-[#383838] dark:hover:bg-[#ccc] font-medium text-sm sm:text-base h-10 sm:h-12 px-4 sm:px-5 `}
                        onClick={handleStart}
                    >
                        <PlayIcon /> Start
                    </button>
                ) : (

                    <button
                        className={`${styles.button} flex items-center justify-center bg-foreground text-background gap-2 hover:bg-[#383838] dark:hover:bg-[#ccc] font-medium text-sm sm:text-base h-10 sm:h-12 px-4 sm:px-5`}
                        onClick={handleStop}
                    >
                        <StopIcon />  Stop
                    </button>

                )}
            </div>
        </>

    )
}

// Helper function
function formatTime(totalSeconds: number) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return (<>
        <span className={clsx(styles.digit)} id="hour-ones">{String(hours).padStart(2, '0')}</span>
        <span className={clsx(styles.colon)}>:</span>
        <span className={clsx(styles.digit)} id="min-ones">{String(minutes).padStart(2, '0')}</span>
        <span className={clsx(styles.colon)}>:</span>
        <span className={clsx(styles.digit)} id="sec-ones">{String(seconds).padStart(2, '0')}</span>
    </>);
}


function PlayIcon() {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="size-5">
            <path d="M6.3 2.84A1.5 1.5 0 0 0 4 4.11v11.78a1.5 1.5 0 0 0 2.3 1.27l9.344-5.891a1.5 1.5 0 0 0 0-2.538L6.3 2.841Z" />
        </svg>

    );
}

function StopIcon() {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="size-5">
            <path d="M5.25 3A2.25 2.25 0 0 0 3 5.25v9.5A2.25 2.25 0 0 0 5.25 17h9.5A2.25 2.25 0 0 0 17 14.75v-9.5A2.25 2.25 0 0 0 14.75 3h-9.5Z" />
        </svg>

    );
}