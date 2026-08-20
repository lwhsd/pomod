import React, { useEffect } from 'react';
import clsx from 'clsx';

interface SnackbarProps {
  message: string | null;
  type: 'success' | 'error' | null;
  onClose: () => void;
  duration?: number;
}

export function Snackbar({ message, type, onClose, duration = 5000 }: SnackbarProps) {
  useEffect(() => {
    if (!type) return;

    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [type, onClose, duration]);

  if (!type) return null;

  return (
    <div 
      className="fixed bottom-6 right-6 z-50 animate-fade-in-up"
      role="alert"
      aria-live="assertive"
    >
      <div
        className={clsx(
          'flex items-center gap-3 px-4 py-3 rounded-lg shadow-xl text-sm font-medium border min-w-[280px] max-w-sm relative overflow-hidden transition-all duration-300',
          type === 'success' && 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950 dark:border-emerald-900 dark:text-emerald-300',
          type === 'error' && 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950 dark:border-rose-900 dark:text-rose-300'
        )}
      >

        <div className="flex-1 pr-2 break-words">{message}</div>

        <button
          onClick={onClose}
          className="text-current opacity-60 hover:opacity-100 transition-opacity p-1 ml-auto text-xs"
          aria-label="Close notification"
        >
          ✕
        </button>

        <div 
          className={clsx(
            'absolute bottom-0 left-0 h-1 transition-all linear',
            type === 'success' ? 'bg-emerald-500' : 'bg-rose-500'
          )}
          style={{
            animation: `shrinkWidth ${duration}ms linear forwards`,
            width: '100%'
          }}
        />
      </div>

      <style>{`
        @keyframes shrinkWidth {
          from { width: 100%; }
          to { width: 0%; }
        }
        .animate-fade-in-up {
          animation: fadeInUp 0.2s ease-out forwards;
        }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}