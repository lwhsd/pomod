// app/ui/ProgressRing.tsx
type ProgressRingProps = {
    progress: number; // 0 to 1
  };
  
  export default function ProgressRing({ progress }: ProgressRingProps) {
    const radius = 140;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference * (1 - progress);
  
    return (
      <svg className="absolute w-[320px] h-[320px] -z-10" viewBox="0 0 300 300">
        <circle
          className="ringbg"
          cx="150"
          cy="150"
          r={radius}
          stroke="#e0e0e0"
          strokeWidth="10"
          fill="none"
        />
        <circle
          className="ringprogress"
          cx="150"
          cy="150"
          r={radius}
          stroke="#ff4d4f"
          strokeWidth="10"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.5s linear' }}
        />
      </svg>
    );
  }