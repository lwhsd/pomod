import { useEffect, useState } from "react"

export type Duration = {
    hours: number | undefined
    minutes: number | undefined
    seconds: number | undefined
}

type DurationPickerProps = {
    value?: Duration
    onChange: (duration: Duration) => void
}

export default function DurationPicker({ value, onChange }: DurationPickerProps) {
    const [hours, setHours] = useState<number | undefined>(value?.hours ?? 0)
    const [minutes, setMinutes] = useState<number | undefined>(value?.minutes ?? 0)
    const [seconds, setSeconds] = useState<number | undefined>(value?.seconds ?? 0)


    useEffect(() => {
        setHours(value?.hours)
        setMinutes(value?.minutes)
        setSeconds(value?.seconds)
    }, [value])

    const updateDuration = (unit: keyof Duration, newValue: number) => {
        const updated: Duration = {
            hours: unit == 'hours' ? newValue : hours,
            minutes: unit == 'minutes' ? newValue : minutes,
            seconds: unit == 'seconds' ? newValue : seconds
        }

        setHours(updated.hours)
        setMinutes(updated.minutes)
        setSeconds(updated.seconds)

        onChange?.(updated)
    }

    return (
        <div className="grid grid-cols-3 gap-2">
            {['Hours', 'Minutes', 'Seconds'].map((unit) => (
                <div className="flex flex-col items-center" key={unit}>
                    <span className="text-xs text-timer-muted block text-center mb-1">{unit}</span>
                    <input
                        type="number"
                        min={0}
                        max={unit !== 'Hours' ? 59 : undefined}
                        value={unit == 'Hours' ? hours : unit === 'Minutes' ? minutes : seconds}
                        onChange={(e) => updateDuration(unit as keyof Duration, parseInt(e.target.value) || 0)}
                        className="w-full py-2 text-center rounded-xl bg-timer-bg 
                                    border border-timer-highlight text-timer-text 
                                    focus:outline-none focus:ring-2 
                                    focus:ring-timer-accent/50"
                    >
                    </input>

                </div>

            ))}
        </div>
    );
}