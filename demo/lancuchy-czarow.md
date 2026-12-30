# Kuźnia czarów · połączenia

Otwórz **Kompendium → Zaklęcia → Kuźnia czarów**. Wybierz wzorzec przed rozpoczęciem edycji. Wczytanie wzorca zastępuje bieżący projekt. Zapis tworzy nowy czar.

## Przykład · wybudzenie

1. Wybierz **Sleep**. Sprawdź pulę PŻ oraz stan nieprzytomności.
2. Dodaj **+ Stan**. Wybierz spowolnienie na jedną rundę.
3. Przeciągnij kółko ze **Stanu celu** na nowy bloczek. Powinien pokazać „Po ustaniu stanu”.
4. Dodaj **+ Leczenie**. Podłącz kółko spowolnienia do leczenia. Wybierz liczbę kości lub ustaw 0 kości i stałą premię.
5. Zapisz czar i dodaj go do karty. Obrażenia wybudzą cel przed upływem czasu. Gdy spowolnienie ustąpi, leczenie uruchomi się raz. Odporność blokująca założenie stanu zapobiega rozpoczęciu tej gałęzi.

## Połączenia i warunki

| Źródło | Zachowanie |
|---|---|
| Rozliczenie | Po zastosowaniu czaru na celu. Można wybrać trafienie, sukces albo porażkę głównej obrony, zależnie od rodzaju rzutu. |
| Czas | Domyślnie początek tury. Do wyboru również koniec tury i wejście w obszar. Dla stałej strefy wystarczy czas trwania. Poza obszarem potrzebna jest koncentracja. |
| Stan celu lub wcześniejszy bloczek stanu | Dopiero po ustaniu konkretnego stanu, w tym po jego wcześniejszym zdjęciu. |

Połączenie można też ustawić z listy **Źródło**. Nowe połączenie zastępuje poprzednie źródło danego efektu. Z jednego stanu można wyprowadzić kilka efektów. Pętle są odrzucane. Linki do szkoły, typu obrażeń i parametrów głównych wyznacza układ czaru.

**Dozwolone cele** w bloczku zasięgu ograniczają zaklęcie. **Filtr celu** w dodatkowym efekcie zawęża grupę. Przykładowo zostaw wszystkie cele, wybierz kontrolę i dodaj obrażenia tylko dla wrogów oraz leczenie tylko dla sojuszników. Sojusznicy obejmują rzucającego. **Dodatkowa obrona** wykonuje osobny automatyczny rzut przeciw ST zapisanemu przy rzuceniu czaru.

## Wzorce

- Fire Bolt, Ray of Frost, Cure Wounds, Healing Word, Burning Hands, Fireball, Sleep, Hold Person i Fog Cloud korzystają z parametrów katalogu. Kopia Ray of Frost ma spowolnienie podłączone do trafienia. Fog Cloud używa strefy przesłaniającej widoczność.
- **Ściana płomieni** jest przykładem linii 60 × 5 stóp o zasięgu 120 stóp. Przy rzuceniu działa obrona ZR. Przy wejściu i na końcu tury wewnątrz linii działają osobne efekty ognia. Zakończenie koncentracji usuwa strefę. Ten przykład nie modeluje pierścienia, jednostronnego promieniowania ciepła ani zasłaniania widoku przez ścianę.
- Przy wejściu gra liczy każde połączenie najwyżej raz na istotę na turę walki. Na początku i końcu tury sprawdza aktualne położenie. Poza walką wejście jest liczone przy każdym przekroczeniu. Przeskok czasu poza inicjatywą nie symuluje wszystkich pominiętych tur.
- Kuźnia obsługuje jeden główny sposób rozliczenia, jedną geometrię i 16 dodatkowych efektów. Każdy dodatkowy efekt ma własne skalowanie. Szczególne ograniczenia fabularne lub gatunkowe wzorców i nietypowe reakcje na dodatkowe obrony nadal wymagają MG.

## Skalowanie i warunki

Wybierz dodatkowy efekt w projekcie. W sekcji **Skalowanie efektu** ustaw przyrost liczby kości i premii albo czasu stanu (maksymalnie 600 rund). Licz kroki od bazowego kręgu, od 1. poziomu postaci lub na progach 5, 11 i 17. Podgląd nie zmienia karty. Moc zostaje ustalona przy rzuceniu, również dla skutków po wygaśnięciu stanu.

