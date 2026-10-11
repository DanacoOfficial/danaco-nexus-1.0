import type { MessageKey } from '../i18n/messages';

/** Asks the person to confirm group members whose addresses are outside their own domains. */
export function ExternalMembersConfirmation({
  t,
  members,
  onConfirm,
  onCancel,
}: {
  t: Record<MessageKey, string>;
  members: readonly string[];
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      role="alertdialog"
      aria-labelledby="nm-external-title"
      className="flex flex-col gap-3 rounded-xl border border-line bg-subtle p-4"
    >
      <h3 id="nm-external-title" className="font-semibold">
        {t.externalMembersTitle}
      </h3>
      <p>{t.externalMembersWarning}</p>
      <ul className="flex flex-col gap-1">
        {members.map((member) => (
          <li key={member} className="break-all font-mono text-sm">
            {member}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="rounded-xl bg-accent px-5 py-2 font-semibold text-on-accent"
          onClick={onConfirm}
        >
          {t.confirmExternal}
        </button>
        <button type="button" className="px-3 py-2 text-muted" onClick={onCancel}>
          {t.cancel}
        </button>
      </div>
    </div>
  );
}
