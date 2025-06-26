import styles from '@/app/ui/timer.module.css'
import Image from 'next/image';
import { clsx } from "clsx";
import { JSX } from 'react';
export default function Button({
  className,
  onClick,
  label,
  icon,
  img,
  disabled = false,
  round = false
}: {
  className: string;
  onClick: () => void;
  label: string;
  icon?: JSX.Element;
  img?: {
    path: string,
    alt?: string,
    height?: number,
    width?: number
  };
  disabled?: boolean;
  round?: boolean
}) {
  return (
    <button
      className={clsx(
        styles.button,
        className,
        round ? styles.roundBtn : '',
        'flex items-center justify-center gap-2',
        'text-background',
        'hover:bg-[#383838] dark:hover:bg-[#ccc]'
      )}
      onClick={onClick}
      disabled={disabled}
    >
      {img ? (
        <Image src={img?.path} alt={img?.alt ?? ''} width={img?.width ?? 20} height={img?.height ?? 20} />
      ) : icon}
      {label}
    </button>
  );
}