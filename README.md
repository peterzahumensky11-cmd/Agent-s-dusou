# Blato

3D motorkárska hra v prehliadači: motokros, enduro, cross country a voľná jazda v lese. Na motorkách aj v autách.

## Spustenie

```
npm start
```

a otvor `http://localhost:8080`. Hra nepotrebuje inštaláciu ani zostavenie, stačí ľubovoľný statický server. Vyžaduje prehliadač s WebGL 2.

## Čo v nej je

- 23 tratí: 12 motokrosových, 6 endurových, 4 cross country a voľná jazda vo Volovských vrchoch
- 24 motoriek desiatich značiek a 3 autá (bugina, pickup, rally)
- poškodenie siedmich častí stroja, rozpis škôd po pretekoch, servis a umývanie vysokotlakom
- osem druhov dielov po štyroch stupňoch, farby a polepy
- výstroj a farby jazdca, štyria mechanici, sponzori, vlastný tím s dvoma jazdcami
- jednotlivé preteky alebo sezóna s bodovaním
- slnko, zlatá hodina, oblačno, hmla a dážď

## Ovládanie

| Klávesnica | Gamepad | Čo robí |
|---|---|---|
| šípky / WASD | RT, LT, ľavá páčka | plyn, brzda, riadenie |
| medzerník / E | pravá páčka dole | váha dozadu |
| Shift / Q | pravá páčka hore | váha dopredu |
| C | Y | kamera |
| R | B | návrat na trať |
| Esc / P | Start | pauza |

Na mobile je vľavo páčka na riadenie a váhu, vpravo plyn a brzda.

## Testy

```
node tests/sim.mjs                    # simulovaný vodič prejde všetky trate
node tests/keys.mjs                   # vodič s hrubými stlačeniami ako na klávesnici
node tests/play.cjs desktop /tmp/x    # celá hra v prehliadači, aj portrait, landscape, auta
```

## Poznámky

Pôdorysy tratí sú vlastné. Podľa skutočných miest je urobený charakter: povrch, prevýšenie a krajina. Názvy značiek a miest patria ich vlastníkom a hra s nimi nie je spojená. Modely strojov, textúry aj zvuky vznikajú priamo v kóde.

Použité: [three.js](https://threejs.org) (MIT), písmo Saira Condensed (OFL). Licencie sú v priečinku `vendor`.
