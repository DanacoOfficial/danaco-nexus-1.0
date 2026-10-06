(() => {
  const menu = document.querySelector("[data-menu]");
  const nawigacja = document.getElementById("nawigacja");
  const ustawMenu = (otwarte) => {
    menu.setAttribute("aria-expanded", String(otwarte));
    nawigacja.classList.toggle("otwarta", otwarte);
  };
  menu.addEventListener("click", () => ustawMenu(menu.getAttribute("aria-expanded") !== "true"));
  nawigacja.addEventListener("click", (e) => { if (e.target.closest("a")) ustawMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nawigacja.classList.contains("otwarta")) { ustawMenu(false); menu.focus(); }
  });

  const okno = document.getElementById("logowanie");
  document.querySelectorAll("[data-otworz-logowanie]").forEach((el) => el.addEventListener("click", (e) => {
    e.preventDefault();
    ustawMenu(false);
    if (!okno.open) okno.showModal();
    okno.querySelector("input").focus();
  }));
  okno.querySelectorAll("[data-zamknij]").forEach((el) => el.addEventListener("click", () => okno.close()));
  okno.addEventListener("click", (e) => { if (e.target === okno) okno.close(); });

  document.querySelectorAll("[data-pokaz]").forEach((przycisk) => przycisk.addEventListener("click", () => {
    const pole = document.getElementById(przycisk.getAttribute("aria-controls"));
    const widoczne = pole.type === "text";
    pole.type = widoczne ? "password" : "text";
    przycisk.setAttribute("aria-pressed", String(!widoczne));
    przycisk.textContent = widoczne ? "Pokaż" : "Ukryj";
  }));

  const KOMUNIKATY = {
    email: { valueMissing: "Wpisz adres e-mail.", typeMismatch: "Ten adres e-mail ma błędny format, na przykład brakuje znaku @." },
    haslo: { valueMissing: "Wpisz hasło.", tooShort: "Hasło musi mieć co najmniej 12 znaków." },
    zgoda: { valueMissing: "Bez akceptacji regulaminu nie założysz konta." },
  };
  const komunikat = (pole) => {
    const zestaw = KOMUNIKATY[pole.name] || {};
    const klucz = Object.keys(zestaw).find((nazwa) => pole.validity[nazwa]);
    return klucz ? zestaw[klucz] : "";
  };

  document.querySelectorAll("[data-formularz]").forEach((formularz) => {
    const status = formularz.querySelector("[data-status]");
    const pola = [...formularz.querySelectorAll("input")];
    const sprawdz = (pole) => {
      const opisy = pole.getAttribute("aria-describedby").split(" ");
      const miejsceBledu = document.getElementById(opisy[opisy.length - 1]);
      const tekst = komunikat(pole);
      miejsceBledu.textContent = tekst;
      pole.setAttribute("aria-invalid", tekst ? "true" : "false");
      return !tekst;
    };
    pola.forEach((pole) => {
      pole.addEventListener("blur", () => { if (pole.value || pole.type === "checkbox") sprawdz(pole); });
      pole.addEventListener("input", () => { if (pole.getAttribute("aria-invalid") === "true") sprawdz(pole); });
    });
    formularz.addEventListener("submit", (e) => {
      e.preventDefault();
      status.textContent = "";
      const bledne = pola.filter((pole) => !sprawdz(pole));
      if (bledne.length) { bledne[0].focus(); return; }
      status.textContent = formularz.dataset.komunikat;
    });
  });
})();
