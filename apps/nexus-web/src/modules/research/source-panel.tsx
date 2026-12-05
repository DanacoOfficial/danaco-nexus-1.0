// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/research/source-panel.tsx
// Responsibility:   Implements source-panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Widok źródła obok raportu: pozycja z listy źródeł, podgląd strony i zapis w bazie wiedzy.

import { useEffect, useState } from "react";
import { CheckIcon, CloseIcon } from "../../components/icons";
import { adresWNexusOne, useNexusOne } from "../../nexus-one";
import { BrakKredytow } from "../../payments/missing-credits";
import { czyBrakSrodkow } from "../../payments/missing-funds";
import { Button, Select } from "../../ui";
import { errorText, nazwaKolekcji, researchApi, type Collection, type PagePreview } from "./api";
import { hostname, type Citation } from "./citations";
import { ExternalIcon, LibraryIcon } from "./icons";

interface Props {
  citation: Citation;
  collections: Collection[];
  defaultCollection: string | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Czy pozycja listy źródeł zawiera coś poza tytułem i adresem (na przykład autorów, datę, cytowanie). */
function hasDetails(citation: Citation): boolean {
  const rest = citation.text
    .replace(citation.url, "")
    .replace(citation.title, "")
    .replace(/[\s–—\-:,.()[\]<>]+/g, "");
  return rest.length > 0;
}

export function SourcePanel({ citation, collections, defaultCollection, onClose, onSaved }: Props) {
  const [preview, setPreview] = useState<PagePreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [target, setTarget] = useState(defaultCollection ?? collections[0]?.id ?? "");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const maNexusOne = useNexusOne();
  const adresNexusOne = maNexusOne && citation.url ? adresWNexusOne(citation.url) : null;

  useEffect(() => {
    setPreview(null);
    setError("");
    setSaved(false);
  }, [citation.n, citation.url]);

  useEffect(() => {
    if (!target && collections.length) setTarget(defaultCollection ?? collections[0].id);
  }, [collections, defaultCollection, target]);

  const loadPreview = () => {
    if (!citation.url) return;
    setLoading(true);
    setError("");
    researchApi
      .preview(citation.url)
      .then(setPreview)
      .catch((failure) => setError(errorText(failure)))
      .finally(() => setLoading(false));
  };

  const save = () => {
    if (!target || !citation.url) return;
    setSaving(true);
    setError("");
    researchApi
      .addSource(target, { url: citation.url })
      .then(() => {
        setSaved(true);
        onSaved();
      })
      .catch((failure) => setError(errorText(failure)))
      .finally(() => setSaving(false));
  };

  return (
    <aside
      className="fixed inset-0 z-30 flex flex-col bg-app lg:static lg:z-auto lg:w-[420px] lg:shrink-0 lg:border-l lg:border-line"
      aria-label={`Źródło ${citation.n}`}
    >
      <header className="safe-top flex items-center gap-2 border-b border-line px-4 py-2.5">
        <span className="grid size-6 shrink-0 place-items-center rounded-md bg-accent-soft text-xs font-semibold text-accent">
          {citation.n}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {citation.url ? hostname(citation.url) : "Źródło"}
        </span>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Zamknij podgląd źródła">
          <CloseIcon size={18} />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <h3 className="text-[15px] leading-snug font-semibold">{citation.title || citation.url}</h3>
        {hasDetails(citation) && <p className="mt-2 text-sm break-words text-muted">{citation.text}</p>}
        {citation.url && (
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={citation.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm transition-colors hover:bg-raised"
            >
              <ExternalIcon size={15} /> Otwórz stronę
            </a>
            {adresNexusOne && (
              <a
                href={adresNexusOne}
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm transition-colors hover:bg-raised"
              >
                Otwórz w Nexus One
              </a>
            )}
            {!preview && (
              <Button
                variant="secondary"
                size="sm"
                onClick={loadPreview}
                disabled={loading}
              >
                {loading ? <span className="spinner size-3.5" /> : null}
                {loading ? "Pobieram…" : "Pokaż treść"}
              </Button>
            )}
          </div>
        )}
        {citation.url && collections.length > 0 && (
          <div className="mt-4 rounded-xl border border-line bg-raised/50 p-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <LibraryIcon size={16} className="text-muted" /> Zapisz w bazie wiedzy
            </div>
            <div className="mt-2 flex gap-2">
              <Select
                label="Kolekcja"
                hideLabel
                size="sm"
                className="min-w-0 flex-1"
                value={target}
                onChange={setTarget}
                options={collections.map((collection) => ({ value: collection.id, label: nazwaKolekcji(collection.name) }))}
              />
              <Button
                variant="primary"
                size="sm"
                onClick={save}
                disabled={saving || saved}
              >
                {saved ? <CheckIcon size={15} /> : saving ? <span className="spinner size-3.5" /> : null}
                {saved ? "Zapisano" : "Zapisz"}
              </Button>
            </div>
          </div>
        )}
        {error && czyBrakSrodkow(error) ? (
          <div className="mt-4">
            <BrakKredytow komunikat={error} onZamknij={() => setError("")} />
          </div>
        ) : (
          error && (
            <div role="alert" className="mt-4 rounded-xl border border-danger/40 bg-danger-soft px-3 py-2 text-sm text-danger">
              {error}
            </div>
          )
        )}
        {preview && (
          <article className="mt-5 border-t border-line pt-4">
            <div className="text-xs text-muted">
              {[preview.site_name, preview.author, preview.published?.slice(0, 10)].filter(Boolean).join(" · ")}
            </div>
            <h4 className="mt-1 font-semibold">{preview.title}</h4>
            {preview.description && <p className="mt-1 text-sm text-muted">{preview.description}</p>}
            <div className="mt-3 text-sm leading-6 break-words whitespace-pre-wrap">{preview.text}</div>
            {preview.truncated && <p className="mt-3 text-xs text-muted">Treść skrócona.</p>}
          </article>
        )}
      </div>
    </aside>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
