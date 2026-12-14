# Wizja i ustalenia projektu

## Cel użytkowy

Grupa ma móc prowadzić sesję na wspólnej mapie, korzystając z czytelnych kart, bibliotek i szybkich akcji. Program wykonuje powtarzalne obliczenia, przypomina o wymaganych działaniach i pokazuje ich skutki. DM zachowuje możliwość oceny sytuacji oraz poprawienia rozliczenia.

Sukces mierzymy czasem potrzebnym do wykonania tury, liczbą wymaganych kliknięć i liczbą pominiętych efektów. Rozbudowana automatyzacja powinna ograniczać obsługę interfejsu, a każda dodatkowa prośba o zatwierdzenie musi mieć uzasadnienie w decyzji gracza lub DM-a.

## Ustalenia użytkownika

- Początkowy odbiorca: właściciel projektu i jego znajomi. Publiczne udostępnianie i monetyzacja są poza bieżącym zakresem.
- Pierwszy pakiet zasad: D&D 5e 2014. Przykłady z 2024 nie wyznaczają domyślnych reguł tej kampanii.
- Podstawa ma umożliwiać kolejne systemy, np. D&D 2024 lub Vampire: The Masquerade. Konkretne edycje przyszłych systemów pozostają do wyboru.
- Gospodarz prowadzi sesję lokalnie; uczestnicy dołączają przez LAN albo połączenie zdalne, potencjalnie przez VPN.
- Mapa jest dwuwymiarowa. Wysokość, widoczność i osłony mogą być rozstrzygane przez DM-a.
- Potrzebne są role DM-a i gracza, własność postaci, prywatne informacje i współdzielone materiały.
- Karta ma pokazywać źródła obliczeń, sloty, zasoby, tymczasowe HP, aktywne efekty i pozostałe działania.
- Szybkie akcje mają pozwalać korzystać z ulubionych ataków, zaklęć i przedmiotów bez przeszukiwania całej karty.
- Rzuty mają obsługiwać normalny tryb, advantage i disadvantage oraz pokazywać składniki wyniku.
- Potrzebne są biblioteki i kreatory przeciwników, przedmiotów, zaklęć, map i spotkań.
- Standardowe efekty i modyfikacje mają być dostępne przez formularze. Pełna automatyzacja każdego unikatowego zaklęcia jest poza pierwszym zakresem.
- Po etapie projektowania rozpoczęto pierwszą implementację mapy i sieci. Działa prototyp sprawdzony na dwóch klientach w przeglądarce; próba dwóch fizycznych komputerów jest następnym krokiem.

## Główne scenariusze

### Przygotowanie sesji

DM tworzy kampanię, wybiera wersję pakietu zasad, dodaje mapę i materiały. Z biblioteki przeciąga przeciwników na mapę. Każda jednostka ma własny stan. Przygotowane spotkanie można zapisać do późniejszego uruchomienia.

### Tura gracza

Gracz widzi dostępne zasoby, wybiera szybką akcję, ustawia jej wariant i wskazuje cele. Program sprawdza znane warunki. DM rozstrzyga wyjątki. Rzuty, reakcje, obrażenia, koncentracja i efekty są rozliczane w odpowiedniej kolejności.

### Własna treść

DM kopiuje istniejący wpis albo tworzy nowy, ustawia pola i wybiera gotowe mechanizmy. Przed zapisaniem może sprawdzić działanie na przykładowej jednostce. Wpis ma informację, które elementy działają automatycznie, a które wymagają ręcznej obsługi.

### Powrót do kampanii

Po przerwie gospodarz wczytuje zapis. Gracze odzyskują przypisane postacie. Ponowne połączenie z trwającą sesją daje aktualny widok, bez powtórnego wykonywania wcześniejszych akcji.

## Granice pierwszej wersji

W pierwszym cyklu rozwijamy mapę 2D, ruch tokenów, role, podstawowy zapis, czytelną kartę D&D 2014, prostą walkę oraz kilka reprezentatywnych efektów i kreatorów.

Później rozważymy rozbudowane rysowanie map z kafelków, automatyczną widoczność, pełną obsługę wielu systemów, rozszerzenia wykonywane jako kod, animowane mapy i zaawansowane symulowanie przestrzeni. Rozmowy głosowe mogą odbywać się w używanym już przez grupę narzędziu.

## Zasady projektowe

1. Gospodarz zatwierdza stan świata i chroni prywatne informacje.
2. Każda automatyczna zmiana ma czytelne źródło i wpis w historii.
3. DM może poprawić pomyłkę wraz z zależnymi skutkami.
4. Znane mechaniki korzystają z gotowych bloków; nietypowe działania mają ścieżkę ręczną.
5. Wersja zasad kampanii jest przypięta. Aktualizacja aplikacji nie zmienia jej samoczynnie.
6. Biblioteka przechowuje wzorce, a sesja konkretne postacie, przedmioty i efekty.
7. Połączenie dwóch komputerów i płynność mapy sprawdzamy przed rozbudową mechanik walki.
