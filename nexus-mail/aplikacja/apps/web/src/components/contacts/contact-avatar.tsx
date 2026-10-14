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
