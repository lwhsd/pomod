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
  round = false,
  compact = false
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
  round?: boolean;
  compact? : boolean
}) {
  return (
    <button
      className={clsx(
        !compact ? styles.button : '',
        className,
        round ? styles.roundBtn : '',
        compact ? 'margin:2px!important' : ''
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