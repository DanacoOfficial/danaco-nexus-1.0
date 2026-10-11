'use client';

import { useEffect, useState } from 'react';
import type { AssistantPolicy, AssistantPolicyApi } from '../../client/assistant-policy';
import type { MessageKey } from '../../i18n/messages';

export interface AssistantSectionProps {
  t: Record<MessageKey, string>;
  api: Pick<AssistantPolicyApi, 'get' | 'setLocalOnly'>;
}

/** Where the assistant may send message text: to the Nexus assistant, or only to the model on this installation. */
export function AssistantSection({ t, api }: AssistantSectionProps) {
  const [policy, setPolicy] = useState<AssistantPolicy | null>(null);
  const [problem, setProblem] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get().then(setPolicy, () => {
      setProblem(true);
    });
  }, [api]);

  async function change(localOnly: boolean) {
    setSaving(true);
    setProblem(false);
    try {
      setPolicy(await api.setLocalOnly(localOnly));
    } catch {
      setProblem(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p>{t.assistantSettingsIntro}</p>
      {!policy && !problem ? <p className="text-muted">{t.loading}</p> : null}
      {policy ? (
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={policy.localOnly}
            disabled={saving || policy.organizationLocalOnly}
            onChange={(event) => {
              void change(event.target.checked);
            }}
          />
          <span className="flex flex-col">
            <span>{t.assistantLocalOnly}</span>
            <span className="text-sm text-muted">
              {policy.organizationLocalOnly ? t.assistantLocalOnlyByOrganization : t.assistantLocalOnlyHint}
            </span>
          </span>
        </label>
      ) : null}
      {problem ? (
        <p role="alert" className="text-danger">
          {t.error}
        </p>
      ) : null}
    </div>
  );
}
