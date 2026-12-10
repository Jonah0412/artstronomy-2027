// Mono pill. `solid` = gold, `ghost` = outline (default). Renders <a> with href, <span> when static, else <button>.
export default function Pill({ href, variant = 'ghost', arrow = false, size, static: isStatic, disabled, className = '', children, ...rest }) {
  const cls = `pill ${variant === 'solid' ? 'pill--solid' : variant === 'ink' ? 'pill--ink' : ''} ${size === 'lg' ? 'pill--lg' : ''} ${isStatic ? 'pill--static' : ''} ${className}`.trim();
  const inner = <>{children}{arrow && <span className="pill__arrow" aria-hidden="true">→</span>}</>;
  if (isStatic) return <span className={cls} {...rest}>{inner}</span>;
  if (href && !disabled) return <a className={cls} href={href} {...rest}>{inner}</a>;
  if (href && disabled) return <span className={cls} aria-disabled="true" {...rest}>{inner}</span>;
  return <button type="button" className={cls} disabled={disabled} {...rest}>{inner}</button>;
}
