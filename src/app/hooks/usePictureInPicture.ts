import { useEffect, useState } from "react"

export function usePictureInPicture() {
    const [isPipActive, setIsPipActive] = useState(false)
    const [pipContainer, setPipContainer] = useState<HTMLDivElement | null>(null);

    const handlePip = async () => {
        setIsPipActive((prev) => !prev)
    };
    useEffect(() => {
        if (!isPipActive) {
            setPipContainer(null)
            return
        }

        let pipWindow: any = null;
        async function startPip() {

            try {
                pipWindow = await (window as any).documentPictureInPicture.requestWindow({
                    width: 380,
                    height: 220,
                });

                const style = pipWindow.document.createElement('style');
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
                    
                    /* Break Mode dynamic theme */
                    body.break-theme {
                    background-color: #ffffff;
                    color: #121212;
                    }
        
                    .text-center { text-align: center; }
                    .mb-4 { margin-bottom: 1rem; }
                    
                    .pip-container { width: 100%; max-width: 320px; text-align: center; }
                    .pip-waviy { font-size: 1.3rem ; margin-bottom: 0.5rem; letter-spacing: 1px; }
                    .pip-display { font-size: 3rem; font-weight: 500; font-variant-numeric: tabular-nums; line-height: 1.5; margin-bottom: 0.5rem; }
                    .pip-round { font-size: 0.8rem; opacity: 0.8; font-weight: 500; }
                
        
                    /* Micro media control bar */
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
                    background: rgba(0, 0, 0, 0.06);
                    }
                    body.break-theme .pip-btn:hover {
                    background: rgba(0, 0, 0, 0.12);
                    }
                    .pip-btn svg {
                    width: 14px;
                    height: 14px;
                    fill: currentColor;
                    }
                `;

                pipWindow.document.head.appendChild(style);
                const pipDiv = pipWindow.document.createElement('div');
                pipDiv.className = 'pip-container';
                pipWindow.document.body.appendChild(pipDiv)
                setPipContainer(pipDiv)

                pipWindow.addEventListener('pagehide', () => {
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
        };
    }, [isPipActive]);

    return {
        pipContainer,
        isPipActive,
        handlePip
    }

};