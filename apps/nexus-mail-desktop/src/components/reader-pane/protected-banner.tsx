// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src/components/reader-pane/protected-banner.tsx
// Responsibility:   Implements protected-banner.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { useState } from 'react';
import { Button } from '@nexus-mail/design-system/web';
import {
  describeError,
  type MessageView,
  openMessageContent,
  type OpenedContent,
  signatureKey,
} from '@nexus-mail/client-core';
import { useApp } from '../../app-context.js';
import { cryptoService } from '../../crypto.js';

/**
 * Shown above an encrypted or signed message: says so, and opens the content on this device on request. Nothing is
 * decrypted until the person presses the button, and the result stays in this window (ADR-0096).
 */
export function ProtectedBanner(props: {
  view: MessageView;
  opened: OpenedContent | null;
  onOpened: (content: OpenedContent) => void;
}) {
  const { view, opened } = props;
  const { account, ownAccount, replica, translator } = useApp();
  const t = translator.t;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (view.encryption === 'none' && view.signature === null) return null;

  const protocol = view.encryption === 'smime' || view.signature === 'smime' ? 'smime' : 'openpgp';
  const name = protocol === 'smime' ? t('crypto.protocolSmime') : t('crypto.protocolOpenpgp');

  const open = () => {
    setBusy(true);
    setProblem(null);
    openMessageContent({
      // The keys are the person's own, also while a delegated mailbox is shown; the message comes from the shown one.
      service: cryptoService(ownAccount),
      mail: account.mail,
      view,
      index: replica.repository.protectedIndex,
    })
      .then((content) => {
        if (content) props.onOpened(content);
      })
      .catch((error: unknown) => {
        const human = describeError(error);
        setProblem(t(human.key, human.params));
      })
      .finally(() => {
        setBusy(false);
      });
  };

  const signature = opened?.signature ?? null;
  const key = signature ? signatureKey(signature) : null;
  const signer = signature?.signerEmail ? `: ${signature.signerEmail}` : '';

  return (
    <div role="status" className="reader-pane-warning">
      <p>
        {view.encryption !== 'none' ? t('crypto.encryptedBanner', { protocol: name }) : t('crypto.signedBanner', { protocol: name })}
      </p>
      {opened ? (
        <>
          {opened.encrypted ? <p>{t('crypto.decrypted')}</p> : null}
          {key ? <p>{t(key, { signer })}</p> : null}
          {signature?.differsFromSender ? <p>{t('crypto.signatureDiffers')}</p> : null}
          {signature?.chainUnchecked ? <p>{t('crypto.chainUnchecked')}</p> : null}
        </>
      ) : (
        <Button size="sm" loading={busy} onClick={open}>
          {view.encryption !== 'none' ? t('crypto.decrypt') : t('crypto.verifySignature')}
        </Button>
      )}
      {problem ? <p role="alert">{problem}</p> : null}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