W **Warunkach aktywacji** możesz połączyć do sześciu grup po sześć warunków. AND wymaga wszystkich, OR przynajmniej jednego. NOT odwraca wynik zaznaczonego warunku, grupy lub całego zestawu. Gra sprawdza aktualny stan, tag, procent PŻ, wysokość, koncentrację i relację z rzucającym. Przykładowo ustaw w pierwszej grupie OR dla powalenia i lotu, w drugiej NOT dla sojusznika, a grupy połącz AND. Warunki dotyczą tej samej istoty, którą obejmuje efekt. Kolejny bloczek widzi stan nałożony przez poprzedni.

**Wspólne obrażenia i obrona** łączą typy obrażeń w jeden atak lub obronę. Premia pojedynczego składnika ma limit +100. Warunki, osobne filtry i dodatkowa obrona wymagają osobnego wyzwalacza. Ice Storm ma 2k8 obuchowych ze skalowaniem i stałe 4k6 zimna. W Insect Plague obrażenia przy wejściu i końcu tury można zmieniać niezależnie.

## Strefy i inwokacje

Katalog obejmuje 125 wzorców i przykładową ścianę. Wybierz bloczek celu na planszy, żeby zmienić geometrię strefy, wysokość, widoczność, koszt ruchu lub więzy. W bloczku czasu można wyłączyć koncentrację dla stałych stref, również z efektami cyklicznymi.

- **Web** sprawdza obronę ZR na początku tury i przy wejściu we własnej turze. Ruch przez sieć zatrzymuje się na pierwszym polu dla rozliczenia obrony. Po sukcesie kontynuuj ruch. Akcja „Wyrwij się” sprawdza Siłę przeciw ST rzucającego. Wymuszone opuszczenie sieci usuwa jej więzy. Podparcie ustaw w bloczku celu lub podczas rzucania. Lekkie przesłonięcie przy obserwacji wciąż ocenia MG.
- **Ice Storm** zostawia trudny teren do końca następnej tury rzucającego. Nie przerywa koncentracji. Obrażenia mają wspólną obronę ZR.
- **Wall of Thorns** domyślnie tworzy linię 60 × 5 stóp wysoką na 10 stóp. Dla pierścienia wybierz koło, promień 10 stóp, grubość 5 i wysokość 20. Widok blokuje sama ściana. Koszt ×4 dotyczy tylko odcinka w cierniach.
- **Eldritch Blast** zachowuje własną nazwę i identyfikator. Blok celu sztuczki z osobnymi atakami ma opcję „Inwokacje Eldritch Blast”. Obsługuje poznane Agonizing Blast, Eldritch Spear, Grasp of Hadar i Repelling Blast. Jeden promień nie przyciąga i nie odpycha równocześnie.

Nowe wzorce to Jump, Fear, Barkskin, Light, Pass without Trace, Stoneskin, Dominate Beast, Dominate Monster, Detect Thoughts, Levitate, Suggestion i Command. W bloczku stanu „Efekt przedmiotu” można włączyć mechaniki ochrony, skradania i światła. MG prowadzi wykonanie poleceń, odczyt myśli, ustalanie wysokości lewitacji, szczególne ograniczenia celów i ponowne obrony po obrażeniach przy dominacji.

## Podparcie i ogień

**Podparcie strefy** jest dostępne dla trwałego sześcianu z koncentracją. Tryb automatyczny szuka kamiennych stref i widocznych, nieotwartych obiektów po przeciwnych stronach środka. Bez dwóch podpór zakłada warstwę 5 stóp na podłożu. Nad szczeliną niepodparta sieć znika na początku następnej tury rzucającego. Gra sprawdza automatyczne podpory ponownie na początku tur rzucającego. Gdy na mapie są tylko ilustracje, wybierz ręcznie podpory, powierzchnię lub brak podparcia. Ściana i sufit są uproszczone do warstwy na mapie 2D.

**Podpal pole zamiast atakować istotę** pojawia się przy pojedynczym ataku czarem ognistym, gdy na stole istnieje palna strefa. Wskaż pustą kratkę i potwierdź rzut. Pole zapala się bez testu przeciw KP. Dla zajętego pola wybierz atak na istotę. Ogień obszarowy z obroną, np. Fireball, zapala także puste pola w części wspólnej stref. Gra uwzględnia wysokość. Palne pole płonie rundę, na początku tury zadaje 2k4 ognia i po wypaleniu przestaje spowalniać oraz więzić. Testy obejmują turę walki, sam upływ czasu poza walką nie symuluje tur.

## Moc specjalna

