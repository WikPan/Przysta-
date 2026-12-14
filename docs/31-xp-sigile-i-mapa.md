# Wersja 0.11 — XP, biblioteka i narzędzia mapy

## Interfejs i własna ikonografia

Każdy kanoniczny identyfikator zaklęcia ma stabilny, osobny sigil SVG: semantyczny motyw oraz unikatowy wzór obwodu. Kolory rozróżniają szkoły i obrażenia. Wspólna ikonografia działa w spellbooku, szybkich akcjach, kompendium i wyborach kreatora. Kopia tego samego czaru zachowuje ikonę oryginału. Nowe własne zaklęcia dostają sigil z identyfikatora. Ikony są autorskimi wektorami Przystani; nie zawierają grafik z Baldur’s Gate ani zewnętrznych zestawów ikon przedmiotów. Animacja hover respektuje preferencję ograniczenia ruchu.

## Biblioteka przedmiotów

- 20 dedykowanych szablonów magicznych: dotychczasowe różdżki, Ring of Spell Storing i przedmioty ochronne, Wand of Magic Missiles, trzy magiczne tarcze i dziesięć typów Ring of Resistance.
- Broń oraz pancerze bazowe mają warianty +1/+2/+3. Ceny magicznych wersji ustala DM. Bonus broni dotyczy tylko jej własnego ataku i obrażeń; magiczny pancerz zmienia własną bazę KP, a tarcza daje łącznie 2 + wzmocnienie.
- Obecne ograniczenia biegłości, liczby rąk i specjalnych właściwości wymagają dalszej obsługi / uzgodnienia z DM-em. Nie jest to import wszystkich magicznych przedmiotów z książek.

## XP

Ustawienia stołu → Wygląd i zasady → DM: tryb kamieni milowych lub XP. Zmiana na XP wyrównuje zbyt niski zapis do progu obecnego poziomu. DM może przyznać pulę wybranym bohaterom, podzielić ją po równo lub nadać całą kwotę każdemu. Dzielenie zaokrągla do pełnych punktów w kierunku zera; reszta pozostaje nieprzyznana i jest widoczna w dzienniku. Ujemna pula koryguje XP, wymaga powodu i nie może obniżyć sumy poniżej zera.

Gracz nie może zmieniać XP przez zwykły zapis karty. XP zapisuje się i synchronizuje z pozostałymi danymi postaci. Próg daje dostęp do kreatora awansu, nie wybiera automatycznie klasy, HP ani cech. XP nagradza DM; program nie nalicza automatycznie nagród za zabite jednostki.

## Mapa

- DM: Mapa i siatka → kalibracja. Dwa kliknięcia znanego odcinka i jego długość w stopach wyznaczają rozmiar kratki (5 stóp), pierwszy punkt ustawia przesunięcie nakładki. Podgląd nie zmienia sesji do kliknięcia „Zapisz siatkę”. Miniatura ma dokładność ograniczoną pikselami myszy; wartości można skorygować liczbowo. Kratka nadal mieści się w zakresie 24–200 px. Obraz nie jest resamplowany.
- Gracze i DM: miarka odcinka, koło/cylinder (promień) oraz kwadrat/sześcian (bok) o zadanej wielkości. Szablony są lokalnym podglądem 2D; nie zużywają zasobów, nie nakładają efektów i nie modelują wysokości.
- Opcjonalne flankowanie było już obecne. Ustawienie kampanii jest domyślnie wyłączone. Silnik sprawdza przeciwległe strony, sąsiedztwo i zdolność sojusznika do działania; dystansowe ataki nie otrzymują tego advantage. Sneak Attack ma osobną kwalifikację.

## Dodatkowe automatyzacje

Tiny Hut: podgląd półkuli wokół rzucającego o promieniu 10 stóp, nieruchomy obrys po rzuceniu, czas 8 godzin. Znika przy upływie czasu lub opuszczeniu obszaru przez rzucającego. Dostępny poza walką (1 minuta, jako rytuał +10 minut). Blokowanie wejścia, pocisków, zaklęć i wyjątki osób / przedmiotów nadal rozstrzyga DM.

Magic Missile: 3 pociski +1 za wyższy krąg, wybór rozdziału na cele, wspólny rzut 1d4+1 dla pocisków rzucenia, automatyczne trafienie bez KP i save. Shield blokuje pociski; jest dostępny jako reakcja. Wand of Magic Missiles zużywa ładunki, nie sloty użytkownika. Regeneracja i ryzyko zniszczenia korzystają ze wspólnego silnika przedmiotów.

Źródła: [progi poziomów 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/step-by-step-characters), [SRD / przedmioty 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/magic-items), [Tiny Hut 2014](https://www.dndbeyond.com/spells/2280-tiny-hut). Pełne przypisanie źródeł SRD zawiera public/credits.html.

## Weryfikacja

- 347 testów jednostkowych/integracyjnych: każdy zaliczony. Test 50 szybkich ruchów wymagał osobnego powtórzenia po pojedynczym niepowodzeniu w obciążonym pełnym przebiegu.
- 6 scenariuszy przeglądarkowych: XP, kalibracja i Tiny Hut; ekwipunek i metamagia; przedmioty magiczne; kreator i offline; Wild Shape i reconnect; atak okazyjny i ruch.
- 3 testy desktopowe oraz dodatkowy start spakowanego EXE: zaliczone.
- TypeScript, build aplikacji i pracowni offline: zaliczone.
- Wersja przenośna: zaliczone dwa równoczesne uruchomienia, niezależne katalogi programu, działające kompendium po zamknięciu drugiej instancji i poprawne zakończenie launcherów.
