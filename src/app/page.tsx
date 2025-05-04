'use client'
import { useState } from 'react';
import Timer from '@/app/ui/timer'
import SetTimer from '@/app/ui/SetTimer'
import styles from '@/app/ui/timer.module.css'

export default function Home() {

  const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
  const [timerValue, setTimerValue] = useState<{
    taskName: string
    pomoTime: number
    breakTime: number
  }>({
    taskName: '',
    pomoTime: 0,
    breakTime: 0,
  });


  const handleSubmit = (value: { taskName: string; pomoTime: number; breakTime: number }) => {
    console.log('Task Name:', value.taskName);
    console.log('Timer:', value.pomoTime);

    setTimerValue(value)
    setIsDialogOpen(false);
  };

  return (
    <div className="grid grid-rows-[20px_1fr_20px] items-center justify-items-center min-h-screen p-8 pb-20 gap-16 sm:p-20 font-[family-name:var(--font-geist-sans)]">
      <main className="flex flex-col gap-[10px] row-start-2 items-center">
        <svg className={styles.progressring} width="300" height="300">
          <circle className={styles.ringbg} cx="150" cy="150" r="140" />
          <circle className={styles.ringprogress} cx="150" cy="150" r="140" />
        </svg>
        <button
          onClick={() => setIsDialogOpen(true)}
          className={`${styles.button} ${styles.secondary} rounded-full border border-solid border-transparent transition-colors flex items-center justify-center text-background gap-2 hover:bg-[#383838] dark:hover:bg-[#ccc] font-medium text-sm sm:text-base h-10 sm:h-12 px-4 sm:px-5`}
        >
          <SettingsIcon />
          Set Timer
        </button>
        <Timer value={timerValue} onSessionEnd={() => console.log("Pomodoro Ends")} onBreakEnd={() => console.log("Breaks End")} />

        {isDialogOpen && (
          <SetTimer
            onSubmit={handleSubmit}
            onCancel={() => setIsDialogOpen(false)}
          />
        )}
      </main>
      <footer className="row-start-3 flex gap-[24px] flex-wrap items-center justify-center">
      </footer>
    </div>
  );
}

function SettingsIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="size-5">
      <path d="M10 3.75a2 2 0 1 0-4 0 2 2 0 0 0 4 0ZM17.25 4.5a.75.75 0 0 0 0-1.5h-5.5a.75.75 0 0 0 0 1.5h5.5ZM5 3.75a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1 0-1.5h1.5a.75.75 0 0 1 .75.75ZM4.25 17a.75.75 0 0 0 0-1.5h-1.5a.75.75 0 0 0 0 1.5h1.5ZM17.25 17a.75.75 0 0 0 0-1.5h-5.5a.75.75 0 0 0 0 1.5h5.5ZM9 10a.75.75 0 0 1-.75.75h-5.5a.75.75 0 0 1 0-1.5h5.5A.75.75 0 0 1 9 10ZM17.25 10.75a.75.75 0 0 0 0-1.5h-1.5a.75.75 0 0 0 0 1.5h1.5ZM14 10a2 2 0 1 0-4 0 2 2 0 0 0 4 0ZM10 16.25a2 2 0 1 0-4 0 2 2 0 0 0 4 0Z" />
    </svg>
  );
}
