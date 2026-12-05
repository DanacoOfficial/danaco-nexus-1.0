// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import { fireEvent, screen, within } from '@testing-library/react';

/** Presses the button of the open confirmation window that carries out the operation. */
export function confirmIn(actionName: string): void {
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: actionName }));
}
