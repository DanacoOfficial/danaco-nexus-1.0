// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/components/contacts/contact-avatar.tsx
// Responsibility:   Implements contact-avatar.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { initialsOf } from '@nexus-mail/domain';
import type { ContactCard } from '@nexus-mail/jmap-client';

const PHOTO = /^(data:image\/(?:png|jpe?g|gif|webp);base64,|https:\/\/)/i;

/** Photo of the card when it has a safe one, else the initials on a quiet disc. */
export function ContactAvatar({
  card,
  size = 40,
}: {
  card: Pick<ContactCard, 'name' | 'emails' | 'organizations' | 'media'>;
  size?: number;
}) {
  const photo = Object.values(card.media ?? {}).find(
    (entry) => entry.kind === 'photo' && PHOTO.test(entry.uri),
  );
  const style = { width: size, height: size };
  if (photo)
    return (
      <img
        src={photo.uri}
        alt=""
        className="shrink-0 rounded-full object-cover"
        style={style}
        referrerPolicy="no-referrer"
      />
    );
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-full bg-subtle font-semibold text-muted"
      style={{ ...style, fontSize: size / 2.6 }}
    >
      {initialsOf(card)}
    </span>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
