# Tryb walki

Implementacja z 26 listopada 2026 rozszerza prototyp o zsynchronizowaną walkę. Gospodarz zachowuje jej stan na dysku, a DM potwierdza zastosowanie skutków. Karty i rzuty poza walką pozostają dostępne.

Aktualizacja interfejsu i mechaniki: [kompaktowy stół i rozszerzona karta](17-kompaktowy-stol-i-karta.md). Gracz ma teraz osobny pasek kolejności tur. Obszar podąża za kursorem, prawy przycisk potwierdza, a trwałe obszary bez koncentracji również pozostają na mapie. Rozstrzygnięcie rozróżnia atak przeciw KP, save przeciw DC i pulę HP Sleep.

## Uruchomienie i tury

1. DM klika Rozpocznij walkę nad mapą i zaznacza uczestników.
2. Gospodarz rzuca inicjatywę i ustala kolejność. Remisy zachowują kolejność wybranych jednostek; DM może skorygować wyniki w panelu.
3. Token bez karty otrzymuje niezależny, neutralny szablon NPC. Statystyki szablonu nie są statystykami potwora z podręcznika: DM ustawia je przez Karta → Edytuj kartę oraz Ekwipunek / Spellbook. Ukryte jednostki i ich wpisy walki nie są przesyłane graczom.
4. Panel po lewej u góry pokazuje rundę, aktywną turę, inicjatywę i wybraną jednostkę. DM może przeglądać wszystkich, gracz własne postacie.
5. HP, tymczasowe HP, KP, pozostałe ataki, sloty kręgów i zasoby działań pozostają widoczne przy przewijaniu panelu.
6. DM używa Następna tura, a właściciel aktywnej postaci Zakończ turę. Po ostatniej jednostce zaczyna się kolejna runda.
7. Akcja, bonus akcja, reakcja i ruch odnawiają się na początku tury danej jednostki. Reakcja może być zużyta także poza własną turą.
8. Oczekujące testy aktywnej postaci wymagają rozliczenia przed przejściem dalej. Dla skonfigurowanego stanu ze sprawdzeniem na końcu tury pierwsze kliknięcie końca tury tworzy test; po jego rozliczeniu ponownie kończysz turę.

## Działania i ataki

Ataki w jednej akcji Atak ustawiasz w edytorze karty, np. 2 dla postaci mającej odpowiednią zdolność. Pierwszy cios zużywa akcję i uruchamia pulę ataków; kolejne ciosy korzystają z tej samej puli. Zaklęcie za akcję zużywa ją w całości. Program nie zamienia automatycznie bonus akcji w zwykłą akcję ani nie dodaje Haste czy Action Surge.

Wybierasz broń lub zaklęcie z panelu albo z karty. W trakcie walki otwiera się formularz wyboru celów na mapie. Po potwierdzeniu gospodarz zapisuje rzut, koszt akcji i slot razem. Działanie poza własną turą, wyczerpany zasób, niewidoczny cel, przekroczony zasięg lub nieprawidłowa liczba celów są odrzucane. Reakcja wymaga dostępnego zasobu; jej rzeczywisty wyzwalacz potwierdza DM.

Obowiązuje ograniczenie bonusowego rzucania zaklęć z 2014: po zaklęciu za bonus akcję inne zaklęcie w tej turze musi być cantripem za akcję. Sprawdzana jest również odwrotna kolejność. Specjalne wyjątki i cechy klasowe wymagają dalszej implementacji.

Po rzucie ataku DM widzi wynik oraz KP celu. Rzuć obrażenia wykonuje oddzielny rzut; Zastosuj potwierdza trafienie i odejmuje HP, a Pomiń odrzuca skutek. Program nie ocenia osłon ani linii widzenia. Save zaklęcia jest rozliczany przed skutkiem; przy sukcesie stosowana jest połowa obrażeń lub zero, zgodnie z konfiguracją zaklęcia. Każdy cel danego działania ma oddzielny znacznik zastosowania, co chroni przed powtórnym kliknięciem.

Obrażenia najpierw zużywają tymczasowe HP. Leczenie nie przekracza maksimum. Przy 0 HP pojawia się automatyczny stan nieprzytomności i kończy koncentracja; leczenie usuwa ten automatyczny stan. Rzuty śmierci nie są jeszcze zaimplementowane.

DM może korygować inicjatywę, akcję, bonus akcję, reakcję, liczbę pozostałych ciosów i zużyty ruch. Korekty są zapisywane w historii. Ruch jest liczony w linii prostej w stopach przy skali 5 stóp na kratkę. Trudny teren, trasa z zakrętami i automatyczne ataki okazyjne są osobnymi zadaniami.

## Kręgi, cele i obszary

Kreator zaklęcia zawiera mechaniczne pola niezależne od opisu:

