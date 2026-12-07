import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { useNotifications } from './notification-context';
import { NotificationProvider } from './Notifications';

function NotificationTrigger() {
  const { notify } = useNotifications();
  return <button onClick={() => notify('Account added.')}>Notify</button>;
}

describe('NotificationProvider', () => {
  it('announces and dismisses a success notification', async () => {
    const user = userEvent.setup();
    render(
      <NotificationProvider>
        <NotificationTrigger />
      </NotificationProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Notify' }));
    expect(screen.getByRole('status')).toHaveTextContent('Account added.');

    await user.click(
      screen.getByRole('button', { name: 'Dismiss notification' }),
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

it('announces a successful save and does not remove the notification while its dismiss control is focused', () => {
  vi.useFakeTimers();
  try {
    render(
      <NotificationProvider>
        <NotificationTrigger />
      </NotificationProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Notify' }));
    expect(screen.getByRole('status')).toHaveTextContent('Account added.');

    const dismiss = screen.getByRole('button', {
      name: 'Dismiss notification',
    });
    act(() => dismiss.focus());
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(dismiss).toHaveFocus();
    expect(screen.getByRole('status')).toBeInTheDocument();

    act(() => dismiss.blur());
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByRole('region', { name: 'Notifications' })).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});
