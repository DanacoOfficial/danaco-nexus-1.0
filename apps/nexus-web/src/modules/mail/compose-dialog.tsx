// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/mail/compose-dialog.tsx
// Responsibility:   Implements compose-dialog.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Edycja wiadomości przed wysłaniem (nowa, odpowiedź, szkic przygotowany przez Nexusa).
//
// Wysyłka zawsze wymaga kliknięcia „Wyślij” i potwierdzenia adresatów w tym oknie.

import { useRef, useState } from "react";
import { describe } from "../_office/http";
import { SendMailIcon } from "../_office/icons";
import { Button, Checkbox, Select } from "../../ui";
import { ErrorBanner, Field, inputClass, Modal, useConfirm } from "../_office/ui";
import { mailApi, parseAddresses, type DraftPayload, type MailAccount, type PendingMail } from "./api";

export function ComposeDialog({
  initial,
  pending,
  accounts,
  onClose,
  onDone,
}: {
  initial: DraftPayload;
  /** Konta pocztowe (pierwsze – domyślne). */
  accounts: MailAccount[];
  /** Istniejąca oczekująca wiadomość (na przykład od Nexusa) – zmiany zapisywane są w niej. */
  pending?: PendingMail;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [account, setAccount] = useState(initial.account || accounts[0]?.id || "");
  const [signature, setSignature] = useState(initial.signature !== false);
  const [to, setTo] = useState(initial.to.join(", "));
  const [cc, setCc] = useState(initial.cc.join(", "));
  const [bcc, setBcc] = useState(initial.bcc.join(", "));
  const [showCopies, setShowCopies] = useState(initial.cc.length > 0 || initial.bcc.length > 0);
  const [subject, setSubject] = useState(initial.subject);
  const [body, setBody] = useState(initial.body);
  const [error, setError] = useState(pending?.error ?? "");
  const [busy, setBusy] = useState<"" | "send" | "save" | "draft">("");
  const [confirm, confirmDialog] = useConfirm();
  const zapisana = useRef<string | null>(pending?.id ?? null);

  const sender = accounts.find((item) => item.id === account.toLowerCase()) ?? accounts[0];

  const draft = (): DraftPayload => ({
    ...initial,
    account,
    signature,
    to: parseAddresses(to),
    cc: parseAddresses(cc),
    bcc: parseAddresses(bcc),
    subject: subject.trim(),
    body,
  });

  /**
   * Zapisuje treść jako oczekującą wiadomość (nową albo istniejącą) i zwraca jej identyfikator.
   * Ponowna próba po błędzie wysyłki zmienia już założoną wiadomość zamiast zakładać kolejną.
   */
  const store = async (): Promise<string> => {
    const value = draft();
    if (zapisana.current) {
      const { reply: _reply, in_reply_to: _inReplyTo, references: _references, ...changes } = value;
      await mailApi.updatePending(zapisana.current, changes);
      return zapisana.current;
    }
    zapisana.current = (await mailApi.createPending(value)).id;
    return zapisana.current;
  };

  const act = async (kind: "send" | "save" | "draft") => {
    setError("");
    const value = draft();
    if (kind === "send") {
      if (!value.to.length) {
        setError("Podaj adresata.");
        return;
      }
      const recipients = [...value.to, ...value.cc, ...value.bcc];
      const ok = await confirm({
        title: "Wysłać wiadomość?",
        message: (
          <>
            Wiadomość <strong>„{value.subject || "(bez tematu)"}”</strong> zostanie wysłana z konta{" "}
            <strong>{sender?.address ?? account}</strong> do: <strong>{recipients.join(", ")}</strong>.
          </>
        ),
        confirmLabel: "Wyślij",
      });
      if (!ok) return;
    }
    setBusy(kind);
    try {
      const id = await store();
      if (kind === "send") {
        await mailApi.send(id);
        onDone("Wiadomość wysłana");
      } else if (kind === "draft") {
        const result = await mailApi.saveDraft(id);
        onDone(`Zapisano w folderze ${result.folder}`);
      } else {
        onDone("Zapisano w oczekujących");
      }
      onClose();
    } catch (failure) {
      setError(describe(failure));
      setBusy("");
    }
  };

  return (
    <>
    <Modal
      title={pending ? "Wiadomość do zatwierdzenia" : initial.reply ? "Odpowiedź" : "Nowa wiadomość"}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" className="mr-auto" disabled={busy !== ""} onClick={() => act("draft")}>
            {busy === "draft" && <span className="spinner" />} Zapisz w Szkicach
          </Button>
          <Button variant="secondary" disabled={busy !== ""} onClick={() => act("save")}>
            {busy === "save" && <span className="spinner" />} Na później
          </Button>
          <Button variant="primary" disabled={busy !== ""} onClick={() => act("send")}>
            {busy === "send" ? <span className="spinner" /> : <SendMailIcon size={17} />} Wyślij
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {pending && (
          <p className="rounded-xl bg-accent-soft/50 px-3 py-2 text-sm">
            Treść przygotował asystent. Sprawdź adresatów i treść – nic nie zostanie wysłane bez Twojego kliknięcia.
          </p>
        )}
        {accounts.length > 1 ? (
          <Select
            label="Od"
            value={sender?.id ?? null}
            onChange={setAccount}
            options={accounts.map((item) => ({
              value: item.id,
              label: item.name ? `${item.name} <${item.address}>` : item.address,
            }))}
          />
        ) : null}
        <Field label="Do">
          <input className={inputClass} value={to} onChange={(event) => setTo(event.target.value)} placeholder="adres@firma.pl, …" />
        </Field>
        {showCopies ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="DW (kopia)">
              <input className={inputClass} value={cc} onChange={(event) => setCc(event.target.value)} />
            </Field>
            <Field label="UDW (ukryta kopia)">
              <input className={inputClass} value={bcc} onChange={(event) => setBcc(event.target.value)} />
            </Field>
          </div>
        ) : (
          <button type="button" className="text-xs text-accent hover:underline" onClick={() => setShowCopies(true)}>
            Dodaj DW / UDW
          </button>
        )}
        <Field label="Temat">
          <input className={inputClass} value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={300} />
        </Field>
        <Field label="Treść">
          <textarea
            className={`${inputClass} min-h-64 resize-y font-sans leading-relaxed`}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        </Field>
        {sender?.signature && (
          <Checkbox checked={signature} onChange={setSignature} label={`Dołącz podpis konta ${sender.address}`} />
        )}
        {(initial.file_ids?.length ?? 0) > 0 && (
          <p className="text-xs text-muted">Załączniki z rozmowy: {initial.file_ids?.length}</p>
        )}
        <ErrorBanner message={error} />
      </div>
    </Modal>
    {confirmDialog}
    </>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
