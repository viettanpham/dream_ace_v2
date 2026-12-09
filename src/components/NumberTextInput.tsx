import { type ChangeEvent, useLayoutEffect, useRef } from 'react';
import { formatThousands } from '../utils/numberInput';

export interface NumberTextInputProps {
  value: number | null;
  onChange: (value: number | null) => void;
  min?: number;
  max?: number;
  id?: string;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
  'data-testid'?: string;
}

function countDigitsBeforeCaret(text: string, caret: number | null): number {
  if (caret === null || caret < 0) return -1;
  let count = 0;
  const end = Math.min(caret, text.length);
  for (let i = 0; i < end; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 48 && code <= 57) count += 1;
  }
  return count;
}

function findOffsetAfterNDigits(formatted: string, targetDigits: number): number {
  if (targetDigits <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i += 1) {
    const code = formatted.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      seen += 1;
      if (seen === targetDigits) {
        return i + 1;
      }
    }
  }
  return formatted.length;
}

export function NumberTextInput({
  value,
  onChange,
  max,
  id,
  name,
  placeholder,
  disabled = false,
  className = '',
  'aria-label': ariaLabel,
  'data-testid': dataTestId,
}: NumberTextInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pendingCaretDigitsRef = useRef<number | null>(null);

  const displayValue =
    value === null || !Number.isFinite(value) ? '' : formatThousands(value);

  useLayoutEffect(() => {
    const digitsCount = pendingCaretDigitsRef.current;
    if (digitsCount === null || digitsCount < 0) return;
    pendingCaretDigitsRef.current = null;
    const el = inputRef.current;
    if (!el) return;
    if (typeof document !== 'undefined' && document.activeElement !== el) return;
    const nextPos = findOffsetAfterNDigits(displayValue, digitsCount);
    try {
      el.setSelectionRange(nextPos, nextPos);
    } catch {
      // Ignore environments that restrict setSelectionRange
    }
  }, [displayValue]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const digitsBefore = countDigitsBeforeCaret(raw, e.target.selectionStart);
    pendingCaretDigitsRef.current = digitsBefore >= 0 ? digitsBefore : null;

    const digitsOnly = raw.replace(/[^0-9]/g, '');
    if (!digitsOnly) {
      onChange(null);
      return;
    }

    const parsed = Number(digitsOnly);
    if (!Number.isFinite(parsed)) {
      onChange(null);
      return;
    }

    let next = Math.floor(parsed);
    if (typeof max === 'number' && Number.isFinite(max)) {
      next = Math.min(Math.floor(max), next);
    }
    onChange(next);
  };

  return (
    <input
      ref={inputRef}
      id={id}
      name={name}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      disabled={disabled}
      data-testid={dataTestId}
      value={displayValue}
      onChange={handleChange}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className={className}
    />
  );
}
