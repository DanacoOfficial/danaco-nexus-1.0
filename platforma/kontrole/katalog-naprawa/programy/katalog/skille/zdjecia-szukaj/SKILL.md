---
name: zdjecia-szukaj
description: Wyszukiwanie zdjęć stockowych – 25 000 zdjęć Unsplash offline oraz źródła online (Openverse, Pexels, Pixabay) – z filtrem orientacji, szerokości i koloru oraz pobieraniem pliku wraz z licencją. Sięgaj po to polecenie, gdy do strony lub aplikacji trzeba dobrać zdjęcie hero, tło albo ilustrację.
---

# zdjecia-szukaj – zdjęcia stockowe

Karta jednego polecenia. Mapa wszystkich bibliotek zasobów, licencje i przepisy są w skillu `biblioteki-zasobow`.

## 3.3. Zdjęcia – `zdjecia-szukaj`

```bash
zdjecia-szukaj góry jezioro --orientacja pozioma --min-szer 4000 -n 10
zdjecia-szukaj kawa --kolor brown
zdjecia-szukaj "city night" --podglad              # ścieżki lokalnych miniatur do obejrzenia
zdjecia-szukaj biuro zespół --online               # + szukaj-zdjec i pixabay
zdjecia-szukaj --pobierz ZNkvxIPPVeE --szer 1920 -o public/img
zdjecia-szukaj --pobierz ZNkvxIPPVeE --szer 1280 --format avif -o public/img
```

Słowa polskie są tłumaczone (słownik ok. 150 słów: las, góry, biuro, kawa, ludzie, miasto,
zachód, zima, jedzenie…); pozostałe słowa podawaj po angielsku. Domyślnie wszystkie słowa muszą
pasować; gdy trafień jest mniej niż 5, polecenie samo przechodzi na dopasowanie „którekolwiek”.
Miniatury `podglad/*.jpg` obejrzysz narzędziem Read (obraz) albo `--podglad`.
