// app/ui/ProgressRing.tsx
import Styles from '@/app/ui/timer.module.css';
type ProgressRingProps = {
  progress: number; // 0 to 1
  color: string;
};

export default function ProgressRing({ progress, color }: ProgressRingProps) {

  const radius = 187.6;
  const circumference = 2 * Math.PI * radius;
  // Normalize progress from [0, 100] to [0, 1]
  const normalizedProgress = Math.min(Math.max(progress / 100, 0), 1);
  const offset = circumference - normalizedProgress * circumference;

  return (
    <svg className={`${Styles.progressring} absolute w-[428px] h-[428px] z-20`}
      viewBox="0 0 402 402">
      <circle
        className={Styles.ringbg}
        cx="201" /* viewBox / 2*/
        cy="201" /* viewBox / 2*/
        r={radius}
        style={{ fill: color }}
      />
      <circle
        className={Styles.ringprogress}
        cx="201"
        cy="201"
        r={radius}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
      />
    </svg>
  );
}