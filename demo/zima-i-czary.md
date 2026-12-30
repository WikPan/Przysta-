# Zima i Kuźnia czarów

## Przykład do zagrania

1. Wejdź w **Kompendium → Zaklęcia → Kuźnia czarów**. Nazwij czar „Pękający szron”.
2. Kliknij **Kontrola**, następnie przeciągnij **Śliski lód** na planszę. Ustaw ST Akrobatyki na 17. Kontrola tworzy samą strefę. Jeśli chcesz dodatkowo zadać obrażenia przy rzuceniu, wybierz **Rzut obronny** i ustaw kości.
3. Kliknij bloczek celu. Ustaw promień 10 stóp i zasięg 60 stóp. W bloczku czasu wybierz akcję i 10 rund. Strefa wymaga koncentracji.
4. Kliknij **Dodaj do kompendium**, wybierz postać i **Dodaj do karty**. W walce wskaż środek na mapie. Sprawdź koszt przejścia przez skraj lodu i zakończ koncentrację, aby usunąć strefę.
5. Drugi przykład to **Leczenie**, 1k6 + 2, jedna dodatkowa kość za każdy wyższy krąg. Czar pierwszego kręgu rzucony z drugiego leczy 2k6 + 2.

Plansza zapisuje pozycje bloczków. Do głównego rozliczenia można podpiąć do 16 dodatkowych efektów. [Instrukcja łączenia bloczków](lancuchy-czarow.md). Dodatkowe składniki i szczegółowe tagi pozostają w edytorze szczegółowym.

## Teren i pogoda

MG wybiera **Teren i pogoda → Zastosuj prognozę**. Zmiana samej prognozy nie zmienia sceny. Gracz widzi bieżące warunki i zmęczenie w **Ruch i otoczenie**.

| Warunek | Rozliczenie |
|---|---|
| Śnieg, zaspa | Ruch po ziemi kosztuje podwójnie na objętym odcinku. Nakładający się trudny teren liczy się raz. |
| Śliski lód | Trudny teren. Przy wejściu test Akrobatyki, domyślnie ST 10. Porażka przewraca. Jeden ruch przez kilka stref używa najwyższego ST wejścia. Lot i wyposażenie ignorujące śnieg i lód omijają test. |
| Mróz | Po 600 rundach ekspozycji obrona KON ST 10. Porażka podnosi istniejący licznik zmęczenia. Ochrona termiczna i odporność na zimno zwalniają z testu. |
| Zamieć | Mróz, śnieg, silny wiatr i widoczność 10 stóp. Gasi odsłonięte ogniska. |
| Ulewa, burza | Widoczność 30 stóp. Gaszą odsłonięte ogniska. Burza dodatkowo utrudnia ataki dystansowe. |
| Schronienie | Chroni przed pogodą i osłania ognisko. Wspólne schronienie chroni przed wiatrem i ograniczeniem widoczności. Zaznaczone osobno przeszkody i strefy magiczne nadal działają. |

Przyjęte progi widoczności oraz rozliczanie całej trasy jednym testem to konwencje Przystani. Zasada godzinnej ekspozycji pochodzi z [reguł zimna 2014 omówionych tutaj](https://rpg.stackexchange.com/questions/154728/the-dmg-has-rules-for-extreme-cold-but-what-about-less-extreme-cold-effects). Gra używa istniejących kar za zmęczenie. MG rozstrzyga śmiertelny skutek szóstego poziomu. Przy automatycznym rozliczeniu godziny nie powtarzaj ręcznie testu mrozu.

Testy mechanik znajdują się w `tests/weather.test.ts`, a przebieg od Kuźni do karty w `tests/browser/spell-forge.spec.ts`.
