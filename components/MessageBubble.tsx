'use client';

import { Bot, User } from 'lucide-react';
import clsx from 'clsx';

export default function MessageBubble({
  role,
  children,
}: {
  role: 'user' | 'assistant';
  children: React.ReactNode;
}) {
  const isUser = role === 'user';
  return (
    <div className={clsx('flex w-full gap-3 animate-rise', isUser && 'flex-row-reverse')}>
      <div
        className={clsx(
          'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border',
          isUser
            ? 'border-ink-600 bg-ink-800 text-paper'
            : 'border-signal-teal/40 bg-signal-teal/10 text-signal-teal'
        )}
      >
        {isUser ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
      </div>
      <div className={clsx('min-w-0 flex-1', isUser && 'flex justify-end')}>
        <div className={clsx('max-w-full', isUser && 'max-w-[80%]')}>{children}</div>
      </div>
    </div>
  );
}
