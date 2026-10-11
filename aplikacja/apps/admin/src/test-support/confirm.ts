import { fireEvent, screen, within } from '@testing-library/react';

/** Presses the button of the open confirmation window that carries out the operation. */
export function confirmIn(actionName: string): void {
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: actionName }));
}
