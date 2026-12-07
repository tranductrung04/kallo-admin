import React from 'react';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
  label?: React.ReactNode;
  checkedLabel?: string;
  uncheckedLabel?: string;
  tone?: 'primary' | 'danger';
  disabled?: boolean;
  className?: string;
}

export const Switch: React.FC<SwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
  label,
  checkedLabel,
  uncheckedLabel,
  tone = 'primary',
  disabled = false,
  className = '',
}) => {
  const activeTrackCls = tone === 'danger' ? 'bg-error' : 'bg-primary';
  const statusText = checked ? checkedLabel : uncheckedLabel;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`inline-flex items-center gap-2 cursor-pointer select-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
    >
      <span
        className={`relative inline-flex shrink-0 w-10 h-5.5 rounded-full transition-colors duration-200 ${
          checked ? activeTrackCls : 'bg-outline-variant'
        }`}
      >
        <span
          className={`pointer-events-none absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
            checked ? 'translate-x-4.5' : 'translate-x-0'
          }`}
        />
      </span>
      {statusText ? (
        <span
          className={`text-[11px] font-bold whitespace-nowrap ${
            checked ? 'text-emerald-700 dark:text-emerald-400' : 'text-on-surface-variant'
          }`}
        >
          {statusText}
        </span>
      ) : label ? (
        <span className="text-xs font-bold text-on-surface-variant whitespace-nowrap">{label}</span>
      ) : null}
    </button>
  );
};
