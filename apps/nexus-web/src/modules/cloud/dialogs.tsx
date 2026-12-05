// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/cloud/dialogs.tsx
// Responsibility:   Implements dialogs.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Okna modułu Cloud: nazwa, udostępnianie linkiem, wersje, przenoszenie, wysłanie do rozmowy.

import { useEffect, useState } from "react";
import { api, type ConversationSummary } from "../../api";
import { DownloadIcon, FileIcon, TrashIcon } from "../../components/icons";
import { formatSize } from "../../run-state";
import { Checkbox, Select } from "../../ui";
import { describe } from "../_office/http";
import { BackIcon, CopyIcon, FolderIcon, LockIcon } from "../_office/icons";
import { buttonClass, copyText, ErrorBanner, Field, inputClass, Loading, Modal } from "../_office/ui";
import {
  breadcrumbs,
  cloudApi,
  parentPath,
  versionUrl,
  type CloudEntry,
  type CloudShare,
  type CloudVersion,
} from "./api";

export function formatDate(value: string | number | null): string {
  if (value === null || value === "") return "–";
  const date = typeof value === "number" ? new Date(value * 1000) : new Date(value);
  if (Number.isNaN(date.getTime())) return "–";
  return date.toLocaleString("pl-PL", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

// --- nazwa (nowy folder, zmiana nazwy) ---

export function NameDialog({
  title,
  initial,
  confirmLabel,
  onSubmit,
  onClose,
}: {
  title: string;
  initial: string;
  confirmLabel: string;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    const value = name.trim();
    if (!value) return;
    setBusy(true);
    setError("");
    try {
      await onSubmit(value);
      onClose();
    } catch (failure) {
      setError(describe(failure));
      setBusy(false);
    }
  };
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={buttonClass.secondary} onClick={onClose}>
            Anuluj
          </button>
          <button type="button" className={buttonClass.primary} disabled={busy || !name.trim()} onClick={submit}>
            {busy && <span className="spinner" />} {confirmLabel}
          </button>
        </>
      }
    >
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <input
          className={inputClass}
          value={name}
          maxLength={250}
          onChange={(event) => setName(event.target.value)}
          onFocus={(event) => {
            const dot = event.target.value.lastIndexOf(".");
            event.target.setSelectionRange(0, dot > 0 ? dot : event.target.value.length);
          }}
          aria-label="Nazwa"
        />
        <ErrorBanner message={error} />
      </form>
    </Modal>
  );
}

// --- udostępnianie linkiem ---

function tomorrow(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
}

