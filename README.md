# MeccaCalc

**▶ Apri l'app: https://rayuk-creator.github.io/meccalc/**

Calcolatrice scientifica con calcoli e formule di meccanica e meccatronica.
App installabile (PWA), funziona anche senza connessione.

## Contenuto
Riferimento: Manuale di Meccanica Hoepli, con valori controllati sulle norme in vigore
(NTC 2018, EN 1993-1-1, EN 10025-2:2019, UNI EN 10027-1:2016, ISO 898-1, ISO 6506/6507, ISO 281, EN 13906-1).

- **Calcolatrice scientifica** (tasti come una Casio fx-991, con SHIFT per le seconde funzioni): gradi/radianti, trigonometria e inverse, x² x³ xʸ, √ ∛ ˣ√, log in base qualsiasi, 10ˣ, ln, eˣ, %, |x|, n!, nCr, nPr, gradi-primi-secondi, frazioni con il tasto ▭/▭ (disegnate una sopra l'altra, anche miste, risultato come frazione) e S⇔D, notazione ingegneristica (ENG), incognita x (e y) con CALC per calcolare un'espressione a un valore di x e SOLVE per trovare x (anche con il segno ＝), memorie A–D X Y M con STO/RCL e M+/M−, Pol/Rec per scomporre forze e vettori, ANS, cronologia e guida ai tasti dentro l'app.
- **Equazioni**: 2° e 3° grado, sistemi 2×2 e 3×3 (Cramer, con verifica), equazioni fratte (condizioni di esistenza, m.c.m. dei denominatori, equazione intera, soluzioni accettabili o da scartare), equazione qualsiasi con incognita X (una soluzione vicino a un valore o tutte in un intervallo), sempre con i passaggi.
- **Funzioni e grafici**: grafico di f(x) e g(x) con zoom, spostamento e lettura dei valori; campo di esistenza con le condizioni (denominatori, radici, logaritmi, tangente, arcoseno e arcocoseno, potenze), intersezioni con gli assi (anche gli zeri sul bordo del campo di esistenza), segno di f, asintoti verticali, orizzontali e obliqui con i limiti (disegnati tratteggiati sul grafico), massimi e minimi relativi, intersezioni f = g, tabella dei valori.
- **Resistenza dei materiali**: trazione/compressione, taglio, flessione (travi con diagrammi), sezioni, tensioni ammissibili, torsione, carico di punta (Eulero e NTC/EC3), sollecitazioni composte, recipienti in pressione.
- **Tecnologia dei materiali**: prova di trazione, durezze Brinell e Vickers, resilienza Charpy, designazione di acciai e ghise, classi delle viti, proprietà, massa, dilatazione.
- **Meccanica applicata**: cinematica, dinamica, lavoro ed energia, rendimenti, attrito e piano inclinato, leve, momenti d'inerzia, volano.
- **Organi di macchine**: ruote dentate e rotismi, cinghie e catene, filettature metriche, bulloni, coppia sulle viti, linguette, cuscinetti, molle.
- **Tecnologia meccanica**: tornitura, fresatura, foratura (giri, tempi, forze, potenze).
- **Fluidi**: Stevino, Pascal, portata, continuità, Bernoulli, Reynolds, cilindri pneumatici e oleodinamici, pompe.
- **Termodinamica e macchine**: gas perfetti e trasformazioni, calore, cicli Carnot/Otto/Diesel, motori alternativi.
- **Elettrotecnica**: Ohm, potenza, serie/parallelo, partitore, resistività, codice colori, RC, monofase, trifase, motore asincrono, trasformatore.
- **Automazione**: basi numeriche e complemento a 2, tabelle di verità con forma minima.
- **Conversioni** di unità di misura.

Unità interne: N, mm, MPa (N/mm²), N·mm.

## Test
```
node test/test.js
node test/test2.js
node test/test3.js
```
