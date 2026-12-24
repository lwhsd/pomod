'use client'
import { useState, useEffect, useCallback } from 'react';
import { Timer, SetTimer, ProgressRing, QuickChart, Button, Snackbar } from '@/app/ui';
import TaskGearIcon from './ui/TaskGearIcon';
import { ChartIcon, SettingsIcon } from './ui/TimerIcons';
import { exportData, importData, validateBackup, PomodBackup } from './lib';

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
  const [isSessionState, setSessionState] = useState({ isActive: false, isBreak: false }); // 0 to 1

  // Snackbar state
  const [snackbar, setSnackbar] = useState<{ message: string; type: 'success' | 'error' | null }>({
    message: '',
    type: null,
  });

  // Import confirmation dialog state
  const [importConfirm, setImportConfirm] = useState(false);

  const handleSubmit = (value: { taskName: string; rounds: number; pomoTime: number; breakTime: number; taskId: number }) => {
    setTimerValue(value);
    setIsDialogOpen(false);
  };

  const tn = timerValue?.taskName;
  const taskLabel = tn.charAt(0).toUpperCase() + tn.slice(1);

  // ---------------------------------------------------------------------------
  // Persistent storage request on first load
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {
        // Silently ignore — denial or missing support is fine
      });
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Export handler
  // ---------------------------------------------------------------------------
  const handleExport = useCallback(async () => {
    try {
      const backup = await exportData();
      const fileContent = JSON.stringify(backup, null, 2);
      const blob = new Blob([fileContent], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const now = new Date();
      const dateStr = now.toISOString().split('T')[0]; // YYYY-MM-DD
      const filename = `pomod-backup-${dateStr}.json`;
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export failed:', err);
      setSnackbar({ message: `Export failed: ${err instanceof Error ? err.message : 'Unknown error'}`, type: 'error' });
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Import handler (reads file → validates → asks confirm → imports)
  // ---------------------------------------------------------------------------
  const handleImport = useCallback(async () => {
    setImportConfirm(true);
  }, []);

  const handleImportConfirm = useCallback(async (file: File) => {
    setImportConfirm(false);
    try {
      const text = await file.text();
      const raw = JSON.parse(text);
      const validation = validateBackup(raw);
      if (!validation.ok) {
        setSnackbar({ message: `Invalid file: ${validation.error}`, type: 'error' });
        return;
      }
      const backup = validation.data as PomodBackup;
      const result = await importData(backup);
      setSnackbar({
        message: `Imported ${result.tasks} task(s) and ${result.entries} entry(ies).`,
        type: 'success',
      });
    } catch (err) {
      setSnackbar({
        message: `Import failed: ${err instanceof Error ? err.message : 'Unknown error'}`,
        type: 'error',
      });
    }
  }, []);

  const isRunActive = isSessionState.isActive;

  return (
    <div
      className={`min-h-screen w-full flex flex-col items-center 
        pt-40 sm:pt-48 md:pt-56
        transition-colors duration-500 text-timer-text bg-timer-bg
        ${isSessionState.isActive && isSessionState.isBreak ? 'mode-break' : ''} 
        ${isSessionState.isActive && !isSessionState.isBreak ? 'mode-focus' : ''}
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
        <div className="flex items-center gap-2 ml-4">
          <Button
            className={'btn-icon'}
            onClick={handleExport}
            label=""
            icon={
              <svg fill="currentColor" width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M8.71,7.71,11,5.41V15a1,1,0,0,0,2,0V5.41l2.29,2.3a1,1,0,0,0,1.42,0,1,1,0,0,0,0-1.42l-4-4a1,1,0,0,0-.33-.21,1,1,0,0,0-.76,0,1,1,0,0,0-.33.21l-4,4A1,1,0,1,0,8.71,7.71ZM21,14a1,1,0,0,0-1,1v4a1,1,0,0,1-1,1H5a1,1,0,0,1-1-1V15a1,1,0,0,0-2,0v4a3,3,0,0,0,3,3H19a3,3,0,0,0,3-3V15A1,1,0,0,0,21,14Z" />
              </svg>
            }
            compact
          />
          <Button
            className={'btn-icon'}
            onClick={handleImport}
            label=""
            icon={
              <svg fill="currentColor" width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M21,14a1,1,0,0,0-1,1v4a1,1,0,0,1-1,1H5a1,1,0,0,1-1-1V15a1,1,0,0,0-2,0v4a3,3,0,0,0,3,3H19a3,3,0,0,0,3-3V15A1,1,0,0,0,21,14Zm-9.71,1.71a1,1,0,0,0,.33.21.94.94,0,0,0,.76,0,1,1,0,0,0,.33-.21l4-4a1,1,0,0,0-1.42-1.42L13,12.59V3a1,1,0,0,0-2,0v9.59l-2.29-2.3a1,1,0,1,0-1.42,1.42Z" />
              </svg>
            }
            compact
            disabled={isRunActive}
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
              <TaskGearIcon size={32} speedClass="animate-spin-slow" isProcessing={isSessionState.isActive} /> <span className="truncate">{taskLabel.charAt(0).toUpperCase() + taskLabel.slice(1)}</span>
            </div>
          )}

          {/* This div is used to wrap the absolute css value from ProgresRing */}
          <div className="relative w-[428px] h-[428px] flex items-center justify-center">
            <ProgressRing progress={progress} color={'none'} />

            <div className="absolute z-30 flex flex-col items-center">
              {!isSessionState.isActive && (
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

      {/* Snackbar */}
      <Snackbar
        message={snackbar.message}
        type={snackbar.type}
        onClose={() => setSnackbar({ message: '', type: null })}
      />

      {/* Import confirmation dialog */}
      {importConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-[420px] bg-timer-surface text-timer-text border border-timer-highlight rounded-2xl shadow-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-timer-highlight">
              <h2 className="text-base font-semibold tracking-wide">Import data</h2>
              <button
                onClick={() => setImportConfirm(false)}
                className="p-1.5 rounded-lg text-timer-muted hover:text-timer-text hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                aria-label="Close import dialog"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-6 space-y-5 text-sm">
              <p className="text-timer-text">
                Importing will replace all existing tasks and entries. This cannot be undone.
              </p>
              <p className="text-timer-muted">
                Current data will be replaced with the data from the file.
              </p>
              <div className="flex gap-3 pt-2">
                <input
                  id="import-file-input"
                  type="file"
                  accept=".json"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-timer-bg border border-timer-highlight text-timer-text focus:outline-none focus:ring-2 focus:ring-timer-accent/50 transition-all text-sm"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleImportConfirm(file);
                  }}
                  aria-label="Select backup file"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  className="flex-1 py-2.5 rounded-xl bg-timer-accent text-white font-medium flex items-center justify-center gap-2 shadow-sm hover:opacity-90 active:scale-[0.98] transition-all"
                  onClick={() => {
                    const fileInput = document.getElementById('import-file-input') as HTMLInputElement;
                    if (fileInput) fileInput.click();
                  }}
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>Choose file…</span>
                </button>
                <button
                  type="button"
                  className="flex-1 py-2.5 rounded-xl bg-timer-surface border border-timer-highlight text-timer-text font-medium flex items-center justify-center gap-2 hover:bg-black/5 active:scale-[0.98] transition-all"
                  onClick={() => setImportConfirm(false)}
                >
                  <span>Cancel</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