Przeciągnij **Moc specjalna** lub kliknij ją w sekcji Moce. Wybierz wariant po prawej. Zmiana ustawia sposób użycia, cel, czas i koncentrację. Sprawdź krąg, składniki oraz wcześniejsze efekty przed zapisem. Projekt ma jedno miejsce na tę moc oraz osobne bloczki efektów. Zachowuje własną nazwę i identyfikator na karcie. Rozliczenie używa mechaniki bazowej mocy.

| Grupa | Wzorce |
| --- | --- |
| Zmysły i języki | Detect Evil and Good, Detect Poison and Disease, See Invisibility, Locate Animals or Plants, Comprehend Languages, Speak with Animals, Speak with Plants |
| Obiekty i bariery | Arcane Lock, Knock, Mage Hand, Wall of Force, Globe of Invulnerability, Passwall, Flaming Sphere |
| Postać i podróż | Disguise Self, Branding Smite, Protection from Evil and Good, Plane Shift, Wind Walk, Awaken |
| Przywołania | Giant Insect, Conjure Elemental, Planar Ally |

Wzorce korzystają z mechanik mocy przedmiotów. MG prowadzi dialogi, umowy z przywołanymi, dostępność owadów, czas długich rytuałów i koszt szczególnych komponentów. Wykrywanie oraz otwieranie obiektów wymaga danych na mapie. Zmiana planu oznacza stan postaci, nie tworzy nowej mapy.

## Czary bojowe i lecznicze

Do katalogu doszły 24 wzorce. Po zmianie nazwy mechanikę zachowują bloczki zapisane w projekcie.

| Grupa | Wzorce | Co można zmieniać |
| --- | --- | --- |
| Pozycja i teren | Thorn Whip, Thunderwave, Acid Splash, Entangle | Przesunięcie ze znakiem w stopach, opcjonalność, limit rozmiaru, maksymalny odstęp między celami, obszar przed rzucającym, uwolnienie testem Siły |
| Strefy | Moonbeam, Blade Barrier, Cloudkill, Incendiary Cloud | Wysokość, teren, wejście do strefy, początek lub koniec tury, dryf i podpalanie |
| Leczenie i ochrona | False Life, Heal, Lesser Restoration, Mass Healing Word, Prayer of Healing | Tymczasowe PŻ z czasem trwania, usuwanie ustalonego lub wybranego stanu, stała premia za krąg, ograniczenia typu celu i walki |
| Kontrola | Blindness/Deafness, Color Spray, Dominate Person, Power Word Stun | Alternatywny stan, pula, próg aktualnych PŻ bez tymczasowych, ponowna obrona z limitem rund lub aż do sukcesu |
| Obrażenia | Blight, Circle of Death, Disintegrate, Finger of Death, Flame Strike, Freezing Sphere, Sunburst | Typy obrażeń, podział na efekty, osobne skalowanie i skutki nieudanej obrony |

### Przykład interakcji

Postaw Moonbeam z trzeciego kręgu 15 stóp za celem. W następnej turze skieruj Thunderwave w jego stronę. Po nieudanej obronie przesunięcie o 10 stóp wprowadza cel na skraj wiązki. Wejście i początek tury uruchamiają osobne obrony przed 3k10. Zerwanie koncentracji wyłącza kolejne impulsy.

### Granice automatyzacji

Obie chmury automatycznie oddalają się od rzucającego na początku jego tury. To uproszczenie dla Incendiary Cloud. MG rozstrzyga wiatr, zagłębienia terenu, osłonę Blade Barrier, choroby i szczególne skutki dla obiektów, roślin oraz zmiennokształtnych. Freezing Sphere ma wariant natychmiastowy. MG steruje zdominowaną postacią.

## Ruch strefy i skutki śmierci

- **Moonbeam**. W bloczku celu ustaw „Przesunięcie akcją (stopy)”. W panelu walki wybierz „Przesuń · Moonbeam” i kliknij mapę. Esc anuluje wybór. Gra mierzy 60 stóp od środka strefy i sprawdza bariery. Samo przesunięcie promienia na cel nie zadaje obrażeń. Liczy się wejście istoty lub początek jej tury w promieniu.
- **Finger of Death**. W bloczku celu wybierz skutek obrażeń dla zabitego humanoida. Zombie albo szkielet powstaje w miejscu ciała na początku kolejnej tury twórcy. Poza walką i przy zakończeniu walki gra rozlicza oczekujące przywołanie od razu. Przywołany działa po twórcy, a kontrola jest trwała. Gra zachowuje limit 50 kart. Przy pełnym stole przywołanie czeka na wolne miejsce.
- **Disintegrate**. Opcje rozkładu istoty, zniszczenia obiektu i rozbicia ściany mocy są oddzielne. Przy 0 PŻ gra ukrywa token i usuwa niemagiczną broń i przedmioty z ekwipunku. Oznakuj magiczne obiekty tagiem magic lub magical na aktywnej cesze. Przy celu Huge lub Gargantuan wybierz początek sześcianu od lewej, od góry mapy i nad ziemią. Domyślna krawędź to 10 stóp. W kuźni można zmienić ją na 1–4 pola. Wybierz barierę w polu „Rozpad bariery” zamiast wskazywać postać.

