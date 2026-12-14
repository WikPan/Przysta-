# Uruchamianie prototypu

## Co jest w wersji 0.2

Przystań to robocza nazwa aplikacji. Pierwszy prototyp zawiera wspólną mapę w PixiJS, tokeny, własną kamerę każdego uczestnika, siatkę, prostą miarkę, zaproszenia oraz zapis stanu gospodarza. Dodatkowo ma publiczny czat i rzuty k20 w trzech trybach.

W zestawie startowym są dwie przypisane postacie graczy oraz dwa tokeny przeciwników. Prowadzący może przesuwać wszystkie tokeny i ukrywać je przed graczami. Zaproszenie gracza daje kontrolę nad jego postaciami. W kartach można tworzyć nowe postacie z odpowiadającymi im tokenami; DM wybiera właściciela spośród istniejących uczestników. Limit prototypu wynosi 50 kart.

Karty zawierają rzuty z bonusami, ekwipunek, spellbook i szybkie akcje. Szczegóły w [instrukcji kart](15-karta-i-szybkie-akcje.md). Rzut k20 z dolnego panelu pozostaje zwykłą kością bez bonusów. Trafienia, cele i zastosowanie obrażeń rozstrzyga na tym etapie DM.

## Uruchomienie w Windows

1. Otworzyć plik [Uruchom.cmd](../Uruchom.cmd) w katalogu projektu.
2. Przy pierwszym uruchomieniu skrypt pobiera zależności i buduje klienta, jeśli plików jeszcze nie ma.
3. Pozostawić okno gospodarza otwarte i wejść na [lokalny stół](http://localhost:3210).
4. Na komputerze gospodarza otwarcie adresu localhost przydziela dostęp DM-a. Gracze korzystają ze swoich zaproszeń.
5. Aby zakończyć sesję, nacisnąć Ctrl+C w oknie gospodarza.

Aktualne środowisko ma Node.js 22.20.0. Projekt wymaga co najmniej Node.js 22.12. Dokładne wersje zależności zapisuje package-lock.json. Zastosowanie systemowych certyfikatów Windows w skrypcie pozwala korzystać z zaufanego magazynu certyfikatów bez wyłączania weryfikacji TLS.

## Uruchomienie z terminala

W katalogu projektu wykonać:

```powershell
$env:NODE_USE_SYSTEM_CA = '1'
npm ci --cache .npm-cache
npm run build
npm start
```

Do pracy nad kodem można użyć npm run dev. Interfejs deweloperski działa wtedy pod adresem http://localhost:5173, a serwer sesji pod portem 3210. Dołączający uczestnicy powinni korzystać z jednego wspólnie wybranego adresu interfejsu.

Po zmianach w kodzie klienta wykonać ponownie npm run build przed zwykłym npm start. Skrypt Uruchom.cmd buduje brakujący klient, ale nie porównuje czasu modyfikacji wszystkich plików źródłowych.

## Dołączenie drugiego komputera

1. Na komputerze gospodarza kliknąć Zaproś graczy.
2. W polu adresu wybrać właściwy adres LAN gospodarza. Przy kilku kartach sieciowych na liście mogą pojawić się też VPN i interfejsy wirtualne.
3. Skopiować zaproszenie Liry albo Borina i przekazać je odpowiedniej osobie.
4. Gracz otwiera link w przeglądarce na swoim komputerze.
5. Sprawdzić ruch postaci oraz wiadomość na czacie w obu kierunkach.

Adres localhost odnosi się zawsze do urządzenia, na którym otwarto przeglądarkę. W linku dla drugiego komputera potrzebny jest adres gospodarza w odpowiedniej sieci. Zaproszenie zawiera dane dostępowe do konkretnej postaci.

Gospodarz nasłuchuje domyślnie na porcie TCP 3210 i interfejsach sieciowych. Konfiguracja zapory Windows oraz połączenia VPN pozostaje zależna od komputerów grupy. Jeżeli drugi komputer nie może wejść na stronę, sprawdzić wspólną sieć, poprawność adresu, izolację sieci gościnnej oraz regułę dla aplikacji lub konkretnego portu. Prototyp samodzielnie nie zmienia zapory ani ustawień routera.

## Sterowanie mapą

- Przeciąganie własnego tokena zmienia jego pozycję dla uczestników.
- Przeciąganie tła przesuwa wyłącznie własną kamerę.
- Spacja z przeciąganiem lub środkowy przycisk myszy również przesuwają kamerę.
- Kółko myszy przybliża widok wokół kursora.
- Pasek pod mapą zawiera wybieranie, miarkę, widoczność siatki, zoom i dopasowanie mapy do okna.
- Kliknięcie jednostki na liście wybiera ją i centruje widok.
- Escape anuluje przeciąganie lub bieżący pomiar.

Miarka liczy odległość w linii prostej przy skali 5 stóp na kratkę. Nie jest jeszcze licznikiem ruchu w walce ani algorytmem trudnego terenu.

## Własna mapa

DM otwiera Mapa i siatka z bocznego paska. Importer przyjmuje PNG do 8 MB, od 256 do 8192 pikseli na bok i do 32 megapikseli. Po imporcie można zmienić rozmiar kratki i przesunięcie początku siatki.

Pozycje są dopasowywane do nowej siatki. Zmiana nakładki siatki przyciskiem pod mapą dotyczy tylko własnego widoku. Zaimportowany obraz jest zapisywany u gospodarza i nie jest przesyłany ponownie przy każdym ruchu tokena.

## Zapis i ponowne połączenie

Trwały stan znajduje się w katalogu data. Plik campaign.json zawiera pozycje, ustawienia sceny, przypisania, karty, zasoby i historię czatu; poprzednia wersja jest zachowywana jako campaign.json.bak. Obrazy znajdują się w data/maps. Starszy zapis wersji 1 jest aktualizowany przy uruchomieniu z zachowaniem sceny i zaproszeń oraz dodaniem przykładowych kart do istniejących postaci Lira i Borin.

Podglądy przeciągania są tymczasowe. Zapis następuje przy zatwierdzaniu ruchu. Rozłączenie przed zatwierdzeniem przywraca poprzednią pozycję. Powrót do sesji pobiera aktualny stan, a stare żądania nie są bezwarunkowo odtwarzane.

Cały katalog data należy kopiować razem przy przenoszeniu kampanii. Najprościej wykonać kopię po zatrzymaniu gospodarza. Plik zawiera również zaproszenia; nie jest publicznym eksportem biblioteki.

Uszkodzony plik zapisu zatrzymuje uruchomienie z komunikatem zamiast zastępować kampanię pustym stanem. Oryginalny plik pozostaje do sprawdzenia.

## Sprawdzanie działania

- npm run build sprawdza typy TypeScript i buduje klienta.
- npm test uruchamia testy logiki i rzeczywistych lokalnych połączeń Socket.IO.
- npm run test:e2e uruchamia testy interfejsu w zainstalowanym Chrome, na oddzielnym porcie i oddzielnych zapisach testowych.

Testy przeglądarkowe używają dwóch niezależnych kontekstów użytkownika. Próba na dwóch fizycznych komputerach i przez VPN jest osobnym etapem odbioru. Wyniki aktualnej weryfikacji i zakres pozostałych prób należy aktualizować w [planie prototypu](03-prototyp-dwa-komputery.md).
