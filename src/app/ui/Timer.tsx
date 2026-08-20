"use client";

import styles from '@/app/ui/timer.module.css';
import { clsx } from 'clsx';
import { useEffect, useRef, useState, useMemo } from 'react';
import Button from './Button';
import { addEntries } from '../lib/data';
import { createPortal } from 'react-dom';
import { Snackbar } from './Snackbar';
import { PlayIcon, PiPIcon, StopIcon, PauseIcon } from './TimerIcons';
import { usePictureInPicture } from '../hooks/usePictureInPicture';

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

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const totalTime = timerState.isBreak ? breakTime : pomoTime;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const { pipContainer, isPipActive, handlePip, pipError, dismissPipError } = usePictureInPicture(timerState?.isBreak ?? false)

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
          playAlert();
          const nextRound = prev.round + 1;
          const isLastRound = prev.round >= maxRounds;


          if (prev.isBreak) {
            const completedBreakTime = breakTime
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
            const isRunningNext = nextRound < maxRounds + 1
            const completedFocus = pomoTime

            if (isLastRound) {
              if (intervalRef.current) clearInterval(intervalRef.current);

              return {
                ...prev,
                isRunning: false,
                isBreak: false,
                isDelaying: false,
                remainingTime: pomoTime,
                delayRemaining: DELAY_DURATION,
                round: 0,
                completedFocusTime: completedFocus + prev.completedFocusTime,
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
    onSessionState({ isActive: timerState.isRunning, isBreak: timerState.isBreak })
  }, [timerState.isRunning, timerState.isBreak, onSessionState])

  // Handle automatic stop side effects
  useEffect(() => {
    if (!timerState.isRunning && timerState.round === 0 && !timerState.hasSavedEntry && timerState.completedFocusTime > 0) {

      setError(null)
      const runDuration = timerState.completedFocusTime + timerState.completedBreakTime;

      if (taskId !== 0) {
        setIsSaving(true)
        addEntries({ taskId, runDuration })
          .then(() => setTimerState(prev => ({ ...prev, hasSavedEntry: true })))
          .catch(() => setError('Failed to save session'))
          .finally(() => setIsSaving(false))
      } else {
        setError('ID is empty. Session is not saved')
        setTimerState(prev => ({ ...prev, hasSavedEntry: true }))
      }

      onProgressUpdate(0);
    }
  }, [timerState.isRunning, timerState.hasSavedEntry, timerState.completedFocusTime, timerState.completedBreakTime, timerState.round, pomoTime, onProgressUpdate]);

  const playAlert = () => {
    if (typeof Audio === 'undefined') return;
    if (!audioRef.current) {
      // audioRef.current = new Audio('/sounds/alert-alarm.wav#t=0,5');
      audioRef.current = new Audio('/sounds/corporate-sound.mp3#t=0,5');
    }
    const audio = audioRef.current

    audio.pause();
    audio.currentTime = 0

    audio.play().catch((err) => {
      if (err.name !== 'AbortError') {
        console.error('Audio playback failed:', err);
      }
    });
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
  };

  const handleStop = () => {

    setError(null)
    if (!timerState.isRunning) return;
    if (intervalRef.current) clearInterval(intervalRef.current);

    const runDuration = timerState.completedFocusTime + timerState.completedBreakTime

    if (taskId !== 0) {
      setIsSaving(true)
      addEntries({ taskId, runDuration })
        .then(() => setTimerState(prev => ({ ...prev, hasSavedEntry: true })))
        .catch(() => setError('Failed to save session'))
        .finally(() => setIsSaving(false))
    } else {
      setError('ID is empty. Session is not saved')
    }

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
        {hours > 0 && (<><span className={clsx(styles.digit)} id="hour-ones">
          {String(hours).padStart(2, '0')}
        </span>
          <span className={clsx(styles.colon)}>:</span></>
        )}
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

  const timerStopped = !timerState.isRunning && !timerState.isBreak && !timerState.isDelaying;

  const timerUI = (
    <div
      className={clsx(
        styles.timercontainer,
        'sm:w-96',
        timerState.isBreak ? 'mode-break' : ''
      )}
      role="timer"
      aria-label="Pomodoro Timer"
    >
      <div className={clsx(styles.waviy, 'pip-waviy', timerState.isBreak ? 'text-[var(--accent-break)] break-theme' : '',
        'text-center font-semibold')}>{timerLabel && [...timerLabel].map((c, i) => (
          <span key={i} style={{ '--i': i + 1 } as React.CSSProperties}>
            {c}
          </span>
        ))}</div>
      <div className={clsx(styles.timerdisplay, 'pip-display', timerState.isBreak ? 'text-black break-theme' : '', 'text-center mb-4')} id="timer">
        {timerState.isDelaying ? timerState.delayRemaining : formattedTime}
      </div>
      <div className={clsx('pip-round', 'text-center mb-6 text-sm  tracking-[0.02rem] text-timer-muted')}>
        Round: {timerState.round > maxRounds ? maxRounds : timerState.round}/{maxRounds}
      </div>

      {isPipActive && (
        <div className="pip-controls">
          {!timerState.isRunning && !timerState.isBreak && !timerState.isDelaying ? (
            <button className="pip-btn" onClick={handleStart}>
              <PlayIcon /> Start
            </button>
          ) : (
            <>
              <button className="pip-btn resume" onClick={timerState.isPaused ? handleResume : handlePause}>
                {timerState.isPaused ? <PlayIcon /> : <PauseIcon />}
                {timerState.isPaused ? 'Resume' : 'Pause'}
              </button>
              <button className="pip-btn" onClick={handleStop}>
                <StopIcon /> Stop
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  return (
    <>
      <div className="flex flex-col items-center">
        {isPipActive && pipContainer ? (
          createPortal(timerUI, pipContainer)
        ) : (
          !isPipActive && timerUI
        )}

        {isPipActive && (
          <div className={'text-center text-timer-primary font-medium text-sm mb-8'}>This timer is in Picture-to-Picture mode</div>
        )}
        <div className="flex items-center flex-col sm:flex-row">
          {timerStopped ? (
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
                className={clsx(styles.highlight, 'text-white')}
                onClick={timerState.isPaused ? handleResume : handlePause}
                label={timerState.isPaused ? 'Resume' : 'Pause'}
                icon={timerState.isPaused ? <PlayIcon /> : <PauseIcon />}
                aria-label={timerState.isPaused ? 'Resume Timer' : 'Pause Timer'}
              />
              <Button
                className={clsx(styles.secondary, 'text-timer-text')}
                onClick={handleStop}
                label="Stop"
                icon={<StopIcon />}
                aria-label="Stop Timer"
              />
              {!timerStopped && (
                <Button
                  className={styles.secondary}
                  onClick={handlePip}
                  label=""
                  icon={<PiPIcon />}
                  aria-label={isPipActive ? 'Exit Picture-in-Picture' : 'Enter Picture-in-Picture'}
                />
              )}
            </>
          )}
        </div>
      </div>
      {error && (<Snackbar message={error} type={'error'} onClose={() => setError(null)} />)}
      {pipError && (<Snackbar message={pipError} type={pipError ? 'error' : null} onClose={dismissPipError} />)}
    </>
  );
};