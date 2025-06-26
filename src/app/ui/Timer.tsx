"use client";

import styles from '@/app/ui/timer.module.css';
import { clsx } from 'clsx';
import { useEffect, useRef, useState, useMemo } from 'react';
import Button from './Button';
import { addEntries } from '../lib/data';

const DEFAULT_POMO_TIME = 15 * 60; // 15 minutes in seconds
const DEFAULT_BREAK_TIME = 5 * 60; // 5 minutes in seconds
const DEFAULT_MAX_ROUNDS = 4;
const DELAY_DURATION = 5; // 5 seconds delay before break

type TimerProps = {
  value: {
    taskName: string;
    pomoTime: number; // In seconds
    breakTime: number; // In seconds
    rounds: number;
    taskId: number;
  };
  onProgressUpdate: (progress: number) => void; // Progress in [0, 100]
  onSessionState: (value: {
    isActive: boolean;
    isBreak: boolean;
  }) => void
};

export default function Timer({ value, onProgressUpdate, onSessionState }: TimerProps) {
  // Validate props
  const pomoTime = Number.isFinite(value.pomoTime) && value.pomoTime > 0 ? value.pomoTime : DEFAULT_POMO_TIME;
  const breakTime = Number.isFinite(value.breakTime) && value.breakTime > 0 ? value.breakTime : DEFAULT_BREAK_TIME;
  const maxRounds = Number.isFinite(value.rounds) && value.rounds > 0 ? value.rounds : DEFAULT_MAX_ROUNDS;
  const taskId = value?.taskId ?? 0

  const [timerState, setTimerState] = useState({
    isRunning: false,
    isBreak: false,
    isPaused: false,
    isDelaying: false, // New state for delay before break
    remainingTime: pomoTime,
    delayRemaining: DELAY_DURATION, // Countdown for delay
    round: 0,
    completedBreakTime: 0,
    completedFocusTime: 0,
    hasSavedEntry: false
  });

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoStopTriggered, setAutoStopTriggered] = useState(false);

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const totalTime = timerState.isBreak ? breakTime : pomoTime;

  // Reset remainingTime when pomoTime or breakTime changes
  useEffect(() => {
    setTimerState((prev) => ({
      ...prev,
      remainingTime: prev.isBreak ? breakTime : pomoTime,
      delayRemaining: DELAY_DURATION,
      round: 0
    }));
  }, [pomoTime, breakTime]);

  // Timer and delay logic
  useEffect(() => {
    if (!timerState.isRunning || timerState.isPaused) return;

    intervalRef.current = setInterval(() => {
      setTimerState((prev) => {

        if (prev.isDelaying) {
          if (prev.delayRemaining <= 0) {
            // End delay, start break
            playAlert();

            if (prev.isBreak) {
              return {
                ...prev,
                isDelaying: false,
                isBreak: false,
                remainingTime: pomoTime,
                delayRemaining: DELAY_DURATION,
              };
            }
            else {

              return {
                ...prev,
                isDelaying: false,
                isBreak: true,
                remainingTime: breakTime,
                delayRemaining: DELAY_DURATION,
              };

            }
          }
          return { ...prev, delayRemaining: prev.delayRemaining - 1 };
        }

        if (prev.remainingTime <= 0) {
          // clearInterval(intervalRef.current!);
          playAlert();
          const nextRound = prev.round + 1;
          const isLastRound = prev.round >= maxRounds;
      

          if (prev.isBreak) {
            // const nextRound = prev.round + 1;
            const completedBreakTime = breakTime - prev.remainingTime
            return {
              ...prev,
              isRunning: nextRound < maxRounds + 1,
              isBreak: nextRound < maxRounds + 1,
              remainingTime: pomoTime,
              round: nextRound,
              isDelaying: nextRound < maxRounds + 1,
              completedBreakTime: prev.completedBreakTime + completedBreakTime
            };
          } else {
            // Start delay before break 
            // const nextRound = prev.round + 1;
            const isRunningNext = nextRound < maxRounds + 1
            const completedFocus = pomoTime - prev.remainingTime;
            // onSessionActive(isRunningNext)

            if (isLastRound) {
              if (intervalRef.current) clearInterval(intervalRef.current);

              // setAutoStopTriggered(true)

              return {
                ...prev,
                isRunning: false,
                isBreak: false,
                isDelaying: false,
                isDelayBeforeBreak: false,
                remainingTime: pomoTime,
                delayRemaining: DELAY_DURATION,
                round: 0,
                completedFocusTime: completedFocus + prev.completedFocusTime,
                // completedBreakTime: 0,
                hasSavedEntry: false
              };
            }

            return {
              ...prev,
              isDelaying: isRunningNext,
              delayRemaining: DELAY_DURATION,
              remainingTime: isRunningNext ? prev.remainingTime : pomoTime,
              isRunning: isRunningNext,
              completedFocusTime: completedFocus + prev.completedFocusTime
            };
          }
        }

        return { ...prev, remainingTime: prev.remainingTime - 1 };
      });
    }, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [timerState.isRunning, timerState.isPaused, timerState.isBreak, timerState.isDelaying, pomoTime, breakTime, maxRounds]);

  // Progress updates
  useEffect(() => {
    if (!timerState.isRunning) {
      onProgressUpdate(0); // Reset progress when not running
      return;
    }

    if (timerState.isDelaying) {
      onProgressUpdate(100); // Keep progress at 100% during delay
      return;
    }

    // Treat remainingTime <= 1 as 100% complete
    const progress =
      timerState.remainingTime <= 1
        ? 100
        : ((totalTime - timerState.remainingTime) / totalTime) * 100;
    onProgressUpdate(Math.min(Math.max(progress, 0), 100)); // Clamp to [0, 100]
  }, [timerState.remainingTime, timerState.isRunning, timerState.isBreak, timerState.isDelaying, totalTime, onProgressUpdate]);


  useEffect(() => {
    onSessionState({ isActive: timerState.isRunning, isBreak: timerState.isBreak})
  }, [timerState.isRunning, timerState.isBreak, onSessionState])

  // Handle automatic stop side effects
  useEffect(() => {
    if (!timerState.isRunning && timerState.round === 0 && !timerState.hasSavedEntry && timerState.completedFocusTime > 0) {
      // Indicates an automatic stop after last round
      saveEntry(
        timerState.completedFocusTime,
        timerState.completedBreakTime,
        pomoTime,
        true
      );
      onProgressUpdate(0);
      // setAutoStopTriggered(false);
    }
  }, [/*autoStopTriggered*/, timerState.isRunning, timerState.hasSavedEntry, timerState.completedFocusTime, timerState.round, pomoTime, onProgressUpdate]);

  const saveEntry = async (focusTime: number, breakTime: number, currentTotal: number, isAutoStop: boolean) => {

    if (taskId === 0) {
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const runDuration = focusTime + breakTime + (currentTotal - timerState.remainingTime);
      await addEntries({ taskId, runDuration });
      setTimerState((prev) => ({ ...prev, hasSavedEntry: true }));
    } catch {
      setError('Failed to save session');
    } finally {
      setIsSaving(false);
    }
  };

  const playAlert = () => {
    const audio = new Audio('/sounds/work-to-do.mp3');
    audio.play().catch((err) => console.error('Audio playback failed:', err));
  };

  const handleStart = () => {
    if (timerState.isRunning) return; // Prevent restarting
    setTimerState({
      isRunning: true,
      isBreak: false,
      isPaused: false,
      isDelaying: false,
      remainingTime: pomoTime,
      delayRemaining: DELAY_DURATION,
      round: 1,
      completedFocusTime: 0,
      completedBreakTime: 0,
      hasSavedEntry: false
    });
    onProgressUpdate(0); // Initialize progress
    // onSessionActive(true)

    onSessionState({
      isActive: true,
      isBreak: false
    })
    // setAutoStopTriggered(false)
  };

  const handleStop = async () => {

    if (!timerState.isRunning) return;
    if (intervalRef.current) clearInterval(intervalRef.current);
    const currentTotal = timerState.isBreak ? breakTime : pomoTime;
    await saveEntry(
      timerState.completedFocusTime,
      timerState.completedBreakTime,
      currentTotal,
      false,
    );

    setTimerState({
      isRunning: false,
      isBreak: false,
      isPaused: false,
      isDelaying: false,
      remainingTime: pomoTime,
      delayRemaining: DELAY_DURATION,
      round: 0,
      completedFocusTime: 0,
      completedBreakTime: 0,
      hasSavedEntry: true
    });
    onProgressUpdate(0); // Reset progress
    // onSessionActive(false)
    onSessionState({
      isActive: false,
      isBreak: false
    })
  };

  const handleResume = () => {
    setTimerState((prev) => ({ ...prev, isPaused: false }));
  };

  const handlePause = () => {
    setTimerState((prev) => ({ ...prev, isPaused: true }));
  };

  // Derive timer label dynamically
  const timerLabel = timerState.isRunning
    ? timerState.isDelaying
      ? timerState.isBreak ? `Focus in ${timerState.delayRemaining} seconds`
        : `Break in ${timerState.delayRemaining} seconds`
      : timerState.isBreak
        ? "It's a break time"
        : "It's a focus time"
    : '';


  // Memoized time formatting
  const formattedTime = useMemo(() => {

    const secondsRemaining = Number.isFinite(timerState.remainingTime)
      ? Math.max(0, Math.floor(timerState.remainingTime))
      : 0;
    const hours = Math.floor(secondsRemaining / 3600);
    const minutes = Math.floor((secondsRemaining % 3600) / 60);
    const seconds = secondsRemaining % 60;
    return (
      <>
        <span className={clsx(styles.digit)} id="hour-ones">
          {String(hours).padStart(2, '0')}
        </span>
        <span className={clsx(styles.colon)}>:</span>
        <span className={clsx(styles.digit)} id="min-ones">
          {String(minutes).padStart(2, '0')}
        </span>
        <span className={clsx(styles.colon)}>:</span>
        <span className={clsx(styles.digit)} id="sec-ones">
          {String(seconds).padStart(2, '0')}
        </span>
      </>
    );
  }, [timerState.remainingTime, timerState.isDelaying, timerState.delayRemaining]);

  return (
    <div className="flex flex-col items-center">
      <div
        className={clsx(
          styles.timercontainer,
          'sm:w-96'
        )}
        role="timer"
        aria-label="Pomodoro Timer"
      >
        <div className={clsx(styles.waviy, timerState.isBreak ? 'text-black': '', 'text-center')}>{timerLabel && [...timerLabel].map((c, i) => (
          <span key={i} style={{ '--i': i + 1 } as React.CSSProperties}>
            {c}
          </span>
        ))}</div>
        <div className={clsx(styles.timerdisplay, timerState.isBreak ? 'text-black' : '', 'text-center mb-4')} id="timer">
          {timerState.isDelaying ? timerState.delayRemaining : formattedTime}
        </div>
        <div className={clsx(timerState.isBreak ? 'text-black': '', 'text-center mb-4' )}>
          Round: {timerState.round > maxRounds ? maxRounds : timerState.round}/{maxRounds}
        </div>
      </div>

      <div className="flex items-center flex-col sm:flex-row">
        {!timerState.isRunning && !timerState.isBreak && !timerState.isDelaying ? (
          <Button
            className={styles.primary}
            onClick={handleStart}
            label="Start"
            icon={<PlayIcon />}
            aria-label="Start Timer"
          />
        ) : (
          <>
            <Button
              className={styles.secondary}
              onClick={timerState.isPaused ? handleResume : handlePause}
              label={timerState.isPaused ? 'Resume' : 'Pause'}
              icon={timerState.isPaused ? <PlayIcon /> : <PauseIcon />}
              aria-label={timerState.isPaused ? 'Resume Timer' : 'Pause Timer'}
            />
            <Button
              className={styles.secondary}
              onClick={handleStop}
              label="Stop"
              icon={<StopIcon />}
              aria-label="Stop Timer"
            />
          </>
        )}
      </div>
    </div>
  );
}

function PlayIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className="size-5"
    >
      <path d="M6.3 2.84A1.5 1.5 0 0 0 4 4.11v11.78a1.5 1.5 0 0 0 2.3 1.27l9.344-5.891a1.5 1.5 0 0 0 0-2.538L6.3 2.841Z" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className="size-5"
    >
      <path d="M5.25 3A2.25 2.25 0 0 0 3 5.25v9.5A2.25 2.25 0 0 0 5.25 17h9.5A2.25 2.25 0 0 0 17 14.75v-9.5A2.25 2.25 0 0 0 14.75 3h-9.5Z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 20 20"
      fill="currentColor"
      className="size-5"
    >
      <path d="M5.75 3a.75.75 0 0 0-.75.75v12.5c0 .414.336.75.75.75h1.5a.75.75 0 0 0 .75-.75V3.75A.75.75 0 0 0 7.25 3h-1.5ZM12.75 3a.75.75 0 0 0-.75.75v12.5c0 .414.336.75.75.75h1.5a.75.75 0 0 0 .75-.75V3.75A.75.75 0 0 0 14.25 3h-1.5Z" />
    </svg>
  );
}