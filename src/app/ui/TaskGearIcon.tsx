
import React from 'react';

interface TaskGearIconProps {
    size?: number;
    speedClass?: string;
    isProcessing?: boolean;
}

export default function TaskGearIcon({ size = 100, speedClass = 'animate-spin', isProcessing = false }: TaskGearIconProps) {
    // Array representing the 8 teeth angles symmetrically distributed around the circle
    const teethAngles = Array.from({ length: 8 }, (_, index) => index * 45);


    return (
        <div
            className="inline-flex items-center justify-center select-none"
            style={{ width: size, height: size }}
        >
            <svg
                xmlns="http://w3.org"
                viewBox="0 0 100 100"
                className="w-full h-full"
            >
                {/* Rotating Layer: Ring and Teeth combined so they never separate */}
                <g className={`origin-center ${isProcessing ? speedClass : ''}`}>

                    {/* Main Gear Base Ring */}
                    <circle
                        cx="50"
                        cy="50"
                        r="26"
                        fill="none"
                        className="stroke-timer-highlight"
                        strokeWidth="8"
                    />

                    {/* Symmetrically Generated Teeth */}
                    {teethAngles.map((angle) => (
                        <g key={angle} transform={`rotate(${angle} 50 50)`}>
                            {/* Radial spoke connecting the ring to the tooth */}
                            <line
                                x1="50"
                                y1="24"
                                x2="50"
                                y2="14"
                                className="stroke-timer-highlight"
                                strokeWidth="8"
                                strokeLinecap="round"
                            />
                            {/* Rounded outer tooth cap matching your reference image */}
                            <circle
                                cx="50"
                                cy="14"
                                r="3.5"
                                className="fill-timer-highlight"
                            />
                        </g>
                    ))}

                </g>

                {/* Static Center Core Layer */}
                <g className="origin-center">
                    {/* Dark inner backing disc matching your image */}
                    <circle
                        cx="50"
                        cy="50"
                        r="17"
                        className="fill-timer-surface"
                    />

                    {/* Thick, rounded static checkmark */}
                    <path
                        d="M41 50 L47 56 L59 42"
                        fill="none"
                        className="stroke-timer-accent"
                        strokeWidth="5.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </g>
            </svg>
        </div>
    );
}
