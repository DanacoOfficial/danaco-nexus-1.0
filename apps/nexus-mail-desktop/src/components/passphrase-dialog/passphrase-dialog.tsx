// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/passphrase-dialog/passphrase-dialog.tsx
// Responsibility:   Implements passphrase-dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useEffect, useRef, useState } from 'react';
import { Button, Dialog, Input } from '@nexus-mail/design-system/web';
import type { ClientTranslator, OwnKey } from '@nexus-mail/client-core';
import { setPassphraseHandler } from '../../crypto.js';

interface Pending {
  key: OwnKey;
  answer: (passphrase: string | null) => void;
}

/**
 * Asks for the passphrase of a key when an operation needs it (ADR-0097). One is mounted per window that can encrypt
 * or open a message; the passphrase goes straight to the encryption service and is not kept here.
 */
export function PassphraseDialog({ translator }: { translator: ClientTranslator }) {
  const t = translator.t;
  const [pending, setPending] = useState<Pending | null>(null);
  const [value, setValue] = useState('');
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPassphraseHandler(
      (key) =>
        new Promise<string | null>((resolve) => {
          setValue('');
          setPending({ key, answer: resolve });
        }),
    );
    return () => {
      setPassphraseHandler(null);
    };
  }, []);

  const finish = (passphrase: string | null) => {
    pending?.answer(passphrase);
    setPending(null);
    setValue('');
  };

  return (
    <Dialog
      open={pending !== null}
      onClose={() => {
        finish(null);
      }}
      title={t('crypto.passphrasePrompt', { name: pending?.key.emails[0] ?? pending?.key.name ?? '' })}
      closeLabel={t('actions.close')}
      dismissOnBackdrop={false}
      initialFocus={field}
      footer={
        <>
          <Button
            onClick={() => {
              finish(null);
            }}
          >
            {t('actions.cancel')}
          </Button>
          <Button
            variant="primary"
            disabled={value === ''}
            onClick={() => {
              finish(value);
            }}
          >
            {t('crypto.unlock')}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (value !== '') finish(value);
        }}
      >
        <Input
          ref={field}
          label={t('crypto.generatePassphrase')}
          type="password"
          autoComplete="off"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
          }}
        />
      </form>
    </Dialog>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
