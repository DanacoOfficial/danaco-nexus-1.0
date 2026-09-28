// Adresy i dane strukturalne (schema.org, JSON-LD) wspólne dla stron witryny.
import witryna from "../dane/witryna.json" with { type: "json" };
import { PLANY, WALUTA, cenaOd, miejsca, zaUzytkownika } from "./cennik.js";

export const ADRES = witryna.adres.replace(/\/+$/, "");

/** Pełny adres strony z ścieżki (ścieżka „/” daje adres główny bez ukośnika w środku). */
export const pelny = (sciezka) => (sciezka === "/" ? `${ADRES}/` : `${ADRES}${sciezka}`);

/** Obraz z seo.og_image wpisu: adres https albo ścieżka od „/”. */
export const obrazWpisu = (seo) => (/^(https:\/\/|\/)/.test(seo?.og_image ?? "") ? seo.og_image : undefined);

export const adresObrazu = (obraz) => (obraz.startsWith("http") ? obraz : pelny(obraz));

/** Adres w aplikacji Nexus (logowanie, konto próbne, płatności). */
export const wAplikacji = (klucz) => `${witryna.aplikacja.adres.replace(/\/+$/, "")}${witryna.aplikacja.sciezki[klucz]}`;

/** Nazwa hosta aplikacji do tekstu instrukcji („Otwórz danaco-nexus.pl w Chrome”). */
export const hostAplikacji = () => new URL(witryna.aplikacja.adres).host;

/** Węzeł spółki: ten sam @id co w danych serwisu grupy, więc wyszukiwarka widzi jedną encję. */
export const ORGANIZACJA = witryna.producent.id;
export const MARKA = `${ADRES}/#marka`;

export const organizacja = () => ({
  "@type": "Organization",
  "@id": ORGANIZACJA,
  name: witryna.producent.skrot,
  legalName: witryna.producent.nazwa,
  url: witryna.producent.adres,
  email: witryna.poczta,
  logo: {
    "@type": "ImageObject",
    url: adresObrazu(witryna.producent.logo.adres),
    width: witryna.producent.logo.szerokosc,
    height: witryna.producent.logo.wysokosc,
  },
  brand: { "@type": "Brand", "@id": MARKA, name: witryna.nazwa, url: `${ADRES}/` },
});

export const serwis = () => ({
  "@type": "WebSite",
  "@id": `${ADRES}/#witryna`,
  name: witryna.nazwa,
  url: `${ADRES}/`,
  inLanguage: witryna.jezyk,
  publisher: { "@id": ORGANIZACJA },
});

/** Okruszki: [{ nazwa, sciezka }] od strony głównej. */
export const okruszki = (pozycje) => ({
  "@type": "BreadcrumbList",
  itemListElement: pozycje.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.nazwa, item: pelny(p.sciezka) })),
});

export const pytaniaLd = (pytania) => ({
  "@type": "FAQPage",
  mainEntity: pytania.map((p) => ({ "@type": "Question", name: p.pytanie, acceptedAnswer: { "@type": "Answer", text: p.odpowiedz } })),
});

/** Oferty planów Nexusa jako Offer z ceną miesięczną (Grupa: cena przy minimalnej liczbie osób). */
export const oferty = () =>
  PLANY.map((p) => ({
    "@type": "Offer",
    name: `Plan ${p.nazwa}`,
    price: cenaOd(p),
    priceCurrency: WALUTA,
    url: pelny("/cennik"),
    category: "subscription",
    description: zaUzytkownika(p)
      ? `${p.cena} zł miesięcznie oraz ${p.cenaZaUzytkownika} zł za każdego użytkownika, ${miejsca(p)}`
      : `${p.cena} zł miesięcznie`,
    priceSpecification: {
      "@type": "UnitPriceSpecification",
      price: cenaOd(p),
      priceCurrency: WALUTA,
      referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "MON" },
    },
  }));

export const aplikacjaNexus = (opis) => ({
  "@type": "SoftwareApplication",
  "@id": `${ADRES}/nexus#aplikacja`,
  name: "Danaco Nexus",
  url: pelny("/nexus"),
  description: opis,
  applicationCategory: "LifestyleApplication",
  operatingSystem: "Android, iOS, Windows",
  inLanguage: witryna.jezyk,
  publisher: { "@id": ORGANIZACJA },
  offers: oferty(),
});

/** Artykuł z treści portalu: BlogPosting dla bloga, TechArticle dla dokumentacji, Article dla wiedzy. */
export function artykul(p) {
  const typ = p.rodzaj === "blog" ? "BlogPosting" : p.rodzaj === "dokumentacja" ? "TechArticle" : "Article";
  return {
    "@type": typ,
    headline: p.tytul,
    description: p.seo?.meta_description || p.zajawka,
    url: pelny(p.sciezka),
    mainEntityOfPage: pelny(p.sciezka),
    datePublished: p.opublikowano,
    dateModified: p.zmieniono,
    inLanguage: witryna.jezyk,
    author: p.autor ? { "@type": "Person", name: p.autor } : { "@id": ORGANIZACJA },
    publisher: { "@id": ORGANIZACJA },
    image: adresObrazu(obrazWpisu(p.seo) ?? witryna.obrazOg.adres),
    ...(p.znaczniki.length ? { keywords: p.znaczniki.join(", ") } : {}),
  };
}

/** Graf JSON-LD strony: organizacja i serwis zawsze, do tego elementy strony. */
export const graf = (elementy = []) => ({ "@context": "https://schema.org", "@graph": [organizacja(), serwis(), ...elementy] });
