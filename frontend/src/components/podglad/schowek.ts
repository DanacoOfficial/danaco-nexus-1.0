// Kopiowanie do schowka z zapasem dla przeglądarek bez `navigator.clipboard` (np. bez bezpiecznego połączenia).

export async function kopiujDoSchowka(tekst: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(tekst);
    return true;
  } catch {
    try {
      const pole = document.createElement("textarea");
      pole.value = tekst;
      pole.setAttribute("readonly", "");
      pole.style.position = "fixed";
      pole.style.opacity = "0";
      document.body.appendChild(pole);
      pole.select();
      const udane = document.execCommand("copy");
      pole.remove();
      return udane;
    } catch {
      return false;
    }
  }
}
