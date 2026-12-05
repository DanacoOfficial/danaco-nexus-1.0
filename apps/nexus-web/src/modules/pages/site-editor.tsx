// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/modules/pages/site-editor.tsx
// Responsibility:   Implements site-editor.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Edycja strony rozmową obok podglądu na żywo; wersje, pliki i publikacja.

import { useCallback, useEffect, useRef, useState } from "react";
import type { RunEvent } from "../../api";
import { CloseIcon, RefreshIcon } from "../../components/icons";
import { formatSize } from "../../run-state";
import { useOtwieraniePaneli } from "../../shell/panels/context-panels";
import { useOknoModalne } from "../../ui/use-window-modal";
import { Button, Select } from "../../ui";
import { useConfirm, useZapytaj } from "../_office/ui";
import { ChatPanel } from "../_creative/chat-panel";
import { errorText } from "../_creative/http";
import {
  ArrowLeftIcon,
  CodeIcon,
  DesktopIcon,
  ExternalIcon,
  GlobeIcon,
  HistoryIcon,
  PhoneIcon,
  TabletIcon,
} from "../_creative/icons";
import { DEVICE_WIDTHS, sitePrefix, stripSitePrefix, type Device } from "../_creative/logic";
import { ErrorBanner, Segmented, Spinner } from "../_creative/ui";
import { useConversation } from "../_creative/use-conversation";
import { formatDate, sitesApi, type SiteDetail } from "./api";

type Panel = "none" | "versions" | "files";

const POWOD_BRAKU_SZKICU = "Najpierw poproś asystenta o zbudowanie strony – wtedy pojawi się szkic do publikacji.";

