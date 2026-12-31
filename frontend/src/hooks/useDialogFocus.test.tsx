import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useDialogFocus } from './useDialogFocus';

const Dialog = ({ onClose }: { onClose: () => void }) => {
  const ref = useDialogFocus(onClose);
  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label="edit">
      <input aria-label="name" />
      <button type="button">save</button>
    </div>
  );
};

const Page = ({ onClose }: { onClose: () => void }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>open</button>
      {open && <Dialog onClose={() => { onClose(); setOpen(false); }} />}
      <button type="button">behind</button>
    </>
  );
};

describe('useDialogFocus', () => {
  it('moves focus in, keeps Tab inside, closes on Escape and returns focus to the opener', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<Page onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: 'open' }));
    expect(screen.getByLabelText('name')).toHaveFocus();
    await user.tab();
    await user.tab();
    expect(screen.getByLabelText('name')).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'save' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'open' })).toHaveFocus();
  });
});
