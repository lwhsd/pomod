'use client'
import { useState } from 'react';
import { Timer, SetTimer, ProgressRing, QuickChart, Button } from '@/app/ui'
import TaskGearIcon from './ui/TaskGearIcon';
import { ChartIcon, SettingsIcon } from './ui/TimerIcons';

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

  const tn = timerValue?.taskName
  const taskLabel = tn.charAt(0).toUpperCase() + tn.slice(1)

  return (
    <div
      className={`min-h-screen w-full flex flex-col items-center 
        pt-40 sm:pt-48 md:pt-56
        transition-colors duration-500 text-timer-text bg-timer-bg
        ${isSessionSate.isActive && isSessionSate.isBreak ? 'mode-break' : ''} 
        ${isSessionSate.isActive && !isSessionSate.isBreak ? 'mode-focus' : ''}
      `}
    >
      <header className="absolute top-6 w-full max-w-[480px] px-4 
      flex justify-end items-center 
      gap-2 z-10
      mb-12 sm:mb-16">
        <div className="flex items-center gap-2">
          <Button
            className={'btn-icon'}
            onClick={() => setIsQuickChart(true)}
            label=""
            icon={<ChartIcon />}
            compact
          />
          <Button
            className={'btn-icon'}
            onClick={() => setIsDialogOpen(true)}
            label=""
            icon={<SettingsIcon />}
            compact
          />
        </div>

      </header>

      <main className="flex flex-col items-center gap-4 row-start-2">

        <div className="relative flex flex-col items-center">

          {timerValue?.taskName && (

            <div
              title={taskLabel}
              className="absolute -top-16 z-10 
                min-w-[120px] max-w-[220px] sm:max-w-[260px] 
                truncate text-center text-base font-medium text-timer-text
                inline-flex items-center justify-center gap-1.5 
                px-3.5 py-1 rounded-full 
                bg-timer-surface border border-[var(--border-subtle)]
                transition-all duration-200"
            >
              <TaskGearIcon size={32} speedClass="animate-spin-slow" isProcessing={isSessionSate.isActive}/> <span className="truncate">{taskLabel.charAt(0).toUpperCase() + taskLabel.slice(1)}</span>
            </div>
          )}

          {/* This div is used to wrap the absolute css value from ProgresRing */}
          <div className="relative w-[428px] h-[428px] flex items-center justify-center">
            <ProgressRing progress={progress} color={'none'} />

            <div className="absolute z-30 flex flex-col items-center">
              {!isSessionSate.isActive && (
                <div className="text-[0.95rem] font-medium tracking-[0.02rem] text-timer-muted">Ready to focus?</div>
              )}
              <Timer
                value={timerValue}
                onProgressUpdate={setProgress}
                onSessionState={setSessionState}
              />
            </div>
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

