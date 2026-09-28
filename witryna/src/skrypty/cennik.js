// Kalkulator planu z opłatą za użytkownika (Grupa): kwota = opłata za plan + stawka × liczba osób.
// Wartości przychodzą w atrybutach data-* z src/dane/cennik.json; bez skryptu kalkulator jest ukryty,
// a karta planu i tak podaje obie stawki.
const TWARDA_SPACJA = " ";
const liczba = (n) => (n < 1000 ? String(n) : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, TWARDA_SPACJA));

document.querySelectorAll("[data-kalkulator]").forEach((kalkulator) => {
  const cena = Number(kalkulator.dataset.cena);
  const zaOsobe = Number(kalkulator.dataset.zaOsobe);
  const min = Number(kalkulator.dataset.min);
  const max = Number(kalkulator.dataset.max);
  const pole = kalkulator.querySelector("input");
  const wynik = kalkulator.querySelector("[data-wynik]");
  const minus = kalkulator.querySelector("[data-minus]");
  const plus = kalkulator.querySelector("[data-plus]");

  const ustaw = (wartosc) => {
    const n = Math.min(max, Math.max(min, Math.round(Number(wartosc) || min)));
    pole.value = String(n);
    wynik.textContent = `${liczba(cena + zaOsobe * n)}${TWARDA_SPACJA}zł`;
    minus.disabled = n <= min;
    plus.disabled = n >= max;
  };
  minus.addEventListener("click", () => ustaw(Number(pole.value) - 1));
  plus.addEventListener("click", () => ustaw(Number(pole.value) + 1));
  pole.addEventListener("change", () => ustaw(pole.value));
  kalkulator.hidden = false;
  ustaw(pole.value);
});
