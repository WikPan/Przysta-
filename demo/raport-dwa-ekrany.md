# Przystań 0.12.0 · próba przed sesją

## Dwa ekrany

Uruchom Przystan-0.12.0-Dwa-Ekrany.exe raz i wejdź do właściwej kampanii. Wybierz **Drugi ekran** na pasku bocznym. EXE próbuje umieścić nowe okno na innym monitorze. W przeglądarce zezwól na otwieranie okien i przenieś panel tam, gdzie Ci wygodnie.

- **MG** wybiera potwora w kompendium, klika **Rozmieść jednego na mapie** i wskazuje pole. Przy grupie użyj **Rozmieść wielu na mapie**. Można też przeciągnąć potwora bezpośrednio na mapę.
- **Gracz** otwiera księgę i wybiera przygotowane zaklęcie, również spoza szybkich akcji. Cel i potwierdzenie zostają na mapie. Zasady zatwierdzania przez MG nadal obowiązują.
- **Oddziel okno ↗** w karcie lub kompendium przenosi dany widok do osobnego okna. Drugi panel korzysta z miejsca tej samej osoby. Otwieraj go z kampanii, bo biblioteka osobista jest osobnym stołem. Po zamknięciu mapy otwórz panel ponownie z nowej mapy.

## Co sprawdzono lokalnie

| Próba | Wynik |
|---|---|
| Przenośny EXE na profilach testowych | Wybór potwora w dodatkowym oknie uruchomił rozmieszczanie na mapie. Sprawdzono także zamknięcie obu procesów. |
| Chrome, cztery okna | Kliknięcie i symulowane przeciągnięcie dodały po jednym potworze. Fire Bolt otworzył celowanie tylko u gracza. Po zmianie na Haste i akceptacji przez MG ubył jeden slot 3. kręgu. |
| MG i pięciu graczy po dwa połączenia Socket.IO | Serwer widział sześć osób. Po 36 wiadomościach, ruchu i ponownym połączeniu jednego panelu wszystkie połączenia miały zgodny stan czatu i tokenu. |
| Arena z 22 tokenami | Pięciu graczy wykonało cztery serie ruchów równolegle. Wszystkie 12 połączeń odczytało poprawne pozycje i wersje pięciu tokenów po 20 ruchach. |

Wszystkie próby wykonano na jednym komputerze. Klienci Socket.IO nie renderują grafiki. Wyniki nie mierzą płynności na komputerach graczy, rzeczywistych opóźnień LAN/VPN ani stabilności po kilku godzinach gry. Fizyczne rozmieszczenie na dwóch ekranach i przeciąganie między ekranami o różnym skalowaniu wymagają próby.

## Plan na 15–20 minut

1. MG tworzy kopię zapasową i otwiera stół testowy. Wszyscy używają tego samego wydania. Gospodarz pozostawia aplikację uruchomioną.
2. W **Zaproś graczy** dodaj osobne miejsce dla każdej osoby. Wyślij prywatnie właściwy link z adresem LAN lub VPN. Adres localhost lub 127.0.0.1 działa tylko u gospodarza. Przy problemie sprawdź adres, wspólną sieć i zgodę zapory Windows dla aplikacji w tej sieci.
3. Najpierw dołącza jedna osoba przez **Dołącz do stołu**. Przypisz postać, porównaj ruch i czat. Otwórz drugie okno po obu stronach. Sprawdź potwora i czar z księgi.
4. Dołączcie resztę. Licznik ma wskazać 5 lub 6 osób razem z MG. Poza walką przesuńcie jednocześnie własne tokeny. W walce sprawdźcie kolejkę, koncentrację, obszar czaru, widoczność ukrytego przeciwnika i jednokrotne zużycie slotu.
5. Jedna osoba rozłącza się i wraca. Porównajcie PŻ, sloty, turę i pozycje. Na końcu zamknijcie i ponownie otwórzcie stół testowy, żeby sprawdzić zapis. Przy rozbieżności zanotujcie godzinę, gracza i ostatnią akcję. Nie powtarzajcie płatnej akcji przed sprawdzeniem stanu u MG.

## Co zostało

| Obszar | Stan |
|---|---|
| [Przedmioty](kuznia-plan.md) | Według ostatniej ewidencji 98 z 235 grup ma podstawowy wzorzec. Pozostaje 137 grup, w tym 79 częściowych i 58 do weryfikacji lub rozstrzygnięcia przez MG. To liczby grup, warianty mogą się różnić. |
| [Zaklęcia według kręgów](kuznia-brakujace-czary.md) | 123 z 319 pozycji SRD ma wzorzec. Brakuje 196. Dodatkowo dostępne są Hex i Thorn Whip. |
| [Klasy i podklasy](audyt-multiklas.md) | Wszystkie 12 klas i 40 podklas PHB 2014 są w katalogu, a także Genie i Echo Knight. Macierz obejmuje 840 profili rozwoju i 786 par podklas różnych klas w obu kolejnościach. |

Obecność wpisu nie gwarantuje pełnego rozliczenia zasad. Przed sesją warto przejść po jednej turze każdą z faktycznie wybranych postaci. Szczególnej uwagi wymagają decyzje fabularne przy iluzjach, nietypowe reakcje, ręczne zmiany PŻ i przenoszenie efektów między celami. Starsze raporty opisują stan z chwili audytu. Nie wykonano pełnej walki dla każdej konfiguracji.
