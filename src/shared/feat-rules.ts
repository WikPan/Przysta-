// Original mechanical explanations of the 2014 feats; no rulebook text copied.
export const featRules: Record<string, { requires: string; effects: string[] }> = {
  Actor: {
    requires: 'Brak.',
    effects: [
      'Charyzma +1, maksymalnie 20.',
      'Advantage na Deception i Performance przy podszywaniu się pod kogoś. Po minucie słuchania możesz naśladować głos; rozpoznanie wymaga Insight przeciw Twojemu Deception.',
    ],
  },
  Alert: {
    requires: 'Brak.',
    effects: [
      'Inicjatywa +5.',
      'Gdy jesteś przytomny, nie można Cię zaskoczyć. Przeciwnik nie otrzymuje advantage wyłącznie dlatego, że go nie widzisz.',
    ],
  },
  Athlete: {
    requires: 'Brak.',
    effects: [
      'Siła albo Zręczność +1, maks. 20.',
      'Wstanie z prone kosztuje 5 stóp ruchu. Wspinanie nie wymaga dodatkowego ruchu. Rozbieg do skoku wystarcza z 5 stóp zamiast 10.',
    ],
  },
  Charger: {
    requires: 'Brak.',
    effects: [
      'Po akcji Dash możesz za bonus akcję wykonać jeden atak bronią wręcz albo shove.',
      'Jeśli bezpośrednio przed nim przebiegniesz co najmniej 10 stóp w linii prostej: +5 obrażeń przy trafieniu albo odepchnięcie do 10 stóp.',
    ],
  },
  'Crossbow Expert': {
    requires: 'Brak.',
    effects: [
      'Ignorujesz loading kusz, w których masz biegłość. Wróg w odległości 5 stóp nie nakłada disadvantage na ataki dystansowe.',
      'Po akcji Attack z atakiem bronią jednoręczną możesz za bonus akcję strzelić trzymaną ręczną kuszą. Amunicja nadal wymaga ładowania i wolnej ręki.',
    ],
  },
  'Defensive Duelist': {
    requires: 'DEX co najmniej 13.',
    effects: [
      'Trzymając broń finesse, w której masz biegłość, możesz użyć reakcji na trafiający Cię atak wręcz.',
      'Dodajesz proficiency bonus do KP wyłącznie przeciw temu atakowi; może to zmienić trafienie w pudło.',
    ],
  },
  'Dual Wielder': {
    requires: 'Brak.',
    effects: [
      'KP +1, gdy w każdej ręce trzymasz osobną broń wręcz.',
      'Walka dwiema broniami dopuszcza jednoręczne bronie bez light. Możesz dobyć lub schować dwie takie bronie w ramach jednej interakcji.',
    ],
  },
  'Dungeon Delver': {
    requires: 'Brak.',
    effects: [
      'Advantage na Perception i Investigation przy szukaniu sekretnych drzwi oraz save przy unikaniu pułapek.',
      'Odporność na obrażenia pułapek. Szukanie pułapek jest możliwe przy zwykłym tempie marszu.',
    ],
  },
  Durable: {
    requires: 'Brak.',
    effects: [
      'Kondycja +1, maks. 20.',
      'Podczas leczenia kością życia odzyskane HP z każdej kości nie spada poniżej dwukrotnego modyfikatora CON, z minimum 2 HP.',
    ],
  },
  'Elemental Adept': {
    requires: 'Możliwość rzucenia co najmniej jednego zaklęcia.',
    effects: [
      'Wybierz acid, cold, fire, lightning albo thunder. Twoje zaklęcia ignorują odporność na ten typ; nie ignorują niewrażliwości.',
      'Jedynki na kościach tego typu obrażeń zaklęcia możesz traktować jak dwójki. Ponowny wybór featu wymaga innego typu.',
    ],
  },
  Grappler: {
    requires: 'STR co najmniej 13.',
    effects: [
      'Advantage na ataki przeciw istocie, którą trzymasz w grapple.',
      'Akcją możesz ponowić test grapple, aby ją przyszpilić. Po sukcesie oboje jesteście restrained do końca chwytu.',
    ],
  },
  'Great Weapon Master': {
    requires: 'Brak.',
    effects: [
      'Przed atakiem ciężką bronią wręcz, w której masz biegłość, możesz wybrać −5 do trafienia i +10 obrażeń.',
      'Krytyk bronią wręcz lub sprowadzenie nią istoty do 0 HP pozwala wykonać jeden atak bronią wręcz za bonus akcję w tej turze.',
    ],
  },
  Healer: {
    requires: 'Brak.',
    effects: [
      'Stabilizacja zestawem uzdrowiciela przywraca również 1 HP.',
      'Akcja i jedno użycie zestawu leczą 1d6 + 4 + maksymalną liczbę kości życia celu. Ten sposób leczenia można ponowić na danej istocie dopiero po jej short lub long rest.',
    ],
  },
  'Heavily Armored': {
    requires: 'Biegłość w średnich pancerzach.',
    effects: ['Siła +1, maks. 20.', 'Otrzymujesz biegłość w ciężkich pancerzach.'],
  },
  'Heavy Armor Master': {
    requires: 'Biegłość w ciężkich pancerzach.',
    effects: [
      'Siła +1, maks. 20.',
      'Nosząc ciężki pancerz, zmniejszasz o 3 obrażenia bludgeoning, piercing i slashing otrzymane od niemagicznych broni.',
    ],
  },
  'Inspiring Leader': {
    requires: 'CHA co najmniej 13.',
    effects: [
      'Przemowa trwa 10 minut i obejmuje do sześciu przyjaznych istot, również Ciebie, w odległości 30 stóp, które Cię widzą lub słyszą i rozumieją.',
      'Każda dostaje tymczasowe HP równe Twojemu poziomowi + CHA. Kolejna taka korzyść dla tej istoty wymaga jej short lub long rest.',
    ],
  },
  'Keen Mind': {
    requires: 'Brak.',
    effects: [
      'Inteligencja +1, maks. 20.',
      'Znasz kierunek północy oraz czas do najbliższego wschodu lub zachodu słońca. Dokładnie przypominasz sobie rzeczy widziane lub słyszane w ostatnim miesiącu.',
    ],
  },
  'Lightly Armored': {
    requires: 'Brak.',
    effects: ['Siła albo Zręczność +1, maks. 20.', 'Otrzymujesz biegłość w lekkich pancerzach.'],
  },
  Linguist: {
    requires: 'Brak.',
    effects: [
      'Inteligencja +1, maks. 20. Uczysz się trzech wybranych języków.',
      'Możesz tworzyć szyfry. Odczytanie bez nauki od Ciebie wymaga testu INT o DC równym Twojej wartości INT + proficiency bonus albo odpowiedniej magii.',
    ],
  },
  Lucky: {
    requires: 'Brak.',
    effects: [
      'Masz trzy punkty szczęścia odnawiane przy long rest.',
      'Przy własnym ataku, teście lub save możesz po rzucie, przed poznaniem wyniku, wydać punkt na dodatkowe d20 i wybrać używany wynik. Możesz również wpływać na rzut ataku przeciw Tobie.',
    ],
  },
  'Mage Slayer': {
    requires: 'Brak.',
    effects: [
      'Gdy istota w odległości 5 stóp rzuca zaklęcie, możesz zareagować jednym atakiem wręcz przeciw niej; nie jest to Counterspell.',
      'Istoty uszkodzone przez Ciebie mają disadvantage na wywołany tym test koncentracji. Masz advantage na save przeciw czarom rzucanym przez istoty w odległości 5 stóp.',
    ],
  },
  'Magic Initiate': {
    requires: 'Brak.',
    effects: [
      'Wybierz bard, cleric, druid, sorcerer, warlock albo wizard. Uczysz się dwóch sztuczek i jednego czaru 1. kręgu tej klasy.',
      'Wybrany czar możesz rzucić raz na long rest na 1. kręgu. Atrybut: CHA dla barda, sorcerera i warlocka; WIS dla clerica i druida; INT dla wizarda. Użycie zwykłych slotów podlega zgodności klasy czaru.',
    ],
  },
  'Martial Adept': {
    requires: 'Brak.',
    effects: [
      'Wybierz dwa manewry Battle Mastera. Dostajesz jedną kość przewagi d6, odnawianą przy short lub long rest.',
      'DC manewru wynosi 8 + proficiency bonus + wybrany modyfikator STR albo DEX. Manewr określa swój wyzwalacz i koszt.',
    ],
  },
  'Medium Armor Master': {
    requires: 'Biegłość w średnich pancerzach.',
    effects: [
      'Średni pancerz nie nakłada na Ciebie disadvantage na Stealth.',
      'Przy DEX co najmniej 16 możesz doliczyć do KP ze średniego pancerza maksymalnie +3 z DEX zamiast +2.',
    ],
  },
  Mobile: {
    requires: 'Brak.',
    effects: [
      'Szybkość +10 stóp. W turze z Dash trudny teren nie wymaga dodatkowego ruchu.',
      'Po wykonaniu ataku wręcz przeciw istocie, niezależnie od trafienia, nie prowokujesz od niej ataków okazyjnych do końca swojej tury.',
    ],
  },
  'Moderately Armored': {
    requires: 'Biegłość w lekkich pancerzach.',
    effects: [
      'Siła albo Zręczność +1, maks. 20.',
      'Otrzymujesz biegłość w średnich pancerzach i tarczach.',
    ],
  },
  'Mounted Combatant': {
    requires: 'Brak.',
    effects: [
      'Jadąc na wierzchowcu, masz advantage na ataki wręcz przeciw niejadącym istotom mniejszym od niego. Możesz przekierować na siebie atak wymierzony we wierzchowca.',
      'Gdy wierzchowiec wykonuje DEX save przeciw efektowi z połową obrażeń przy sukcesie, nie otrzymuje ich przy sukcesie, a przy porażce połowę.',
    ],
  },
  Observant: {
    requires: 'Brak.',
    effects: [
      'Inteligencja albo Mądrość +1, maks. 20.',
      'Pasywne Perception i Investigation +5. Możesz odczytywać ruch ust widocznej istoty, jeśli rozumiesz jej język.',
    ],
  },
  'Polearm Master': {
    requires: 'Właściwa broń jest warunkiem użycia korzyści; brak wymogu poziomu.',
    effects: [
      'Po akcji Attack, podczas której atakujesz wyłącznie glaive, halberd, quarterstaff albo spear, możesz za bonus akcję uderzyć drugim końcem: 1d4 bludgeoning i ten sam modyfikator cechy.',
      'Gdy trzymasz glaive, halberd, pike, quarterstaff albo spear, wejście widocznego przeciwnika w zasięg tej broni może wywołać atak okazyjny kosztem reakcji. Wymuszone przesunięcie samo go nie wyzwala. Pike nie daje dodatkowego ataku d4.',
    ],
  },
  Resilient: {
    requires: 'Brak.',
    effects: [
      'Wybierz jedną cechę: +1, maks. 20.',
      'Otrzymujesz biegłość w rzutach obronnych tej cechy. Nie jest to expertise ani bonus do DC Twoich zaklęć.',
    ],
  },
  'Ritual Caster': {
    requires: 'INT albo WIS co najmniej 13.',
    effects: [
      'Wybierz klasę czarującą. Księga zaczyna z dwoma jej rytuałami 1. kręgu; rzucasz je jako rytuały z odpowiednim atrybutem klasy.',
      'Możesz przepisywać znalezione rytuały tej klasy o kręgu nieprzekraczającym połowy Twojego poziomu, zaokrąglonej w górę. Przepisanie kosztuje 2 godziny i 50 gp za krąg.',
    ],
  },
  'Savage Attacker': {
    requires: 'Brak.',
    effects: [
      'Raz na turę, gdy rzucasz obrażenia ataku bronią wręcz, możesz ponownie rzucić kośćmi obrażeń samej broni.',
      'Wybierasz korzystniejszą sumę z dwóch zestawów. Dodatkowe kości cech, jak Sneak Attack czy Divine Smite, nie są kośćmi broni.',
    ],
  },
  Sentinel: {
    requires: 'Brak.',
    effects: [
      'Trafienie atakiem okazyjnym ustawia szybkość celu na 0 do końca jego tury. Disengage nie chroni przed Twoim atakiem okazyjnym przy opuszczaniu zasięgu.',
      'Gdy istota w odległości 5 stóp atakuje kogoś innego niż Ciebie, możesz zareagować atakiem wręcz, jeśli zaatakowany nie ma również Sentinel.',
    ],
  },
  Sharpshooter: {
    requires: 'Brak.',
    effects: [
      'Daleki zasięg broni dystansowej nie nakłada disadvantage; ataki nią ignorują half i three-quarters cover.',
      'Przed atakiem bronią dystansową, w której masz biegłość, możesz wybrać −5 do trafienia i +10 obrażeń.',
    ],
  },
  'Shield Master': {
    requires: 'Trzymanie tarczy jest warunkiem użycia korzyści.',
    effects: [
      'Po akcji Attack możesz za bonus akcję wykonać shove tarczą przeciw istocie do 5 stóp.',
      'Dodajesz premię KP tarczy do DEX save przeciw efektowi wymierzonemu wyłącznie w Ciebie. Gdy udany DEX save daje połowę obrażeń, możesz reakcją zmniejszyć je do zera.',
    ],
  },
  Skilled: {
    requires: 'Brak.',
    effects: [
      'Wybierz dowolną kombinację trzech biegłości umiejętności lub narzędzi.',
      'Ta cecha nie daje expertise. Wybierz nowe biegłości, których postać jeszcze nie ma.',
    ],
  },
  Skulker: {
    requires: 'DEX co najmniej 13.',
    effects: [
      'Możesz ukrywać się, gdy jesteś lekko przesłonięty dla obserwatora.',
      'Pudło bronią dystansową z ukrycia nie ujawnia Twojej pozycji. Słabe światło nie nakłada disadvantage na wzrokowe testy Perception.',
    ],
  },
  'Spell Sniper': {
    requires: 'Możliwość rzucenia co najmniej jednego zaklęcia.',
    effects: [
      'Podwajasz zasięg zaklęć wymagających rzutu ataku; dystansowe ataki zaklęciami ignorują half i three-quarters cover.',
      'Uczysz się jednej sztuczki wymagającej ataku z listy barda, clerica, druida, sorcerera, warlocka albo wizarda. Atrybut zależy od wybranej klasy.',
    ],
  },
  'Tavern Brawler': {
    requires: 'Brak.',
    effects: [
      'Siła albo Kondycja +1, maks. 20. Masz biegłość w improwizowanej broni; nieuzbrojone uderzenie zadaje 1d4 zamiast bazowego 1.',
      'Po trafieniu nieuzbrojonym uderzeniem lub bronią improwizowaną w swojej turze możesz za bonus akcję spróbować grapple tego celu.',
    ],
  },
  Tough: {
    requires: 'Brak.',
    effects: [
      'Maksymalne HP zwiększa się o dwa razy aktualny poziom postaci.',
      'Każdy kolejny poziom dodaje następne +2 maksymalnego HP. Bonus nie zastępuje przyrostu z kości klasy ani CON.',
    ],
  },
  'War Caster': {
    requires: 'Możliwość rzucenia co najmniej jednego zaklęcia.',
    effects: [
      'Advantage na CON save utrzymania koncentracji po obrażeniach. Możesz wykonywać komponenty somatyczne, trzymając broń lub tarczę.',
      'Zamiast ataku okazyjnego możesz rzucić na prowokującą istotę czar o czasie jednej akcji, wymierzony wyłącznie w nią. Pozostałe warunki komponentów nadal obowiązują.',
    ],
  },
  'Weapon Master': {
    requires: 'Brak.',
    effects: [
      'Siła albo Zręczność +1, maks. 20.',
      'Wybierz cztery bronie proste lub bojowe i otrzymaj w nich biegłość. Nie daje to Fighting Style ani dodatkowych ataków.',
    ],
  },
  Crusher: {
    requires: 'Tasha 2020; brak wymogu poziomu.',
    effects: [
      'Siła albo Kondycja +1, maks. 20.',
      'Raz na turę po obuchowym trafieniu możesz przesunąć cel o 5 stóp na wolne miejsce, jeśli nie jest większy od Ciebie o więcej niż jeden rozmiar. Obuchowy krytyk daje advantage na ataki przeciw celowi do początku Twojej następnej tury.',
    ],
  },
};