## Ochrona i kontrola · 16 wzorców

| Wzorce | Mechanika |
| --- | --- |
| Death Ward, Power Word Kill, Spare the Dying | Jednorazowe uniknięcie śmierci, próg PŻ, stabilizacja bez leczenia |
| Heroism, Shield of Faith, Darkvision, Water Breathing | Odnawiane tymczasowe PŻ, odporność na strach, konfigurowalna premia KP i zasięg widzenia, oddychanie pod wodą |
| Protection from Energy, Protection from Poison, Mind Blank, Freedom of Movement | Wybór energii, usuwanie zatrucia, ochrona przed obrażeniami i stanami, swoboda ruchu |
| Greater Invisibility, Hypnotic Pattern, Hideous Laughter | Niewidzialność po ataku, obezwładnienie, przerwanie obrażeniami, powalenie i ponowna obrona |
| Grease, Wind Wall | Powtarzalne efekty terenu bez koncentracji oraz obrażenia wzdłuż linii |

MG rozlicza szczególne przypadki, w tym wróżenie przeciw Mind Blank, potrząśnięcie zahipnotyzowaną postacią, gazy i niestandardowe pociski przy Wind Wall.

## Otwory, bariery i obrona po obrażeniach

- **Disintegrate** działa na obiekt z kartą i tokenem. Gra traktuje Huge jako sześcian 15 stóp, a Gargantuan jako 20 stóp. Kolor zielony na tokenie oznacza wolne pole na poziomie ziemi. Ruch i tor ataku uwzględniają wysokość. Dla przejścia przez obiekt 20 stóp wytnij dwa sześciany na ziemi z przesunięciem od lewej 0 i 10 stóp. Obraz tła mapy pozostaje bez zmian.
- **Wind Wall**. W bloczku obszaru włącz „Zatrzymuje pociski broni”. Przecięcie strefy przez tor pocisku powoduje automatyczne pudło, również gdy łuk jest magiczny. Ataki czarami, taran i broń oznaczona tagiem siege omijają tę regułę. Gra sprawdza tor od środka do środka tokenu, z uwzględnieniem wysokości.
- **Hideous Laughter**. W bloczku celu ustaw minimalną inteligencję na 5. W ustawieniach stanu włącz ponawianie obrony i wybierz obronę po obrażeniach z ułatwieniem. Każde zadanie obrażeń dodaje osobny rzut. Udana obrona usuwa pozostałe oczekujące rzuty tego efektu. Zwykła obrona na koniec tury nie otrzymuje tego ułatwienia.

## Rzuty i trafienia · 16 wzorców

| Wzorce | Zakres automatyzacji |
| --- | --- |
| Guidance, Resistance, Bane, Foresight | Jednorazowe premie do testów i obron, kary do ataków i obron, ułatwienia i utrudnienia. Guidance i Resistance automatycznie zużywają się przy pierwszym pasującym rzucie. |
| Blur, Faerie Fire, Vicious Mockery | Modyfikacja ataków przeciwko celowi albo jego następnego ataku. Słyszalność i szczególne zmysły ocenia MG. |
| Divine Favor, Hunter’s Mark, Hex | Dodatkowe obrażenia broni nosiciela, ataków bronią przeciwko oznaczonemu celowi lub obrażenia klątwy. MG prowadzi tropienie, przenoszenie oznaczenia i testy cechy objętej klątwą. |
| Longstrider, Enlarge/Reduce | Zmiana szybkości oraz wybór powiększenia lub pomniejszenia. |
| Daylight, Continual Flame, Darkness, Silence | Jasne światło i półmrok na nośniku, stacjonarne strefy zasłaniające widok lub blokujące składniki werbalne. MG rozlicza koszt rubinu i wzajemne rozpraszanie światła i ciemności. |

Aby utworzyć własne oznaczenie, wybierz **Hunter’s Mark → Efekt przedmiotu → Testy, obrona i trafienia**. Wybierz premię za trafienie w oznaczony cel, ustaw 2 kości k8 i zimno. Po utracie koncentracji premia przestaje działać.
