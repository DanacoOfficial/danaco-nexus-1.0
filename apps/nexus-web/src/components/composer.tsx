// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/components/composer.tsx
// Responsibility:   Implements composer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Pole wiadomości: tekst, załączniki (przycisk, przeciąganie, wklejanie), wysyłanie i zatrzymywanie.

import { useEffect, useId, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { ApiError, uploadFile, type FileInfo } from "../api";
import { komunikatDlaKlienta } from "../errors";
import { cloudApi } from "../modules/cloud/api";
import { preferencje } from "../preferences";
import { formatSize } from "../run-state";
import { FolderIcon } from "../ui/icons";
import { CloseIcon, FileIcon, MicIcon, PaperclipIcon, SendIcon, StopIcon, WaveIcon } from "./icons";
import { idPozycji, MenuPolecen } from "./menu-commands";
import { pasujace, wczytajPolecenia, wpisywanePolecenie, type ListaPolecen, type Polecenie } from "./commands";
import { WyborPlikow } from "./selection-files";
import { kluczWersji, przejmijWersje, zapamietajWersje, zapomnijWersje } from "./versions-work";
import { dyktowanieDostepne, useDyktowanie } from "../voice/use-dictation";

export const ACCEPTED_FILES =
  ".pdf,.doc,.docx,.odt,.rtf,.xls,.xlsx,.ods,.csv,.ppt,.pptx,.odp,.txt,.md,.html,.jpg,.jpeg,.png,.heic,.tif,.tiff,.bmp,.webp,.gif,.svg,.zip,.mp4,.mov,.mkv,.webm,.mp3,.wav,.m4a,.ogg,.flac";

interface Attachment {
  key: string;
  /** Nazwa i rozmiar do pokazania; plik z Plików nie ma lokalnego `File`. */
  name: string;
  size: number;
  file?: File;
  progress: number;
  status: "uploading" | "done" | "error";
  info?: FileInfo;
  error?: string;
  abort?: () => void;
}

interface Props {
  conversationId: string | null;
  /** Numer panelu: odróżnia wersje robocze dwóch nowych rozmów obok siebie. */
  panel?: number;
  running: boolean;
  onSend: (text: string, files: FileInfo[]) => Promise<boolean>;
  onStop: () => void;
  droppedFiles: File[];
  onDroppedConsumed: () => void;
  /** Pliki z Plików (upuszczone albo wysłane do rozmowy) – dołączane przez identyfikator. */
  droppedExisting?: FileInfo[];
  onDroppedExistingConsumed?: () => void;
  /** Ścieżki upuszczone z Chmury – importowane jako pliki konta i dołączane jako karty (bez wysyłania). */
  droppedCloud?: string[];
  onDroppedCloudConsumed?: () => void;
  prefill: string;
  onPrefillConsumed: () => void;
  onVoice?: () => void;
}

let counter = 0;

export function Composer(props: Props) {
  const {
    conversationId,
    panel = 0,
    running,
    onSend,
    onStop,
    droppedFiles,
    onDroppedConsumed,
    droppedExisting,
    onDroppedExistingConsumed,
    droppedCloud,
    onDroppedCloudConsumed,
    prefill,
    onPrefillConsumed,
    onVoice,
  } = props;
  const [text, setText] = useState("");
  // Wersja robocza wraca do pola po zamianie paneli, powrocie do rozmowy albo ponownym otwarciu panelu.
  // Odczyt jest w efekcie, nie w stanie początkowym: przejęcie usuwa wpis, a efekty i inicjalizatory
  // w trybie rygorystycznym wykonują się podwójnie.
  const klucz = kluczWersji(conversationId, panel);
  const tekstRef = useRef(text);
  tekstRef.current = text;
  const kluczRef = useRef(klucz);
  const wysyla = useRef(false);
  // Dyktowanie dopisuje rozpoznaną wypowiedź do tego, co już jest w polu — tekst
  // zostaje do poprawienia przed wysłaniem, w odróżnieniu od rozmowy głosowej.
  const dyktowanie = useDyktowanie((rozpoznane) =>
    setText((biezacy) => (biezacy.trim() ? `${biezacy.trimEnd()} ${rozpoznane}` : rozpoznane)),
  );
  useEffect(() => {
    const zapamietane = przejmijWersje(kluczRef.current);
    if (zapamietane && !tekstRef.current) setText(zapamietane);
    return () => zapamietajWersje(kluczRef.current, tekstRef.current);
  }, []);
  useEffect(() => {
    const poprzedni = kluczRef.current;
    if (poprzedni === klucz) return;
    kluczRef.current = klucz;
    // Rozmowa powstała z wysyłanej właśnie wiadomości: tekst zostaje w polu (a po wysłaniu i tak znika).
    if (wysyla.current) return;
    zapamietajWersje(poprzedni, tekstRef.current);
    setText(przejmijWersje(klucz));
  }, [klucz]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [sending, setSending] = useState(false);
  const [wybor, setWybor] = useState(false);
  const [komunikat, setKomunikat] = useState("");
  const textarea = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  // Menu poleceń „/”: lista z serwera (te same polecenia, które serwer przepuszcza do agenta).
  const idMenu = useId();
  const [polecenia, setPolecenia] = useState<ListaPolecen | null>(null);
  const [aktywne, setAktywne] = useState(0);
  const [menuZamkniete, setMenuZamkniete] = useState(false);
  const fragment = wpisywanePolecenie(text);
  useEffect(() => {
    if (fragment === null || polecenia) return;
    wczytajPolecenia()
      .then(setPolecenia)
      .catch(() => undefined);
  }, [fragment === null, polecenia]);
  useEffect(() => {
    setAktywne(0);
    if (fragment === null) setMenuZamkniete(false);
  }, [fragment]);
  const pozycjeMenu = polecenia && fragment !== null && !menuZamkniete ? pasujace(polecenia.polecenia, fragment) : [];
  const menuOtwarte = pozycjeMenu.length > 0;
  const wybierzPolecenie = (polecenie: Polecenie) => {
    setText(`/${polecenie.nazwa} `);
    setMenuZamkniete(true);
    textarea.current?.focus();
  };

  const addFiles = (files: File[]) => {
    for (const file of files) {
      const key = `a${++counter}`;
      const upload = uploadFile(file, conversationId, (progress) =>
        setAttachments((items) => items.map((item) => (item.key === key ? { ...item, progress } : item))),
      );
      setAttachments((items) => [...items, { key, name: file.name, size: file.size, file, progress: 0, status: "uploading", abort: upload.abort }]);
      upload.promise
        .then((info) =>
          setAttachments((items) =>
            items.map((item) => (item.key === key ? { ...item, status: "done", info, progress: 1 } : item)),
          ),
        )
        .catch((error: Error) =>
          setAttachments((items) =>
            items.map((item) => (item.key === key ? { ...item, status: "error", error: error.message } : item)),
          ),
        );
    }
  };

  // Plik z Plików trafia do wiadomości przez identyfikator – bez ponownego wgrania.
  const addExisting = (files: FileInfo[]) => {
    setAttachments((items) => {
      const znane = new Set(items.map((item) => item.info?.id));
      const nowe = files
        .filter((info) => !znane.has(info.id))
        .map((info): Attachment => ({ key: `a${++counter}`, name: info.name, size: info.size, progress: 1, status: "done", info }));
      return [...items, ...nowe];
    });
  };

  // Pliki z Chmury: każdy import osobno, więc folder (serwer odpowiada 400) nie blokuje reszty.
  // Bez rozmowy (nowa rozmowa) serwer jej nie zakłada – pierwsza wiadomość przypina pliki.
  const dodajZChmury = async (sciezki: string[]) => {
    setKomunikat("");
    let foldery = 0;
    let dodane = 0;
    const bledy: string[] = [];
    for (const sciezka of sciezki) {
      const key = `a${++counter}`;
      const nazwa = sciezka.split("/").filter(Boolean).pop() ?? sciezka;
      setAttachments((items) => [...items, { key, name: nazwa, size: 0, progress: 0, status: "uploading" }]);
      try {
        const wynik = await cloudApi.importujPliki([sciezka], conversationId);
        const info = wynik.files[0];
        setAttachments((items) => items.map((item) => (item.key === key ? { ...item, name: info.name, size: info.size, status: "done", info, progress: 1 } : item)));
        dodane += 1;
      } catch (blad) {
        setAttachments((items) => items.filter((item) => item.key !== key));
        if (blad instanceof ApiError && blad.status === 400 && /folder/i.test(blad.message)) foldery += 1;
        else bledy.push(komunikatDlaKlienta(blad));
      }
    }
    if (bledy.length) setKomunikat(bledy[0]);
    else if (foldery && !dodane) setKomunikat("Folderów nie da się dołączyć – przeciągnij pliki.");
    else if (foldery) setKomunikat("Foldery pominięto – dołączono tylko pliki.");
  };

  useEffect(() => {
    if (droppedCloud?.length) {
      void dodajZChmury(droppedCloud);
      onDroppedCloudConsumed?.();
      textarea.current?.focus();
    }
  }, [droppedCloud]);

  useEffect(() => {
    if (droppedFiles.length) {
      addFiles(droppedFiles);
      onDroppedConsumed();
    }
  }, [droppedFiles]);

  useEffect(() => {
    if (droppedExisting?.length) {
      addExisting(droppedExisting);
      onDroppedExistingConsumed?.();
      textarea.current?.focus();
    }
  }, [droppedExisting]);

  useEffect(() => {
    if (prefill) {
      setText(prefill);
      onPrefillConsumed();
      textarea.current?.focus();
    }
  }, [prefill]);

  const resize = () => {
    const element = textarea.current;
    if (!element) return;
    element.style.height = "auto";
    if (element.value) element.style.height = `${Math.min(element.scrollHeight, 260)}px`;
  };

  useEffect(resize, [text]);

  // Szerokość pola zmienia się z układem (obrót telefonu, panel boczny) – wysokość liczona na nowo.
  useEffect(() => {
    const element = textarea.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    let width = element.clientWidth;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth !== width) {
        width = element.clientWidth;
        resize();
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const uploading = attachments.some((item) => item.status === "uploading");
  const ready = attachments.filter((item) => item.status === "done" && item.info);
  // W trakcie pracy agenta wiadomość też wychodzi: staje się dopiskiem, który agent dostaje
  // po bieżącym kroku (``nexus.dopiski`` na serwerze). Wcześniej jedyną drogą było „Zatrzymaj”.
  const canSend = !sending && !uploading && (text.trim().length > 0 || ready.length > 0);

  const submit = async () => {
    if (!canSend) return;
    setSending(true);
    wysyla.current = true;
    const ok = await onSend(text.trim(), ready.map((item) => item.info as FileInfo));
    wysyla.current = false;
    setSending(false);
    if (ok) {
      setText("");
      setAttachments([]);
      zapomnijWersje(kluczRef.current);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (menuOtwarte) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const krok = event.key === "ArrowDown" ? 1 : -1;
        setAktywne((biezace) => (biezace + krok + pozycjeMenu.length) % pozycjeMenu.length);
        return;
      }
      if ((event.key === "Enter" && !event.nativeEvent.isComposing) || event.key === "Tab") {
        event.preventDefault();
        wybierzPolecenie(pozycjeMenu[Math.min(aktywne, pozycjeMenu.length - 1)]);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuZamkniete(true);
        return;
      }
    }
    // Na telefonie Enter dodaje nową linię; wysyła przycisk.
    if (event.key !== "Enter" || event.nativeEvent.isComposing || window.innerWidth <= 700) return;
    // Ustawienie konta („Ustawienia → Praca”): Enter albo Ctrl/⌘ + Enter. Kto pisze
    // wiadomości wielolinijkowe, nie chce ich wysyłać połową z nich.
    const ctrlem = preferencje().wysylka === "ctrl-enter";
    const wyslij = ctrlem ? event.ctrlKey || event.metaKey : !event.shiftKey;
    if (!wyslij) return;
    event.preventDefault();
    void submit();
  };

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(event.clipboardData.files);
    if (files.length) {
      event.preventDefault();
      addFiles(files);
    }
  };

  const remove = (item: Attachment) => {
    item.abort?.();
    setAttachments((items) => items.filter((entry) => entry.key !== item.key));
  };

  return (
    <div className="relative rounded-2xl border border-line bg-raised shadow-sm transition-colors focus-within:border-line-strong dark:shadow-black/20">
      {menuOtwarte && polecenia && (
        <MenuPolecen
          id={idMenu}
          lista={polecenia}
          pozycje={pozycjeMenu}
          aktywna={Math.min(aktywne, pozycjeMenu.length - 1)}
          onWybierz={wybierzPolecenie}
          onNajedz={setAktywne}
        />
      )}
      {dyktowanie.blad && (
        <button
          type="button"
          role="alert"
          onClick={dyktowanie.wyczyscBlad}
          className="w-full rounded-t-2xl bg-danger-soft px-4 py-2 text-left text-sm text-danger"
        >
          {dyktowanie.blad}
        </button>
      )}
      {komunikat && (
        <button
          type="button"
          role="alert"
          onClick={() => setKomunikat("")}
          className="w-full rounded-t-2xl bg-danger-soft px-4 py-2 text-left text-sm text-danger"
        >
          {komunikat}
        </button>
      )}
      {dyktowanie.stan === "nagrywanie" && (
        <p className="px-4 pt-2 text-sm text-muted" role="status" aria-live="polite">
          Słucham – mów, a potem naciśnij mikrofon jeszcze raz.
        </p>
      )}
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 px-3 pt-3">
          {attachments.map((item) => (
            <div
              key={item.key}
              title={item.error ?? item.name}
              className={`relative flex max-w-[240px] items-center gap-2 overflow-hidden rounded-xl border py-1.5 pr-1 pl-2.5 text-sm ${
                item.status === "error" ? "border-danger/50 bg-danger-soft text-danger" : "border-line bg-app"
              }`}
            >
              <FileIcon size={16} className="shrink-0 text-muted" />
              <span className="min-w-0 truncate">{item.name}</span>
              <span className="shrink-0 text-xs text-muted">
                {item.status === "uploading"
                  ? `${Math.round(item.progress * 100)}%`
                  : item.status === "error"
                    ? "błąd"
                    : item.size > 0
                      ? formatSize(item.size)
                      : "z Plików"}
              </span>
              <button type="button" className="icon-btn size-6" onClick={() => remove(item)} aria-label="Usuń załącznik">
                <CloseIcon size={14} />
              </button>
              {item.status === "uploading" && (
                <span
                  className="absolute bottom-0 left-0 h-0.5 bg-accent-fill transition-[width]"
                  style={{ width: `${item.progress * 100}%` }}
                />
              )}
            </div>
          ))}
        </div>
      )}
      <div className="flex items-end gap-1.5 p-2">
        <button
          type="button"
          className="icon-btn size-10 rounded-full"
          onClick={() => picker.current?.click()}
          aria-label="Dodaj pliki"
          title="Dodaj pliki"
        >
          <PaperclipIcon />
        </button>
        <button
          type="button"
          className="icon-btn size-10 rounded-full"
          onClick={() => setWybor(true)}
          aria-label="Dodaj z Plików"
          title="Dodaj z Plików"
        >
          <FolderIcon size={20} />
        </button>
        <input
          ref={picker}
          type="file"
          multiple
          hidden
          aria-label="Wybierz pliki do wysłania"
          accept={ACCEPTED_FILES}
          onChange={(event) => {
            addFiles(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
        <textarea
          ref={textarea}
          rows={1}
          value={text}
          aria-label="Wiadomość do Nexusa"
          aria-autocomplete="list"
          aria-controls={menuOtwarte ? idMenu : undefined}
          aria-activedescendant={menuOtwarte ? idPozycji(idMenu, Math.min(aktywne, pozycjeMenu.length - 1)) : undefined}
          placeholder={running ? "Dopisz do Nexusa – przeczyta po bieżącym kroku…" : "Napisz do Nexusa…"}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          className="max-h-[260px] min-h-10 flex-1 resize-none bg-transparent px-1 py-2 leading-6 text-fg outline-none placeholder:truncate placeholder:text-muted"
        />
        {dyktowanieDostepne() && (
          <button
            type="button"
            className={`icon-btn size-10 rounded-full ${
              dyktowanie.stan === "nagrywanie" ? "glow-ai bg-danger-soft text-danger" : ""
            }`}
            onClick={dyktowanie.przelacz}
            disabled={dyktowanie.stan === "rozpoznawanie"}
            aria-label={dyktowanie.stan === "nagrywanie" ? "Zakończ dyktowanie" : "Dyktuj wiadomość"}
            title={dyktowanie.stan === "nagrywanie" ? "Zakończ dyktowanie" : "Dyktuj wiadomość"}
          >
            {dyktowanie.stan === "rozpoznawanie" ? <span className="spinner" /> : <MicIcon />}
          </button>
        )}
        {onVoice && (
          <button
            type="button"
            className="icon-btn size-10 rounded-full"
            onClick={onVoice}
            aria-label="Rozmowa głosowa"
            title="Rozmowa głosowa"
          >
            <WaveIcon />
          </button>
        )}
        {running && (
          <button
            type="button"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-fg text-app transition-opacity hover:opacity-85"
            onClick={onStop}
            aria-label="Zatrzymaj"
            title="Zatrzymaj pracę"
          >
            <StopIcon size={16} />
          </button>
        )}
        {(!running || canSend) && (
          <button
            type="button"
            // Aurora na przycisku wysyłki oznacza „gotowe do wysłania” (DESIGN_SYSTEM, sekcja „Aurora i delikatny neon”).
            className={`grid size-10 shrink-0 place-items-center rounded-full transition-all ${
              canSend ? "aurora-tlo glow-ai text-white hover:brightness-110" : "bg-line-strong text-muted"
            }`}
            disabled={!canSend}
            onClick={() => void submit()}
            aria-label={running ? "Dopisz" : "Wyślij"}
            title={running ? "Dopisz – Nexus przeczyta po bieżącym kroku" : undefined}
          >
            {sending ? <span className="spinner" /> : <SendIcon size={18} />}
          </button>
        )}
      </div>
      {wybor && (
        <WyborPlikow
          wykluczone={attachments.flatMap((item) => (item.info ? [item.info.id] : []))}
          onClose={() => setWybor(false)}
          onChoose={addExisting}
        />
      )}
    </div>
  );
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
