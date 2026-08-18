import type { ReactNode } from 'react';

interface AsyncStatusProps {
  kind: 'loading' | 'empty' | 'error';
  title: string;
  message?: string;
  action?: ReactNode;
}

export function AsyncStatus({
  kind,
  title,
  message,
  action,
}: AsyncStatusProps) {
  const role = kind === 'error' ? 'alert' : 'status';

  return (
    <section className={`async-status async-status--${kind}`} role={role}>
      {kind === 'loading' ? <span className="loading-indicator" /> : null}
      <h2>{title}</h2>
      {message ? <p>{message}</p> : null}
      {action}
    </section>
  );
}