export function ShareDialog({ entry, onClose, onChanged }: { entry: CloudEntry; onClose: () => void; onChanged: () => void }) {
  const [shares, setShares] = useState<CloudShare[] | null>(null);
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [usePassword, setUsePassword] = useState(false);
  const [expires, setExpires] = useState("");
  const [edycja, setEdycja] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");

  const load = () =>
    cloudApi
      .shares(entry.path)
      .then(setShares)
      .catch((failure) => setError(describe(failure)));
  useEffect(() => {
    load();
  }, [entry.path]);

  const create = async () => {
    setBusy(true);
    setError("");
    try {
      const share = await cloudApi.createShare({
        path: entry.path,
        password: usePassword ? password : undefined,
        expires: expires || undefined,
        allow_edit: edycja,
      });
      await copyText(share.url).catch(() => undefined);
      setCopied(share.id);
      setPassword("");
      setUsePassword(false);
      await load();
      onChanged();
    } catch (failure) {
      setError(describe(failure));
    } finally {
      setBusy(false);
    }
  };

  const change = async (share: CloudShare, body: Parameters<typeof cloudApi.updateShare>[1]) => {
    setError("");
    try {
      await cloudApi.updateShare(share.id, body);
      await load();
    } catch (failure) {
      setError(describe(failure));
    }
  };

  const remove = async (share: CloudShare) => {
    setError("");
    try {
      await cloudApi.deleteShare(share.id);
      await load();
      onChanged();
    } catch (failure) {
      setError(describe(failure));
    }
  };

  return (
    <Modal title={`Udostępnij: ${entry.name}`} onClose={onClose} wide>
      <div className="space-y-5">
        <ErrorBanner message={error} onClose={() => setError("")} />
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Linki publiczne</h3>
          {shares === null ? (
            <Loading />
          ) : shares.length === 0 ? (
            <p className="text-sm text-muted">Brak linków. Link publiczny pozwala otworzyć ten element bez logowania – każdemu, kto go dostanie.</p>
          ) : (
            <ul className="space-y-2">
              {shares.map((share) => (
                <li key={share.id} className="space-y-2 rounded-xl border border-line p-3">
                  <div className="flex items-center gap-2">
                    <input className={`${inputClass} font-mono text-xs`} value={share.url} readOnly aria-label="Link" />
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Kopiuj link"
                      onClick={() => copyText(share.url).then(() => setCopied(share.id))}
                    >
                      <CopyIcon />
                    </button>
                    <button type="button" className="icon-btn hover:text-danger" aria-label="Usuń link" onClick={() => remove(share)}>
                      <TrashIcon />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    {copied === share.id && <span className="text-success">Skopiowano do schowka</span>}
                    <span className="inline-flex items-center gap-1">
                      <LockIcon size={14} /> {share.has_password ? "z hasłem" : "bez hasła"}
                    </span>
                    <span>{share.expires ? `wygasa ${share.expires}` : "bez daty wygaśnięcia"}</span>
                    <span className={share.edycja ? "font-medium text-fg" : undefined}>
                      {share.edycja ? (entry.type === "folder" ? "może edytować i wgrywać" : "może edytować") : "tylko podgląd"}
                    </span>
                    <button
                      type="button"
                      className="text-accent hover:underline"
                      onClick={() => change(share, { allow_edit: !share.edycja })}
                    >
                      {share.edycja ? "Zmień na podgląd" : "Pozwól edytować"}
                    </button>
                    {share.webdav_url ? (
                      <button
                        type="button"
                        className="text-accent hover:underline"
                        title="Zapis nowej wersji z programu obsługującego WebDAV, bez konta"
                        onClick={() => copyText(share.webdav_url ?? "").then(() => setCopied(share.id))}
                      >
                        Kopiuj adres zapisu (WebDAV)
                      </button>
                    ) : null}
                    {share.has_password ? (
                      <button type="button" className="text-accent hover:underline" onClick={() => change(share, { password: "" })}>
                        Usuń hasło
                      </button>
                    ) : null}
                    {share.expires ? (
                      <button
                        type="button"
                        className="text-accent hover:underline"
                        onClick={() => change(share, { clear_expiration: true })}
                      >
                        Bez wygaśnięcia
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="space-y-3 rounded-xl border border-line bg-side p-3">
          <h3 className="text-sm font-semibold">Nowy link</h3>
          <Checkbox checked={usePassword} onChange={setUsePassword} label="Chroń hasłem" />
          {usePassword && (
            <input
              className={inputClass}
              type="password"
              autoComplete="new-password"
              placeholder="Hasło do linku (min. 10 znaków)"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          )}
          <Field label="Data wygaśnięcia (opcjonalnie)">
            <input className={inputClass} type="date" min={tomorrow()} value={expires} onChange={(event) => setExpires(event.target.value)} />
          </Field>
          <fieldset className="space-y-2 text-sm">
            <legend className="mb-1 text-[13px] font-medium">Osoba z linkiem</legend>
            {(
              [
                [false, "Tylko podgląd", "Może otworzyć i pobrać – bez zmian."],
                [
                  true,
                  "Może edytować",
                  entry.type === "folder"
                    ? "Może zmieniać, wgrywać i usuwać pliki w folderze – bez konta Nexus."
                    : "Może zapisać nową wersję pliku bez konta Nexus; poprzednie zostają w historii wersji.",
                ],
              ] as const
            ).map(([wartosc, nazwa, opis]) => (
              <label key={nazwa} className="flex cursor-pointer items-start gap-2">
                <input type="radio" name="uprawnienia-linku" className="mt-1" checked={edycja === wartosc} onChange={() => setEdycja(wartosc)} />
                <span>
                  <span className="block">{nazwa}</span>
                  <span className="block text-[13px] text-muted">{opis}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            className={buttonClass.primary}
            disabled={busy || (usePassword && password.length < 10)}
            onClick={create}
          >
            {busy && <span className="spinner" />} Utwórz link i skopiuj
          </button>
        </section>
      </div>
    </Modal>
  );
}

// --- wersje ---

export function VersionsDialog({ entry, onClose, onRestored }: { entry: CloudEntry; onClose: () => void; onRestored: () => void }) {
  const [versions, setVersions] = useState<CloudVersion[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => {
    cloudApi
      .versions(entry.path)
      .then(setVersions)
      .catch((failure) => setError(describe(failure)));
  }, [entry.path]);

  const restore = async (version: CloudVersion) => {
    setBusy(version.id);
    setError("");
    try {
      await cloudApi.restoreVersion(entry.path, version.id);
      onRestored();
      onClose();
    } catch (failure) {
      setError(describe(failure));
      setBusy("");
    }
  };

  return (
    <Modal title={`Wersje: ${entry.name}`} onClose={onClose} wide>
      <div className="space-y-3">
        <p className="text-sm text-muted">
          Chmura zapisuje poprzednie wersje przy każdej zmianie pliku. Przywrócenie nie usuwa bieżącej zawartości – staje się
          ona kolejną wersją.
        </p>
        <ErrorBanner message={error} />
        <div className="flex items-center gap-3 rounded-xl border border-accent/40 bg-accent-soft/40 px-3 py-2.5 text-sm">
          <FileIcon className="text-accent" />
          <span className="min-w-0 flex-1">
            <span className="font-medium">Bieżąca wersja</span>
            <span className="block text-xs text-muted">
              {formatDate(entry.modified)} · {entry.size !== null ? formatSize(entry.size) : "–"}
            </span>
          </span>
        </div>
        {versions === null ? (
          <Loading />
        ) : versions.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">Ten plik nie ma jeszcze poprzednich wersji.</p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {versions.map((version) => (
              <li key={version.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block">{version.label || formatDate(version.modified)}</span>
                  <span className="block text-xs text-muted">
                    {version.label ? `${formatDate(version.modified)} · ` : ""}
                    {version.size !== null ? formatSize(version.size) : "–"}
                    {version.author ? ` · ${version.author}` : ""}
                  </span>
                </span>
                <a className="icon-btn" href={versionUrl(entry.path, version.id)} aria-label="Pobierz wersję">
                  <DownloadIcon />
                </a>
                <button type="button" className={buttonClass.secondary} disabled={busy !== ""} onClick={() => restore(version)}>
                  {busy === version.id && <span className="spinner" />} Przywróć
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}

// --- przenoszenie i kopiowanie ---

export function MoveDialog({
  entries,
  start,
  onClose,
  onDone,
}: {
  entries: CloudEntry[];
  start: string;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [path, setPath] = useState(start);
  const [folders, setFolders] = useState<CloudEntry[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const moving = new Set(entries.map((entry) => entry.path));
  useEffect(() => {
    setFolders(null);
    cloudApi
      .list(path)
      .then((listing) => setFolders(listing.entries.filter((entry) => entry.type === "folder")))
      .catch((failure) => setError(describe(failure)));
  }, [path]);

  const run = async (copy: boolean) => {
    setBusy(true);
    setError("");
    try {
      await cloudApi.move(
        entries.map((entry) => entry.path),
        path,
        copy,
      );
      onDone(`${copy ? "Skopiowano" : "Przeniesiono"} ${entries.length === 1 ? entries[0].name : `${entries.length} elementy`} do ${path}`);
      onClose();
    } catch (failure) {
      setError(describe(failure));
      setBusy(false);
    }
  };
  const sameFolder = entries.every((entry) => parentPath(entry.path) === path);

  return (
    <Modal
      title={entries.length === 1 ? `Przenieś: ${entries[0].name}` : `Przenieś ${entries.length} elementy`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={buttonClass.secondary} disabled={busy} onClick={() => run(true)}>
            Kopiuj tutaj
          </button>
          <button type="button" className={buttonClass.primary} disabled={busy || sameFolder} onClick={() => run(false)}>
            {busy && <span className="spinner" />} Przenieś tutaj
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1 text-sm">
          {path !== "/" && (
            <button type="button" className="icon-btn size-7" aria-label="Folder wyżej" onClick={() => setPath(parentPath(path))}>
              <BackIcon size={16} />
            </button>
          )}
          {breadcrumbs(path).map((crumb, index, all) => (
            <span key={crumb.path} className="flex items-center gap-1">
              <button type="button" className="rounded px-1 hover:bg-hover" onClick={() => setPath(crumb.path)}>
                {crumb.name}
              </button>
              {index < all.length - 1 && <span className="text-muted">/</span>}
            </span>
          ))}
        </div>
        <ErrorBanner message={error} />
        {folders === null ? (
          <Loading />
        ) : folders.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">Brak podfolderów.</p>
        ) : (
          <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-xl border border-line">
            {folders.map((folder) => (
              <li key={folder.path}>
                <button
                  type="button"
                  disabled={moving.has(folder.path)}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-hover disabled:opacity-40"
                  onClick={() => setPath(folder.path)}
                >
                  <FolderIcon className="text-accent" />
                  <span className="truncate">{folder.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}

// --- wysłanie do rozmowy ---

export function SendToChatDialog({
  entries,
  onClose,
  onSent,
}: {
  entries: CloudEntry[];
  onClose: () => void;
  onSent: (conversationId: string) => void;
}) {
  const files = entries.filter((entry) => entry.type === "file");
  const [text, setText] = useState("");
  const [target, setTarget] = useState("");
  const [send, setSend] = useState(true);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api
      .conversations()
      .then((list) => setConversations(list.slice(0, 30)))
      .catch(() => setConversations([]));
  }, []);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await cloudApi.toConversation({
        paths: files.map((entry) => entry.path),
        conversation_id: target || null,
        text,
        send,
      });
      onSent(result.conversation_id);
    } catch (failure) {
      setError(describe(failure));
      setBusy(false);
    }
  };

  return (
    <Modal
      title="Wyślij do rozmowy"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={buttonClass.secondary} onClick={onClose}>
            Anuluj
          </button>
          <button type="button" className={buttonClass.primary} disabled={busy || files.length === 0} onClick={submit}>
            {busy && <span className="spinner" />} {send ? "Wyślij do asystenta" : "Dołącz do rozmowy"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <ul className="space-y-1 text-sm">
          {files.map((entry) => (
            <li key={entry.path} className="flex items-center gap-2">
              <FileIcon size={16} className="shrink-0 text-muted" />
              <span className="truncate">{entry.name}</span>
              <span className="shrink-0 text-xs text-muted">{entry.size !== null ? formatSize(entry.size) : ""}</span>
            </li>
          ))}
        </ul>
        {files.length < entries.length && (
          <p className="text-xs text-muted">Foldery są pomijane – wybierz pliki z ich wnętrza.</p>
        )}
        <Select
          label="Rozmowa"
          value={target}
          onChange={setTarget}
          options={[
            { value: "", label: "Nowa rozmowa" },
            ...conversations.map((conversation) => ({
              value: conversation.id,
              label: `${conversation.title}${conversation.active ? " (trwa zadanie)" : ""}`,
              disabled: conversation.active,
            })),
          ]}
        />
        <Checkbox checked={send} onChange={setSend} label="Od razu wyślij wiadomość do asystenta" />
        {send && (
          <Field label="Polecenie (opcjonalnie)">
            <textarea
              className={`${inputClass} min-h-24 resize-y`}
              placeholder="Np. Streść te dokumenty i wypisz terminy płatności."
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </Field>
        )}
        <ErrorBanner message={error} />
      </div>
    </Modal>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