export function SiteEditor({
  address,
  firstPrompt,
  onBack,
  openConversation,
}: {
  address: string;
  firstPrompt?: string;
  onBack: () => void;
  openConversation: (id: string) => void;
}) {
  const [site, setSite] = useState<SiteDetail | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [page, setPage] = useState("");
  const [frameKey, setFrameKey] = useState(0);
  const [panel, setPanel] = useState<Panel>("none");
  const [mobileTab, setMobileTab] = useState<"chat" | "preview">("chat");
  const [source, setSource] = useState<{ path: string; content: string } | null>(null);
  const [inspekcjaOtwarta, setInspekcja] = useState(false);
  const panele = useOtwieraniePaneli();
  // Znacznik wygasa, gdy użytkownik zamknie panel podglądu: zmiana szerokości nie otwiera go wtedy ponownie.
  const inspekcja =
    inspekcjaOtwarta &&
    (panele?.otwartePanele === undefined ||
      panele.otwartePanele.some((z) => z.rodzaj === "preview-www" && site !== null && z.adres.startsWith(site.preview_url)));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const promptSent = useRef(false);
  const [potwierdz, oknoPotwierdzenia] = useConfirm();
  const [zapytaj, oknoPytania] = useZapytaj();

  const refreshSite = useCallback(
    () =>
      sitesApi
        .get(address)
        .then(setSite)
        .catch((failure) => setError(errorText(failure))),
    [address],
  );

  useEffect(() => {
    refreshSite();
    sitesApi
      .conversation(address)
      .then((result) => setConversationId(result.conversation_id))
      .catch((failure) => setError(errorText(failure)));
  }, [address, refreshSite]);

  const onEvent = useCallback(
    (event: RunEvent) => {
      const name = String(event.data.name ?? "");
      if (event.type === "tool.finished" && name.includes("site_")) {
        setFrameKey((key) => key + 1);
        refreshSite();
      }
      if (event.type === "run.completed" || event.type === "run.failed") refreshSite();
    },
    [refreshSite],
  );

  const conversation = useConversation(conversationId, onEvent);

  // Pierwsza wiadomość z opisem strony (po utworzeniu) – wysyłana raz, gdy rozmowa jest pusta.
  useEffect(() => {
    if (!firstPrompt || promptSent.current || !conversation.detail || conversation.detail.turns.length) return;
    promptSent.current = true;
    conversation.send(sitePrefix(address) + firstPrompt);
  }, [firstPrompt, conversation, address]);

  const act = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      await refreshSite();
      setFrameKey((key) => key + 1);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setBusy(false);
    }
  };

  // Pusta strona (asystent jeszcze nic nie zbudował) nie ma czego publikować.
  const maSzkic = (site?.files.length ?? 0) > 0;
  const publicUrl = `${window.location.origin}/s/${address}/`;
  const publish = async () => {
    const first = !site?.published_at;
    const zgoda = await potwierdz({
      title: first ? "Opublikować stronę?" : "Zaktualizować publikację?",
      message: first
        ? `Strona będzie dostępna publicznie dla każdego pod adresem ${publicUrl}`
        : `Opublikowana wersja zostanie zastąpiona bieżącym szkicem. Zmiany będą od razu widoczne pod ${publicUrl}`,
      confirmLabel: first ? "Opublikuj" : "Aktualizuj publikację",
    });
    if (zgoda) act(() => sitesApi.publish(address));
  };
  const unpublish = async () => {
    const zgoda = await potwierdz({
      title: "Wycofać publikację?",
      message: "Adres publiczny przestanie działać. Szkic zostaje.",
      confirmLabel: "Wycofaj",
      danger: true,
    });
    if (zgoda) act(() => sitesApi.unpublish(address));
  };
  const saveVersion = async () => {
    const note = await zapytaj({
      tytul: "Zapisz wersję",
      etykieta: "Opis wersji",
      opis: "Opcjonalny – pomaga znaleźć tę wersję na liście.",
      dozwolonePuste: true,
      maxDlugosc: 200,
    });
    if (note !== null) act(() => sitesApi.saveVersion(address, note));
  };
  const restore = async (version: string) => {
    const zgoda = await potwierdz({
      title: `Przywrócić wersję ${version}?`,
      message: "Bieżący szkic zostanie zapisany jako nowa wersja.",
      confirmLabel: "Przywróć",
    });
    if (zgoda) act(() => sitesApi.restore(address, version));
  };
  const showSource = (path: string) =>
    sitesApi
      .readFile(address, path)
      .then(setSource)
      .catch((failure) => setError(errorText(failure)));

  const htmlPages = (site?.files ?? []).filter((file) => /\.html?$/i.test(file.path)).map((file) => file.path);
  const width = DEVICE_WIDTHS[device];
  const frameSrc = site ? `${site.preview_url}${page}` : "";
  // Podgląd z inspekcją w drugim panelu okna roboczego; szerokość urządzenia jedzie w adresie.
  const otworzInspekcje = (urzadzenie: Device = device, podstrona = page) => {
    if (!site || !panele) return;
    const parametr = urzadzenie === "desktop" ? "" : `${podstrona.includes("?") ? "&" : "?"}urzadzenie=${urzadzenie === "tablet" ? "tablet" : "telefon"}`;
    panele.otworzObok({ rodzaj: "preview-www", adres: `${site.preview_url}${podstrona}${parametr}` });
    setInspekcja(true);
  };
  const zmienUrzadzenie = (next: Device) => {
    setDevice(next);
    if (inspekcja) otworzInspekcje(next);
  };
  const zmienPodstrone = (path: string) => {
    const next = path === "index.html" ? "" : path;
    setPage(next);
    if (inspekcja) otworzInspekcje(device, next);
  };
  const textFile = (path: string) => /\.(html?|css|m?js|json|svg|txt|md|xml|csv|webmanifest)$/i.test(path);

  return (
    <>
      <div className="@container flex h-full min-h-0 flex-col">
        <header className="safe-top flex flex-wrap items-center gap-2 border-b border-line/60 px-3 py-2 @3xl:px-4">
          <button type="button" className="icon-btn" onClick={onBack} aria-label="Wróć do listy stron">
            <ArrowLeftIcon />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[15px] font-semibold">{site?.title ?? address}</h1>
            <p className="truncate font-mono text-xs text-muted">
              /s/{address}/ · {site?.published_at ? `opublikowana ${formatDate(site.published_at)}` : "szkic"}
            </p>
          </div>
          <button
            type="button"
            className={`icon-btn ${panel === "files" ? "bg-hover text-fg" : ""}`}
            onClick={() => setPanel(panel === "files" ? "none" : "files")}
            aria-label="Pliki strony"
            title="Pliki strony"
          >
            <CodeIcon />
          </button>
          <button
            type="button"
            className={`icon-btn ${panel === "versions" ? "bg-hover text-fg" : ""}`}
            onClick={() => setPanel(panel === "versions" ? "none" : "versions")}
            aria-label="Wersje"
            title="Wersje"
          >
            <HistoryIcon />
          </button>
          {site?.published_at && (
            <>
              <a className="icon-btn" href={site.public_url} target="_blank" rel="noopener noreferrer" aria-label="Otwórz opublikowaną stronę" title="Otwórz opublikowaną stronę">
                <ExternalIcon />
              </a>
              <Button variant="secondary" onClick={unpublish} disabled={busy}>
                Wycofaj
              </Button>
            </>
          )}
          <Button
            variant="primary"
            onClick={publish}
            disabled={busy || !site || !maSzkic}
            disabledReason={site && !maSzkic ? POWOD_BRAKU_SZKICU : undefined}
          >
            <GlobeIcon size={16} /> {site?.published_at ? "Aktualizuj publikację" : "Opublikuj"}
          </Button>
        </header>

        {site?.publish_request && (
          <div className="flex flex-wrap items-center gap-2 border-b border-accent/30 bg-accent-soft/60 px-4 py-2 text-sm">
            <span className="flex-1">
              Asystent proponuje publikację strony{site.publish_request.note ? `: ${site.publish_request.note.replace(/\.$/, "")}.` : "."} Sprawdź podgląd i
              zatwierdź.
            </span>
            <Button variant="secondary" onClick={() => act(() => sitesApi.rejectPublish(address))} disabled={busy}>
              Odrzuć
            </Button>
            <Button variant="primary" onClick={publish} disabled={busy || !maSzkic}>
              Opublikuj
            </Button>
          </div>
        )}
        {error && (
          <div className="px-4 pt-2">
            <ErrorBanner text={error} onClose={() => setError("")} />
          </div>
        )}

        <div className="flex border-b border-line/60 @5xl:hidden">
          {(["chat", "preview"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              className={`flex-1 py-2 text-sm ${mobileTab === tab ? "border-b-2 border-accent font-medium" : "text-muted"}`}
              onClick={() => setMobileTab(tab)}
            >
              {tab === "chat" ? "Rozmowa" : "Podgląd"}
            </button>
          ))}
        </div>

        <div className="relative flex min-h-0 flex-1">
          <section
            className={`min-h-0 w-full flex-col border-line/60 @5xl:flex @5xl:w-[400px] @5xl:shrink-0 @5xl:border-r @7xl:w-[440px] ${
              mobileTab === "chat" ? "flex" : "hidden"
            }`}
          >
            <ChatPanel
              conversation={conversation}
              conversationId={conversationId}
              placeholder="Opisz zmianę, np. „dodaj cennik”"
              prepare={(text) => sitePrefix(address) + text}
              display={stripSitePrefix}
              accept="image/*,.svg,.pdf,.woff2,.ttf,.mp4,.webm"
              empty={
                <div className="space-y-2">
                  {/* „w podglądzie”, a nie „obok”: obok jest dopiero od szerokości `lg`. Niżej
                      podgląd siedzi w zakładce (patrz `mobileTab`), więc „obok” kazało szukać
                      czegoś, czego na telefonie nie widać. */}
                  <p>Opisz, co ma się znaleźć na stronie – asystent zbuduje ją i zobaczysz efekt na żywo w podglądzie.</p>
                  {conversationId && (
                    <button type="button" className="text-accent hover:underline" onClick={() => openConversation(conversationId)}>
                      Otwórz tę rozmowę na czacie
                    </button>
                  )}
                </div>
              }
            />
          </section>

          <section className={`min-h-0 flex-1 flex-col bg-side @5xl:flex ${mobileTab === "preview" ? "flex" : "hidden"}`}>
            <div className="flex flex-wrap items-center gap-2 border-b border-line/60 px-3 py-2">
              <Segmented
                label="Szerokość podglądu"
                value={device}
                onChange={zmienUrzadzenie}
                options={[
                  { value: "desktop", label: "Komputer", icon: <DesktopIcon size={15} /> },
                  { value: "tablet", label: "Tablet", icon: <TabletIcon size={15} /> },
                  { value: "phone", label: "Telefon", icon: <PhoneIcon size={15} /> },
                ]}
              />
              {htmlPages.length > 1 && (
                <Select
                  label="Podstrona"
                  hideLabel
                  size="sm"
                  className="w-44"
                  value={page || "index.html"}
                  onChange={zmienPodstrone}
                  options={htmlPages.map((path) => ({ value: path, label: path }))}
                />
              )}
              <span className="flex-1" />
              {panele && (
                <Button variant="secondary" size="sm" onClick={() => otworzInspekcje()} disabled={!site}>
                  Podgląd z inspekcją
                </Button>
              )}
              {conversation.running && <Spinner label="Asystent pracuje…" />}
              <button type="button" className="icon-btn" onClick={() => setFrameKey((key) => key + 1)} aria-label="Odśwież podgląd">
                <RefreshIcon size={18} />
              </button>
              {site && (
                <a className="icon-btn" href={frameSrc} target="_blank" rel="noopener noreferrer" aria-label="Otwórz podgląd w nowej karcie">
                  <ExternalIcon size={18} />
                </a>
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-auto p-3">
              {site ? (
                <div
                  className="mx-auto h-full overflow-hidden rounded-xl border border-line bg-white shadow-sm transition-[width]"
                  style={{ width: width ? `${width}px` : "100%", maxWidth: "100%" }}
                >
                  <iframe
                    key={frameKey}
                    title={`Podgląd strony ${site.title}`}
                    src={frameSrc}
                    sandbox="allow-scripts allow-forms allow-popups allow-modals"
                    referrerPolicy="no-referrer"
                    className="h-full w-full border-0"
                  />
                </div>
              ) : (
                <Spinner label="Wczytywanie podglądu…" />
              )}
            </div>
          </section>

          {panel !== "none" && site && (
            <aside className="absolute inset-y-0 right-0 z-10 flex w-full max-w-sm animate-rise flex-col border-l border-line bg-app shadow-xl">
              <div className="flex items-center gap-2 border-b border-line/60 px-4 py-3">
                <h2 className="flex-1 font-medium">{panel === "versions" ? "Wersje" : "Pliki strony"}</h2>
                {panel === "versions" && (
                  <Button variant="secondary" onClick={saveVersion} disabled={busy}>
                    Zapisz wersję
                  </Button>
                )}
                <button type="button" className="icon-btn" onClick={() => setPanel("none")} aria-label="Zamknij panel">
                  <CloseIcon size={18} />
                </button>
              </div>
              <ul className="min-h-0 flex-1 divide-y divide-line/60 overflow-y-auto">
                {panel === "versions" &&
                  (site.versions.length ? (
                    site.versions.map((version) => (
                      <li key={version.id} className="flex items-center gap-2 px-4 py-2.5 text-sm">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">
                            {version.note || "Wersja"}
                            {version.id === site.published_version && <span className="ml-2 text-xs text-accent">opublikowana</span>}
                          </p>
                          <p className="text-xs text-muted">
                            {version.id} · {formatDate(version.created_at)} · {version.files} pl.
                          </p>
                        </div>
                        <Button variant="secondary" onClick={() => restore(version.id)} disabled={busy}>
                          Przywróć
                        </Button>
                      </li>
                    ))
                  ) : (
                    <li className="px-4 py-6 text-center text-sm text-muted">Brak zapisanych wersji. Wersja powstaje przy każdej publikacji.</li>
                  ))}
                {panel === "files" &&
                  site.files.map((file) => (
                    <li key={file.path} className="flex items-center gap-2 px-4 py-2 text-sm">
                      <span className="min-w-0 flex-1 truncate font-mono text-xs">{file.path}</span>
                      <span className="text-xs text-muted tabular-nums">{formatSize(file.size)}</span>
                      {textFile(file.path) && (
                        <button type="button" className="icon-btn size-8" onClick={() => showSource(file.path)} aria-label={`Pokaż kod ${file.path}`}>
                          <CodeIcon size={16} />
                        </button>
                      )}
                    </li>
                  ))}
              </ul>
            </aside>
          )}
        </div>
      </div>

      {source && <PodgladKodu path={source.path} content={source.content} onClose={() => setSource(null)} />}
      {oknoPotwierdzenia}
      {oknoPytania}
    </>
  );
}

/** Nakładka z kodem pliku. Własny komponent, bo hak okna modalnego wymaga stałego wywołania. */
function PodgladKodu({ path, content, onClose }: { path: string; content: string; onClose: () => void }) {
  const nakladka = useRef<HTMLDivElement>(null);
  useOknoModalne(nakladka, onClose);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        ref={nakladka}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-label={`Kod pliku ${path}`}
        className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-app shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-line/60 px-4 py-2.5">
          <span className="flex-1 truncate font-mono text-sm">{path}</span>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Zamknij">
            <CloseIcon size={18} />
          </button>
        </div>
        <pre className="min-h-0 flex-1 overflow-auto bg-code p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">{content}</pre>
      </div>
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
