# Przygotowanie do sesji · 0.9.0

Zaakceptowana osobista karta zapisuje się na komputerze gracza podczas gry (krótkie grupowanie aktualizacji, około 600 ms), także przed powrotem do menu. Zapis końcowy domyka kolejkę. Przy błędzie dysku zapis jest ponawiany i pojawia się komunikat; przy konflikcie z niezależną lokalną edycją zachowywana jest kopia z sesji. Nagłe zabicie procesu może utracić ostatnią jeszcze niezapisaną aktualizację. Gdy nie można pobrać nowego portretu, zachowany jest poprzedni portret, a dane karty nadal się zapisują.

Na ekranie stołów przycisk **Kopie** otwiera tworzenie kopii lokalnej, eksport do pliku i przywracanie. Kopia zawiera stan kampanii, mapy i portrety. Automatyczne punkty powstają przy otwieraniu i poprawnym zakończeniu hostowania; przechowywanych jest dziesięć ostatnich. Przywracanie tworzy osobny stół i nowe zaproszenia; oryginał pozostaje bez zmian. Błędne pliki, brakujące zasoby i niedozwolone ścieżki są odrzucane. Eksport nie może nadpisać wewnętrznych zapisów aplikacji. Kopia zawiera prywatne karty i historię, ale aktywne zaproszenia są zastępowane losowymi wartościami już przy jej tworzeniu. Przywróć kopię z pliku obok listy stołów.

Diagnostyka rozróżnia nieprawidłowe/cofnięte zaproszenie, błędy adresu, odmowę połączenia, timeout i niezgodność protokołu. Sam brak odpowiedzi nie dowodzi blokady zapory; pomoc pokazuje kolejne kroki sprawdzenia LAN/VPN, adresu i portu. Lokalny link localhost działa wyłącznie na komputerze gospodarza.

Biblioteka zawiera osiem dodatkowych wzorców: różdżki, Ring of Spell Storing oraz pierścienie/płaszcz ochronne i odporności. Różdżki wykorzystują ładunki i odnowienie o świcie. Ring of Spell Storing mieści łącznie pięć poziomów zaklęć; załadowanie zużywa slot i wymagane zużywane komponenty, a użycie zapisany wpis. Zachowywane są parametry czaru oryginalnego rzucającego; koncentrację utrzymuje użytkownik pierścienia. Dostrojenie i wyposażenie warunkują aktywność przedmiotów. DM może rozwinąć **Ekwipunek i dostrojenie** w panelu jednostek.

Motywy Noc, Las i Ametyst uzupełniają dotychczasowe cztery. Wybór jest lokalny; gracz nie zmienia motywu DM-a na innym komputerze. Efekty Crusher i Genie’s Wrath mają jawne przełączniki oraz limity użycia. Szczegóły: [Crusher i Dao](crusher-i-dao.md). Mapa ma stałe 5 stóp na kratkę; ściany, pion i uzasadnienie fabularne pozostają decyzją DM-a.

Próba LAN/VPN na dwóch fizycznych komputerach nadal wymaga wspólnego sprawdzenia.

Weryfikacja 0.9.0: kompilacja obu interfejsów, 330 testów logiki/serwera, cztery scenariusze przeglądarkowe (kreator/offline, motywy/diagnostyka, Crusher/Dao, przedmioty) oraz trzy scenariusze gotowego EXE przeszły. Test desktopowy odczytuje osobisty plik karty jeszcze podczas połączenia i przywraca kopię jako osobną kampanię. Podglądy motywu oraz Crushera zapisano w folderze artifacts.

Test dwóch uruchomień tego samego przenośnego EXE również przeszedł: rozpakowane katalogi były niezależne, zamknięcie drugiego procesu nie usunęło plików pierwszego, a oba launchery zakończyły pracę.
