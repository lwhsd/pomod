import { useEffect, useState, useRef, useCallback, useMemo } from "react"

interface DocumentPictureInPicture {
    requestWindow(options?: { width?: number; height?: number }): Promise<Window>
}

export function usePictureInPicture(isBreak: boolean) {
    const [isPipActive, setIsPipActive] = useState(false)
    const [pipContainer, setPipContainer] = useState<HTMLDivElement | null>(null);
    const [pipError, setPipError] = useState<string | null>(null);
    const pipWindowRef = useRef<Window | null>(null);

    const isPipSupported = useMemo(
        () => typeof window !== 'undefined' && 'documentPictureInPicture' in window, []
    );

    const handlePip = useCallback(() => {

        if (!isPipSupported) {
            setPipError('Picture-in-Picture is not supported. Use Chrome or Edge instead.');
            return;
        }
        setIsPipActive((prev) => !prev)
    }, [isPipSupported]);


    useEffect(() => {
        if (!isPipActive) {
            pipWindowRef.current = null
            setPipContainer(null)
            return
        }

        let pipWindow: Window | null = null;
        async function startPip() {

            const docWin = window as unknown as { documentPictureInPicture?: DocumentPictureInPicture };


            try {
                pipWindow = await docWin.documentPictureInPicture!.requestWindow({
                    width: 380,
                    height: 220,
                });

                pipWindowRef.current = pipWindow;
                const style = pipWindow!.document.createElement('style');
                style.textContent = `
                    body {
                        margin: 0;
                        padding: 16px;
                        background-color: #121212;
                        color: #ffffff;
                        font-family: ui-sans-serif, system-ui, sans-serif;
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        height: 100vh;
                        box-sizing: border-box;
                        transition: background-color 0.4s ease, color 0.4s ease;
                    }
                    
                    body.break-theme {
                        background-color: #ffffff;
                        color: #121212;
                    }
        
                    .text-center { text-align: center; }
                    .mb-4 { margin-bottom: 1rem; }
                    
                    .pip-container { width: 100%; max-width: 320px; text-align: center; }
                    .pip-waviy { font-size: 1rem; white-space: pre-wrap; font-weight: 600; margin-bottom:0.5rem;}
                    .pip-display { font-size: 3rem; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1.25;  }
                    .pip-round { font-size: 0.875rem; color:#A1A1AA; line-height:calc(1.25/0.875)}

                    body.break-theme .pip-waviy {
                        color: #059669;
                    }

                    .pip-controls {
                        display: flex;
                        justify-content: center;
                        gap: 12px;
                        margin-top: 16px;
                    }
                    .pip-btn {
                        background: rgba(255, 255, 255, 0.1);
                        border: none;
                        color: currentColor;
                        padding: 8px 16px;
                        border-radius: 20px;
                        font-size: 0.85rem;
                        font-weight: 600;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        gap: 6px;
                        transition: background 0.2s ease;
                    }
                    .pip-btn:hover {
                        background: rgba(255, 255, 255, 0.2);
                    }

                    body.break-theme .pip-btn {
                        background: #E4E4E7
                    }

                    body.break-theme .resume{
                        background: #059669;
                        color: #ffffff;
                    }

                    body.break-theme .pip-btn:hover {
                        background: #059669;
                        color: #ffff;
                    }
                    .pip-btn svg {
                        width: 14px;
                        height: 14px;
                        fill: currentColor;
                    }

                   .pip-waviy  span {
                        position: relative;
                        display: inline-block;
                        animation: pip-waviy 1s infinite;
                        animation-delay: calc(.03s * var(--i));

                    }

                    @keyframes pip-waviy  {

                        0%,
                        40%,
                        100% {
                            transform: translateY(0)
                        }

                        20% {
                            transform: translateY(-3px)
                        }
                    }
                `;

                pipWindow!.document.head.appendChild(style);

                const pipDiv = pipWindow!.document.createElement('div');
                pipDiv.className = 'pip-container';
                pipWindow!.document.body.appendChild(pipDiv)
                setPipContainer(pipDiv)

                pipWindow!.document.body.classList.toggle('break-theme', isBreak);

                pipWindow!.addEventListener('pagehide', () => {
                    setIsPipActive(false);
                });

            } catch (err) {
                console.error('Failed to open PiP window:', err);
                setIsPipActive(false);
            }
        }

        startPip()

        return () => {
            if (pipWindow) pipWindow.close();
            pipWindowRef.current?.close();
        };
    }, [isPipActive, isBreak]);

    useEffect(() => {
        const win = pipWindowRef.current;
        if (!isPipActive || !win?.document?.body) return;
        win.document.body.classList.toggle('break-theme', isBreak);
    }, [isBreak, isPipActive]);

    const dismissPipError =  useCallback(() => setPipError(null), []);

    return {
        pipContainer,
        isPipActive,
        handlePip,
        pipError,
        dismissPipError
    }
};