- Krąg bazowy, koszt akcji, zasięg i sposób rozliczenia.
- Liczba celów oraz dodatkowe cele za wyższy krąg.
- Opcjonalne skalowanie liczby celów cantripa na poziomach 5 / 11 / 17.
- Koło (promień), stożek (długość), linia (długość i szerokość) albo kwadrat (bok).
- Początek w wybranym punkcie lub na rzucającym; kierunek ustawiany kliknięciem / suwakiem.
- Rozmiar obszaru i jego przyrost za wyższy krąg.
- Nakładany stan, koncentracja, czas w rundach i ponowny save przeciw stanowi na końcu tury.

Zmiana kręgu przelicza kości, liczbę celów i obszar. Cantrip nie zużywa slotu. Podgląd pokazuje zasięg rzucającego i szablon; obszar sprawdza środki tokenów. DM rozstrzyga częściowe przecięcie kratki, osłony, odporności i to, które istoty rzeczywiście podlegają zaklęciu.

Dodano przykłady Hold Person, Fireball i Fog Cloud. Hold Person zwiększa limit celów przy upcastingu, wywołuje save WIS, a po zastosowaniu paraliżu pozwala ponawiać save na końcu tury. Fog Cloud utrzymuje widoczny obszar do końca koncentracji; jego promień rośnie za wyższy krąg. Widoczność w mgle nadal ocenia DM. Starsze karty nie otrzymują automatycznie nowych znanych zaklęć: dodaj je z Biblioteki.

Sleep jest pulą HP, a nie obrażeniami. DM zatwierdza uśpienie kolejnych celów, zużywając pulę. Musi sprawdzić kolejność aktualnego HP, odporności i warunki przebudzenia. Każdy cel można wskazać raz. Pełny model promieni / pocisków z wielokrotnym trafieniem tej samej istoty, np. Magic Missile, pozostaje do rozbudowy; wiele wybranych celów zaklęcia atakującego otrzymuje oddzielne rzuty ataku.

## Koncentracja, save’y i stany

Nowa koncentracja kończy poprzednią. Powiązane z nią stany i trwały obszar są usuwane po jej zakończeniu, utracie lub obezwładnieniu rzucającego. Stan bez powiązania pozostaje, np. niezależne powalenie.

Po każdym odrębnym źródle obrażeń powstaje test CON: DC to większa z wartości 10 oraz połowy otrzymanych obrażeń zaokrąglonej w dół. Obrażenia w całości pochłonięte przez tymczasowe HP również wymagają testu. Przy zejściu do 0 HP koncentracja kończy się od razu.

Test widzą właściciel i DM. Można wybrać normalny rzut, advantage, disadvantage albo świadomą porażkę jako ustalenie grupy. Tylko DM może ręcznie zatwierdzić sukces. Opcja Automatyczne testy koncentracji rzuca je od razu; DM ustawia też minimalne DC. Inne modyfikatory koncentracji, np. feat, wymagają obecnie właściwego wyboru trybu / statystyk.

DM może nakładać stany z ikoną, czasem trwania i opcjonalnym save na początku lub końcu tury. Ikony są przy jednostce na mapie, na liście i w panelu. Obezwładnienie blokuje działania i kończy koncentrację; pochwycenie oraz unieruchomienie blokują ruch. Pozostałe szczegółowe skutki stanów, m.in. advantage, automatyczne krytyki, testy cech, odporności i wysokość, nadal ocenia DM. Powiadomienia i wyniki trafiają do czatu, a oczekujące testy do panelu rozstrzygnięć.

Czas rundowy jest pomocnikiem na czas walki. Upływ czasu poza walką i między osobnymi spotkaniami wymaga decyzji DM-a. Zakończenie walki zachowuje koncentrację i efekty do dalszej korekty.

## Zapis i weryfikacja

Zapis obejmuje kolejność, aktywną turę, liczniki, oczekujące testy, efekty, koncentrację i skutki na celach. Odświeżenie oraz ponowne połączenie odtwarza aktualny stan. Starszy zapis dostaje brakujące pola i mechaniczne parametry znanych wpisów biblioteki bez resetowania mapy, kart, HP, notatek i zaproszeń.

Testy obejmują limity tur i ataków, reakcje, regułę bonusowych zaklęć, ruch i odległości, liczbę celów, geometrię, wyższe kręgi, save’y, koncentrację po tymczasowych HP, źródła efektów, prywatność, błędy zapisu, ponowione polecenia i migrację. Scenariusz przeglądarkowy przechodzi od rozpoczęcia walki przez Hold Person z dwoma celami, save’y, paraliż, utratę koncentracji i Fog Cloud do odświeżenia oraz zakończenia walki.

Mechanikę zweryfikowano z [zasadami walki 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/combat) oraz [zasadami rzucania zaklęć 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/spellcasting). Pierwsza sesja z grupą na dwóch fizycznych komputerach pozostaje do wykonania.

Wynik weryfikacji z 26 listopada 2026: build i kontrola typów zakończone poprawnie; testy obejmują 61 przypadków logiki / Socket.IO i 5 scenariuszy przeglądarkowych. Działająca aplikacja została uruchomiona pod localhost:3210; połączenie i dostępność nowych pól potwierdzono na rzeczywistym zapisie kampanii. Obszary bez automatycznego stanu nie tworzą pustych potwierdzeń dla każdego tokena.
