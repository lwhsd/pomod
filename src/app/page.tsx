'use client'
import { useState } from 'react';
import { Timer, SetTimer, ProgressRing, QuickChart, Button } from '@/app/ui'
import styles from '@/app/ui/timer.module.css'
import { clsx } from "clsx";

export default function Home() {

  const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
  const [isQuickChart, setIsQuickChart] = useState<boolean>(false);
  const [timerValue, setTimerValue] = useState<{
    taskName: string
    rounds: number
    pomoTime: number
    breakTime: number
    taskId: number
  }>({
    taskName: '',
    rounds: 1,
    pomoTime: 0,
    breakTime: 0,
    taskId: 0
  });

  const [progress, setProgress] = useState(0); // 0 to 1
  const [isSessionSate, setSessionState] = useState({ isActive: false, isBreak: false }); // 0 to 1
  const handleSubmit = (value: { taskName: string; rounds: number; pomoTime: number; breakTime: number; taskId: number }) => {
    setTimerValue(value)
    setIsDialogOpen(false);
  };

  const taskLabel = timerValue?.taskName + ' is in progress...'
  const backgroundCircularColor = isSessionSate.isActive && isSessionSate.isBreak ? 'white' : 'none';

  return (
    <div className="grid grid-rows-[auto_1fr_auto] items-center justify-items-center min-h-screen p-8 pb-20 gap-4 sm:px-20 font-[family-name:var(--font-geist-sans)]">

      <div>
        <Button
          className={styles.lightCol}
          onClick={() => setIsQuickChart(true)}
          label=""
          img={{ path: 'graphic-bw.svg', height: 28, width: 28 }}
          round
        />
      </div>
      <main className="flex flex-col items-center gap-4 row-start-2">

        {isSessionSate.isActive && timerValue?.taskName ?
          <div className={`${styles.flip} text-lg text-white mb-2 text-[30px] `}>
            {taskLabel && [...taskLabel].map((x, i) => (
              <span key={i} style={{ '--i': i + 1 } as React.CSSProperties}>
                {x}
              </span>
            ))}
          </div>
          : ""}

        {/* This div is used to wrap the absolute css value from ProgresRing */}
        <div className="relative w-[428px] h-[428px] flex items-center justify-center">
          <ProgressRing progress={progress} color={backgroundCircularColor} />

          <div className="absolute z-30 flex flex-col items-center">
            {!isSessionSate.isActive && (
              <Button
                className={clsx(styles.secondary)}
                onClick={() => setIsDialogOpen(true)}
                label="Set Timer"
                icon={<SettingsIcon />}
              />
            )}
            <Timer
              value={timerValue}
              onProgressUpdate={setProgress}
              onSessionState={setSessionState}
            />
          </div>
        </div>

        {isDialogOpen && (
          <SetTimer
            onSubmit={handleSubmit}
            onCancel={() => setIsDialogOpen(false)}
          />
        )}

        {isQuickChart && (
          <QuickChart
            onClose={() => setIsQuickChart(false)} />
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
