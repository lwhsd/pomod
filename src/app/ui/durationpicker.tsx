import { useState } from "react"

export type Duration = {
    hours: number
    minutes: number
    seconds: number
}

type DurationPickerProps = {
    value?: Duration
    onChange: (duration: Duration) => void
}

export default function DurationPicker({ value, onChange }: DurationPickerProps) {
    const [hours, setHours] = useState<number>(value?.hours ?? 0)
    const [minutes, setMinutes] = useState<number>(value?.minutes ?? 0)
    const [seconds, setSeconds] = useState<number>(value?.seconds ?? 0)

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
        <div className="flex items-center gap-4 mb-2">
            {['hours', 'minutes', 'seconds'].map((unit) => (
                <div className="flex flex-col items-center" key={unit}>
                    <label className="text-gray-400 text-sm font-medium capitalize">{unit}</label>
                    <input
                        type="number"
                        min={0}
                        max={unit !== 'hours' ? 59 : undefined}
                        value={unit == 'hours' ? hours : unit === 'minutes' ? minutes : seconds}
                        onChange={(e) => updateDuration(unit as keyof Duration, parseInt(e.target.value) || 0)}
                        className="text-black border border-gray-200 w-20 px-2 py-1 border rounded text-center"
                    > 
                    </input>

                </div>

            ))}
        </div>

    )
}