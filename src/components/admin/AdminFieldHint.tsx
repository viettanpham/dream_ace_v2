export interface AdminFieldHintProps {
  text?: string | null;
  testId?: string;
  className?: string;
}

export function AdminFieldHint({
  text,
  testId,
  className,
}: AdminFieldHintProps) {
  if (!text || !text.trim()) return null;
  return (
    <p
      data-testid={testId}
      className={`text-[11px] leading-snug text-slate-400 mt-0.5 break-words${className ? ` ${className}` : ''}`}
    >
      {text}
    </p>
  );
}
