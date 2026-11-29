# A.R.I.A. — Contesto tecnico del progetto “Qualità aria”

## 1. Scopo del progetto

“Qualità aria” è una Progressive Web App denominata **A.R.I.A. — Analisi e Rappresentazione degli Indicatori Ambientali**. Raccoglie, normalizza e rappresenta dati pubblici relativi a qualità dell’aria, stazioni di monitoraggio, temperature osservate ed eventi arborei comunali.

L’interfaccia principale mantiene tre modalità:

- **Mappa**;
- **Confronto**;
- **Differenza**.

“Alberi” è una fonte dati, non una quarta modalità.

Ultima release preparata durante lo sviluppo descritto in questo documento:

| Componente | Versione |
| --- | --- |
| Applicazione | `1.1.15` |
| Build | `146` |
| Proxy EEA | `0.2.2` |
| Worker ambientale | `0.11.2` |
| Proxy OpenAQ | `0.4.3` |
| Dataset arboreo consolidato | `22` |
| Ultima migrazione D1 prevista | `0014_tree_pruning_type.sql` |

La release frontend `0.7.28` è su `main` al commit `458e3ba`. L'8 novembre 2026 il Worker ambientale è `0.9.14`; il proxy EEA è aggiornato a `0.2.2` e i dati reali sono nuovamente disponibili. Il solo deploy `0.2.1` non risolveva il 403. Nessuna nuova migrazione D1 né rotazione dei secret applicativi. L'autenticazione Cloudflare dell'ambiente è stata configurata e verificata sull'account `f01ba9ed83503fc3833bf1c7f0f5e9e6`, senza esporre le credenziali.

### 1.1.15 — Conteggi per classificazione esplicita

I totali degli eventi documentati ammettono soltanto i tipi `planting` e `decrement`. Gli abbattimenti sommano esclusivamente `decrement`, con quantità nota, stato eseguito e validazione ammessa. Tipi misti, sconosciuti e mancanti sono esclusi; il passaggio manuale da Abbattimento a Potatura e/o abbattimento rimuove la quantità dal totale. Test di regressione dedicati. App **1.1.15 build 146**, nessuna migrazione o modifica Worker.

### 1.1.14 — Tipi di evento arboreo

Tipi disponibili: **Piantumazione**, **Abbattimento**, **Potatura e/o abbattimento**, **Da verificare**. Il nuovo valore interno `pruning_or_decrement` compare anche nelle divisioni amministrative, nelle mappe e nel diario, con icona ambra. Le quantità miste non entrano nei totali degli abbattimenti certi. Gli importatori riconoscono le indicazioni esplicite di potatura e abbattimento; la migrazione 0014 estende il vincolo D1 e riclassifica soltanto i record automatici del calendario con entrambe le indicazioni. Identità, coordinate, divisioni, esclusioni e revisioni manuali sono conservate. App **1.1.14 build 145**, Worker **0.11.2**. Migrazione remota applicata e Worker distribuito il 29 novembre 2026; 339 eventi conservati, 9 riclassificati. Suite di 36 test superata e nuovo tipo verificato nella mappa del browser.

### 1.1.13 — Ordine della pagina Meteo

La pagina Meteo mostra situazione attuale, prossime 24 ore, radar e infine previsioni a sette giorni. Spostato il punto di separazione del contenuto generato, conservando il widget radar e i suoi controlli. App **1.1.13 build 144**, 27 novembre 2026.

### 1.1.12 — Contrasto delle schede orarie

Sfondo e bordo delle sole schede delle prossime 24 ore leggermente più chiari rispetto alla prima enfasi, con luce interna e ombra discrete. App **1.1.12 build 143**, 27 novembre 2026.

### 1.1.11 — Comandi RainViewer visibili

Il widget ufficiale chiude automaticamente i controlli quando `innerWidth < 500`, senza parametro pubblico per disabilitare quel comportamento. `WeatherRadar.frameLayout` mantiene un viewport interno di almeno 500 px e adatta il frame completo alla larghezza del contenitore; `ResizeObserver` segue le variazioni e viene scollegato in `suspend`. Controlli visibili per impostazione iniziale anche in spazi stretti; resta la protezione touch per lo scorrimento della pagina. App **1.1.11 build 142**, 27 novembre 2026.

### 1.1.10 — Schede delle prossime 24 ore

Enfasi discreta sulle sole schede orarie Meteo: superficie neutra più chiara, bordo più leggibile, ombra leggera, orario e temperatura più riconoscibili. Conservati dimensioni e scorrimento orizzontale. App **1.1.10 build 141**, 27 novembre 2026.

### 1.1.9 — Titolo e aggiornamento allineati

Intestazione della dashboard su griglia: titolo e Aggiorna allineati verticalmente nella prima riga, località a tutta larghezza nella seconda. App **1.1.9 build 140**, 27 novembre 2026.

### 1.1.8 — Località in evidenza

La dashboard evidenzia la località di riferimento con icona di posizione, nome in grassetto e coordinate separate. Il riquadro conserva l’intero nome risolto o selezionato e va a capo sugli schermi stretti. App **1.1.8 build 139**, 27 novembre 2026.

### 1.1.7 — Schede del Diario

La lista del Diario passa l’opzione `diary` a `eventHtml`: icona compatta accanto alla categoria, fonte originale a 0,75 rem e pulsante “Consulta…” nel piè di scheda, allineato a destra e adattabile agli schermi stretti. Le sette categorie rimandano alle rispettive sezioni (aria → previsioni). Il pulsante riporta in cima alla pagina; i collegamenti delle fonti rimangono esterni. Le altre liste e i popup conservano la resa compatta precedente. App **1.1.7 build 138**, 27 novembre 2026.

### 1.1.6 — Menu e Diario di tutte le categorie

Menu allineato alla dashboard, con le tre viste aria raggruppate. `js/diary.js` normalizza DPC, MeteoAlarm, previsioni meteo/neve Open-Meteo, sei inquinanti CAMS e poligoni EFFIS; `environment.js` li integra con alberi e terremoti mediante richieste indipendenti, senza perdere le altre fonti in caso di errore. Filtri per tutte le sette categorie, ricerca, periodo e distanza; le voci senza coordinate non diventano punti sulla mappa. Gli avvisi neve regionali sono esplicitamente nazionali, fuori dal filtro di distanza.

La copertura è visibile nel Diario: previsioni solo nei giorni disponibili, bollettini validi, INGV ultimo anno (massimo 500), alberi anno corrente e precedente, EFFIS fino a 500 aree nel riquadro di circa 200 km (distanza dal centro del poligono). Non viene creato un archivio storico delle previsioni; le misure puntuali EEA/OpenAQ rimangono nelle pagine dedicate. App **1.1.6 build 137**; nessuna modifica a Worker o database. Superati 35 test automatici, inclusi tipi di dato, unità, scadenze, avvisi regionali, inquinanti mancanti e ordine del menu. Verificati nel browser i sette filtri categoria, ricerca e caricamento con fonti reali su Roma.

### 1.1.5 — Descrizioni dei collegamenti

Tutti i collegamenti `pageNext` mostrano una breve descrizione della destinazione, massimo dieci parole. Accorciata anche quella di Neve. App **1.1.5 build 136**.

### 1.1.4 — Percorso tra le sezioni

Dashboard: Allerte, Neve, Meteo, Qualità dell’aria, Alberi, Incendi, Terremoti, Diario ambientale. Il componente condiviso `pageNext`, aggiornato da `AppNavigation.sync`, collega il fondo di ogni pagina alla successiva in questa sequenza. Le tre fonti aria rimandano ad Alberi; dashboard e Diario non hanno un collegamento successivo. Conservati hash, cronologia, icone colorate e pulsanti neutri. App **1.1.4 build 135**.

### 1.1.3 — Pulsanti e icona Allerte

Pulsanti delle azioni dashboard e interne uniformati con superfici neutre, inclusi hover e focus; selezione giorni neutra e riconoscibile dal bordo. Le icone mantengono i colori. Nel riepilogo compatto Allerte è presente solo l’icona nel titolo, senza duplicazione nel contenuto. App **1.1.3 build 134**.

### 1.1.2 — Componenti comuni anche negli interni delle pagine

- Corrette le differenze rimaste nei pannelli interni delle Allerte e nelle previsioni della qualità dell’aria: componenti condivisi `ui-panel`, `ui-card`, `ui-badge` e `ui-day-picker`, usati direttamente anche nel markup generato.
- Superfici neutre, bordi, raggi e padding identici per i componenti dello stesso tipo. Rimossi i bordi superiori spessi delle schede di rischio e gli sfondi speciali dei pannelli aria; colori semantici conservati su simboli, valori e badge.
- Eliminato il contenitore decorativo annidato delle previsioni aria e uniformati selezione del giorno, metriche, grafico e fasce orarie. Stessi componenti applicati anche a Meteo, Neve, riepiloghi EEA/OpenAQ, Alberi, eventi e dashboard.

App **1.1.2 build 133**, rilasciata il **26 novembre 2026**, cache PWA aggiornata. Nessuna modifica a fonti, filtri, Worker o database. Superati 34 test automatici. Verifica browser: proprietà calcolate identiche per schede Allerte/aria/Meteo/EEA/OpenAQ, pannelli e selettori Allerte/aria; controllo del cambio giorno e del layout mobile a 390 pixel senza debordamenti.

La verifica del 26 novembre ha individuato la causa residua: alcuni stili interni erano ancora gestiti dalle classi specifiche, e il vecchio selettore `.forecast-periods-card` non copriva i componenti effettivi `.forecast-period-section` / `.forecast-period-card`. I componenti comuni ora sono applicati esplicitamente al markup e verificabili tramite stile calcolato nel browser.

### 1.1.1 — Stile uniforme tra dashboard e pagine

- Tutte le otto schede della dashboard condividono icone, superfici, riquadro interno del riepilogo e area dei pulsanti. I colori di categoria restano riconoscibili; la scheda Allerte conserva i simboli di stato senza un riquadro più marcato delle altre.
- Intestazioni con icone per tutte le pagine, compresi Meteo, EEA, OpenAQ, previsioni aria e Alberi. Bordi, raggi, spaziature e sfondi comuni per riepiloghi, eventi, liste, previsioni, neve e mappe.
- Le Allerte mantengono colori semantici e legenda, con enfasi proporzionata agli altri riepiloghi. Filtri, contenuti, ordine della dashboard e funzionamento delle mappe sono preservati.

App **1.1.1 build 132**, rilasciata il **26 novembre 2026**, cache PWA aggiornata. Nessuna modifica ai Worker o ai database. Superati 34 test automatici; verificati navigazione e intestazioni di tutte le sezioni, dashboard desktop e layout mobile a 390 pixel senza debordamenti.

Lo stile comune è in `css/sections.css`, caricato dopo gli stili delle singole pagine. L’attributo `data-app-page` segue la navigazione e i `data-section` definiscono gli accenti delle schede; le classi di rischio rimangono indipendenti dai colori di categoria.

### 1.1.0 — Allerte più chiare e riconoscibili

- Nella dashboard un simbolo immediato distingue allerta presente, nessuna allerta segnalata e dati non disponibili/incompleti o scaduti. Livello massimo delle giornate coperte, colore, zona e data, con avvisi futuri esplicitamente indicati.
- Pagina Allerte ridisegnata con riepilogo in evidenza, pulsanti per scegliere la giornata, icone SVG per rischio idraulico, temporali e rischio idrogeologico, badge colorati e legenda accessibile anche senza distinguere i colori. Fonte e validità restano visibili.
- Valutazioni mancanti e zone non individuate non diventano un via libera verde; gli avvisi scaduti sono esclusi anche se una cache supera la mezzanotte. Collegamento alla sezione Neve per gli avvisi neve/ghiaccio, separati dal bollettino DPC.

App **1.1.0 build 131**, rilasciata il **26 novembre 2026**, cache PWA aggiornata. Nessuna modifica ai Worker o ai database. Superati 34 test automatici, inclusi livelli, dati incompleti, scadenze, avvisi futuri e selezione della giornata; verificati a video pagina e dashboard con bollettino reale.

### 1.0.6 — Neve e nuova disposizione della dashboard

- Dashboard ordinata: Allerte, Meteo, Neve, Qualità dell’aria, Alberi, Incendi, Terremoti, Diario ambientale. Il pulsante Apri diario è nella scheda dedicata, in fondo; Alberi mantiene soltanto Fonti comunali.
- Nuova pagina Neve con ricerca condivisa, nevicata stimata corrente, neve nelle prossime 24 ore, spessore al suolo e riepilogo giornaliero Open-Meteo. Unità cm/m convertite esplicitamente; valori mancanti distinti dagli zeri.
- Mappa di 18 località montane italiane campione, oltre alla località scelta, con viste corrente/24 ore, elenco cliccabile e spostamento touch a due dita. Copertura campionaria e natura modellistica dichiarate; non è una rete di osservazioni né una mappa continua di tutte le nevicate.
- Avvisi ufficiali italiani neve/ghiaccio MeteoAlarm / EUMETNET, con aree regionali, livello e validità. Feed Atom pubblico senza chiavi, tramite endpoint fisso del Worker; esclusi avvisi scaduti, di test, cancellazioni e altri fenomeni. Feed non aggiornato o non raggiungibile non equivale ad assenza di avvisi. Il rischio valanghe è escluso.
- Worker ambientale 0.11.1: `GET /v1/weather/snow-alerts`, CORS esistente, timeout 12 secondi, limite 2 MB e cache delle risposte valide di 5 minuti. Nessuna migrazione D1 o modifica ai secret. Cache meteo separata per includere i campi neve; cache PWA aggiornata.

App **1.0.6 build 130**, rilasciata il **26 novembre 2026**. Superati 33 test automatici; verificati a video ricerca località, mappa, cambio periodo, popup, dashboard e avvisi ufficiali reali.

Fonti verificate: [Open-Meteo](https://open-meteo.com/en/docs) e [feed ufficiali MeteoAlarm](https://feeds.meteoalarm.org/). Le API EDR MeteoAlarm richiedono un token; l’app usa il feed Atom pubblico italiano. Avvisi mostrati a livello nazionale, senza attribuirli automaticamente al comune selezionato. La pagina Neve funziona anche senza consenso GPS, con punti campione e avvisi nazionali.

### 1.0.5 — Spiegazione degli archivi arborei senza eventi

- Nella lista Alberi, un messaggio distingue i bilanci aggregati senza indirizzi dai periodi senza dati raccolti, spiegando perché mancano eventi e icone sulla mappa.
- L’avviso compare anche quando è presente la nota di sincronizzazione; un aggiornamento non raggiungibile viene segnalato separatamente. I bilanci disponibili restano visibili.

App **1.0.5 build 129**, rilasciata il **24 novembre 2026**, cache PWA aggiornata.

### 1.0.4 — Meteo subito riconoscibile nella dashboard

- Stato del tempo in primo piano con icona coerente con le condizioni (sole, nuvole, pioggia, neve, temporali o notte); temperatura sotto, con font da 1,1 rem.
- Alberi mostra solo l’evento più recente nei filtri della dashboard. Allerte conserva un unico riepilogo; gli approfondimenti restano nelle pagine dedicate.

App **1.0.4 build 128**, rilasciata il **23 novembre 2026**, cache PWA aggiornata. Verifica a video con condizioni reali e singolo evento arboreo; superati tutti i 31 test automatici.

### 1.0.3 — Ricerca località a tutta larghezza

- Rimosso il collegamento Dashboard accanto al pulsante Menu: il ritorno resta disponibile nella prima voce del menu.
- Corretta la griglia dei filtri dopo la rimozione della select della fonte: il campo condiviso di ricerca occupa l'intera riga, anziché la vecchia colonna stretta. A desktop il campo poteva ridursi a circa 30 pixel e nascondere il testo digitato.
- Verificata a video la digitazione in Dashboard, Allerte, Terremoti, Incendi, Meteo e Diario, con suggerimenti e selezione della località; prova mobile a 390 pixel con campo largo 340 pixel.

App **1.0.3 build 127**, rilasciata il **23 novembre 2026**, cache PWA aggiornata. Superate tutte le 31 suite automatiche; nessuna modifica a Worker o database.

### 1.0.2 — Menu di navigazione sotto il logo

- Conservato il logo originale, con una barra di navigazione su una riga dedicata dentro `header.topbar`: menu a tendina con icone a sinistra e collegamento diretto Dashboard.
- La scelta della pagina avviene dal menu; il selettore della fonte non è più mostrato nei filtri. La select interna rimane nascosta per compatibilità con i moduli esistenti.
- Collegamenti diretti tramite hash, cronologia Indietro/Avanti e stato della pagina corrente. Chiusura del menu con Escape, clic esterno o selezione; collegamenti accessibili da tastiera.
- Le icone colorate delle sei schede della dashboard sono preservate. Gli stili delle icone del menu sono limitati alla barra di navigazione.
- Filtri e impostazioni per fonte continuano a essere gestiti dal cambio pagina esistente; nessuna nuova persistenza delle coordinate.

App **1.0.2 build 126**, cache PWA aggiornata; nessuna modifica a Worker o database. Verifiche: 31 suite automatiche, menu e tastiera, link diretti, cronologia senza voci duplicate e prove browser desktop/mobile, ritorno alla dashboard e icone colorate.

### 1.0.1 — Ultimi eventi, magnitudo e icone del riepilogo

- Magnitudo evidenziata in un riquadro nelle schede sismiche, nel diario e nei popup, con tipo di magnitudo e valori zero preservati.
- In Terremoti, scheda indipendente dalla località per l'ultimo evento del catalogo INGV (`orderby=time`, `limit=1`, nessun filtro geografico). Disponibile anche quando la geolocalizzazione è negata o non impostata.
- In Incendi, ultima area bruciata rilevata nel catalogo EFFIS via WFS, ordinata per `FIREDATE` decrescente, senza bounding box locale. Mostra luogo, superficie e data della fonte; non è presentata come incendio ancora attivo. Il fuso delle date EFFIS prive di offset non viene inventato.
- Clic o attivazione da tastiera del titolo centrano la mappa sull'evento; per EFFIS viene evidenziato il perimetro. Anche gli eventi degli elenchi locali sono selezionabili. La scelta non modifica la località condivisa né i filtri locali.
- Sei icone SVG decorative, con colori coerenti, nelle schede di Intorno a me. Nessuna nuova dipendenza o richiesta esterna per le icone.
- Cache in memoria degli ultimi eventi di 60 secondi, richieste simultanee condivise e aggiornamento manuale; errori del catalogo generale distinti dall'assenza di eventi locali.

App **1.0.1 build 125**, cache PWA aggiornata. Nessuna modifica a Worker, secret o database. Verifiche: 30 suite, query senza vincoli geografici, parser WFS, geometrie, magnitudo zero, escaping, centramento della mappa e prove browser con geolocalizzazione non concessa.

### 1.0.0 — Intorno a me e diario ambientale

Nuova schermata iniziale **Intorno a me**, con geolocalizzazione o ricerca città/CAP, senza ripiego su Roma. Riepiloga meteo, previsioni aria, eventi arborei documentati, disponibilità delle allerte e terremoti recenti. La località resta condivisa tra riepilogo, meteo, diario, allerte, terremoti e incendi; le viste EEA/OpenAQ/previsioni ricevono il punto selezionato. La scelta manuale di una città in queste viste aggiorna il riferimento comune. La località vive in memoria nella pagina, senza persistenza delle coordinate. Alberi conserva il proprio catalogo di comuni coperti.

**Diario ambientale**: elenco e mappa di eventi arborei e terremoti, con ricerca testuale, categoria, periodo (7/30/365 giorni fa, inclusi interventi futuri) e distanza (10/50/100/200 km). Fonte e collegamento originale per evento; programmato/eseguito/da verificare distinti. Gli eventi senza posizione o data non entrano nella mappa. Confini di copertura espliciti: raccolte comunali di Roma e Guidonia Montecelio, non censimento completo. Riutilizza `TreeStats.rows` per anno precedente e corrente, comprese divisioni, correzioni ed esclusioni già gestite dal servizio. Il termine dei lavori può estendersi nell'anno successivo.

Voci dedicate e separate:

- **Allerte**: bollettino ufficiale Protezione Civile dal [repository pubblico DPC](https://github.com/pcm-dpc/DPC-Bollettini-Criticita-Idrogeologica-Idraulica). Risoluzione dell'ultima pubblicazione tramite commit, lettura di metadati e GeoJSON coerenti con quel commit, individuazione della zona alle coordinate selezionate (poligoni, multipoligoni e buchi). Mostra validità e rischi idraulico, temporali e idrogeologico; un bollettino scaduto o una zona non trovata non significano assenza di allerta. Collegamento al bollettino nazionale e richiamo agli aggiornamenti regionali/comunali.
- **Terremoti**: [catalogo FDSN INGV](https://webservices.ingv.it/fdsnws/event/1/), eventi registrati con ora locale, magnitudo/tipo, profondità in km, epicentro e distanza. Richiesta entro 200 km nell'ultimo anno, massimo 500 eventi più recenti; raggiungimento del limite segnalato, nessuna pretesa di completezza e nessuna previsione sismica. Parametri temporali UTC senza suffisso, come richiesto dal servizio. Filtri iniziali: 7 giorni e 100 km.
- **Incendi**: mappa delle aree bruciate EFFIS degli ultimi 1/7/30 giorni tramite [WMS ufficiale](https://forest-fire.emergency.copernicus.eu/downloads-instructions), livelli `modis.ba.today/week/month`, con attribuzione Copernicus EFFIS / Commissione Europea JRC. Il portale EFFIS vieta l'iframe da domini esterni, quindi non viene incorporato. Collegamento al visualizzatore completo, centrato sulla località, per punti caldi e pericolo previsto. Assenza di poligoni non equivale ad assenza di incendi. Nessuna importazione automatica di eventi incendi nel diario; le allerte restano bollettini consultabili nella propria sezione.

Riepilogo aria esplicitamente modellistico (CAMS / Open-Meteo), distinto dalle misure di stazione. Richieste indipendenti con esiti parziali dichiarati, cache in memoria di 15 minuti, richieste simultanee condivise, timeout, risposte obsolete ignorate dopo cambio vista/località. La cache PWA esclude i nuovi servizi dinamici. Le mappe nuove usano gesti cooperativi MapLibre (due dita su touch). Nessuna notifica o preferito introdotti in questa release.

App **1.0.0 build 124**, Worker ambientale **0.11.0**, nessuna migrazione, secret o nuovo deploy Worker. Verifiche: 30 suite automatiche superate; parser INGV, date, distanza, filtri, geometrie e bollettini scaduti; browser con dati reali su Guidonia e Milano, allerta locale, terremoti, ricerca nel diario, mappa EFFIS e passaggio della località verso EEA. Layout a 390 px senza overflow orizzontale. Geolocalizzazione del dispositivo non concessa dall'agente: percorsi con consenso/rifiuto coperti dalle fixture già presenti.

### 0.8.10 — Rimozione della fonte ARPA Lazio

Rimossa la fonte autonoma ARPA Lazio: opzione nel menu, selezione del comune, valutazioni annuali, grafico storico, parser CSV/XLSX, cache e stili dedicati. Rimossa anche la dipendenza SheetJS, usata soltanto per quei file. Restano Meteo, EEA, OpenAQ, previsioni della qualità dell'aria e alberi, con i rispettivi confronti e filtri.

I confini ISTAT condivisi con gli alberi restano disponibili tramite funzioni comunali generiche. Le stazioni fisiche ARPA usate dal servizio temperature per EEA restano una provenienza dei dati, non una fonte selezionabile; nessuna modifica ai Worker o al database.

App **0.8.10 build 123**, cache PWA aggiornata. Superate le 29 suite rimaste; eliminato il test del parser ARPA rimosso, aggiornati i test di cambio fonte e render OpenAQ.

### 0.8.9 — Radar senza testi ridondanti

Rimossi la spiegazione permanente sotto il radar e il collegamento esterno duplicato: restano il marchio e il link RainViewer nel widget. Il messaggio di caricamento scompare al caricamento dell'iframe; eventuali errori invitano a usare Ricarica radar.

App **0.8.9 build 122**, cache PWA aggiornata. Suite completa: 30 test superati. Worker e database invariati.

### 0.8.8 — Ricerca meteo senza azioni duplicate

Rimosso il pulsante Cerca: i suggerimenti compaiono automaticamente digitando e la scelta della località aggiorna meteo e radar. Invio continua ad anticipare la ricerca mentre si digita, ma non rilancia il geocoding del nome completo di una località già selezionata (causa del falso messaggio “località non trovata”, anche dopo la selezione di un CAP). Eliminata la riga duplicata “Previsioni per…” sotto la ricerca; la località resta visibile nella scheda meteo.

App **0.8.8 build 121**, cache PWA aggiornata; Worker e database invariati. Verifica: suite completa e regressione selezione CAP seguita da Invio, senza nuova richiesta di ricerca.

### 0.8.7 — Widget ufficiale RainViewer e ricerca CAP italiani

Il radar usa ora il widget ufficiale offerto dal comando **Incorpora** di [RainViewer](https://www.rainviewer.com/it/weather-radar-map-live.html), con tema scuro e centratura sulla località scelta. Animazione, timeline, zoom e funzioni interne sono gestiti direttamente da RainViewer; i controlli esterni consentono di ricentrare, ricaricare e aprire il radar in una nuova scheda. Disponibilità e funzioni dipendono dal servizio. Sostituito il precedente renderer delle immagini radar: le limitazioni dell'API pubblica descritte nella release 0.8.6 non definiscono le funzioni del widget.

Su dispositivi touch la mappa parte protetta dal pulsante **Attiva radar**, per consentire lo scorrimento della pagina; **Blocca interazione** ripristina la protezione. I gesti dentro l'iframe dipendono da RainViewer: non è possibile imporre dall'app lo spostamento con due dita. Il widget viene rimosso quando si cambia fonte o si nasconde la pagina e ripristinato al ritorno. Spostare il radar non cambia la località delle previsioni.

Corretta la ricerca di CAP come `00012`, assenti nella risposta del geocoding Open-Meteo: i CAP italiani completi sono cercati in un catalogo GeoNames locale, preservando gli zeri iniziali e mostrando tutte le località associate. `00012` propone anche Guidonia Montecelio. CAP sconosciuti e codici incompleti hanno messaggi espliciti; la ricerca mondiale per nome continua a usare Open-Meteo. Le coordinate dei CAP sono punti di riferimento delle località, non indirizzi precisi.

Catalogo: 4.736 CAP e 18.415 località, [GeoNames IT.zip](https://download.geonames.org/export/zip/IT.zip), CC BY 4.0, acquisito il 22 novembre 2026. File di circa 1 MB caricato solo alla prima ricerca CAP, non nel precaricamento PWA. Rigenerazione: scaricare IT.zip e usare `python3 tools/build_postal_codes.py /percorso/IT.zip --date YYYY-MM-DD`. Attribuzione visibile nell'app.

App **0.8.7 build 120**, cache PWA aggiornata. Nessuna modifica a Worker, database o secret. Verifiche: 30 test automatici superati, ricerca e selezione di `00012` nel browser e caricamento effettivo del widget ufficiale.

### 0.8.6 — Radar meteo, ricerca località e avvio geolocalizzato

La pagina Meteo ora usa lo stesso stile cartografico delle altre fonti: condizioni attuali, mappa radar centrale e previsioni orarie/giornaliere sotto. Rimossa la sezione “Località della previsione”; nome della località e coordinate restano compatti accanto al meteo. Il selettore limitato alle città italiane è sostituito da ricerca mondiale di città, paesi e CAP tramite Open-Meteo / GeoNames, con risultati distinti per provincia/regione/Paese, attesa di 450 ms, cancellazione delle richieste precedenti e gestione accessibile degli esiti.

All'apertura Meteo richiede la geolocalizzazione, condividendo le richieste concorrenti di inizializzazione. Se il consenso manca o la posizione non è disponibile, invita a cercare una località e **non usa Roma come ripiego**. Il pulsante Geolocalizza permette di tornare alla posizione corrente. La località cercata resta indipendente dalle selezioni delle altre fonti; spostare il radar non cambia il luogo della previsione.

Radar gratuito **RainViewer Weather Maps API**, senza chiave, per uso personale/educativo e piccoli progetti comunitari. Attribuzione visibile. L'API corrente fornisce le ultime 2 ore di immagini a intervalli di 10 minuti; dal 2026 non offre nowcast futuro né satellite IR. Palette Universal Blue, zoom nativo massimo 7 (ingrandimento cartografico ulteriore senza inventare dettaglio radar). Comandi: riproduci/pausa, precedente/successivo, timeline da tastiera, opacità, maschera delle aree senza copertura, aggiornamento, ricentramento, zoom e schermo intero. Su mobile spostamento con due dita. Ora del frame nel fuso della località cercata, UTC esplicito quando il fuso non è ancora noto; dati non recenti segnalati.

Metadati radar in cache per 5 minuti; immagini in memoria con limite di 128 elementi e coda di richieste distanziate di 800 ms per pagina (meno di 80 nuove richieste/minuto), per rispettare il limite prudenziale di 100/IP/minuto indicato nella documentazione di transizione. Animazione senza precaricamento di tutte le immagini, attesa del caricamento del frame, arresto quando si cambia fonte o si nasconde la pagina. Copertura scura distinta da assenza di precipitazioni. Errori radar non bloccano le previsioni e viceversa. Nessuna garanzia di disponibilità del servizio gratuito.

Riferimenti: https://www.rainviewer.com/api/weather-maps-api.html, https://www.rainviewer.com/api/transition-faq.html, https://www.rainviewer.com/api.html e https://open-meteo.com/en/docs/geocoding-api.

App **0.8.6 build 119**, cache PWA aggiornata; nessun nuovo Worker, database, account o secret. Verifiche: 30 test superati, API reali RainViewer e ricerca Guidonia, controlli radar nel browser e layout a 390 px senza overflow. Geolocalizzazione verificata con fixture controllate nei test; nessun consenso di posizione del dispositivo concesso automaticamente dall'agente.

### 0.8.5 — Posizione meteo riconoscibile e provenienza

Con Geolocalizza, la scheda meteo mostra località/comune/regione/Paese quando identificabili, coordinate effettivamente richieste al servizio, accuratezza dichiarata dal dispositivo, istante di acquisizione e link di verifica su OpenStreetMap. Il nome viene ricavato via BigDataCloud dal browser, solo dalle coordinate appena ottenute con consenso; nessuna chiamata per le città del catalogo, nessuna localizzazione automatica tramite IP. Cache in memoria per 15 minuti, richieste simultanee condivise e timeout. Attribuzione e link privacy visibili: il servizio usa i segnali coordinate/IP per migliorare la propria geolocalizzazione (documentazione: https://www.bigdatacloud.com/docs/free-api/free-reverse-geocode-to-city-api).

La provenienza meteo distingue il punto richiesto dal punto della griglia restituito da Open-Meteo, con distanza e quota di riferimento della previsione. Esplicitata la selezione automatica Best Match: non si attribuiscono dati a stazioni o a un modello specifico non identificato nella risposta. Se mancano metadati, vengono indicati come non disponibili. Le coordinate e la fonte sono visibili anche per le città scelte manualmente.

Un errore nel riconoscimento del nome non blocca il meteo e non sostituisce le coordinate con Roma o con quelle della griglia: mostra un avviso e mantiene il link mappa. Risposte IP o coordinate non coerenti vengono ignorate. App **0.8.5 build 118**, cache PWA aggiornata; nessuna modifica a Worker, database o secret. Test: suite completa (29 test), località/coordinate/griglia distinte, null e coordinate zero, escaping, cache, richieste condivise e guasto del servizio nomi senza perdita del meteo.

### 0.8.4 — Meteo come fonte iniziale

Nuova fonte iniziale **Meteo · Open-Meteo**, con Roma selezionata, città italiane e opzione Geolocalizza su richiesta. Mostra condizioni attuali stimate dal modello, temperatura percepita, umidità, vento e precipitazioni, prossime 24 ore e previsione a 7 giorni con minime/massime, pioggia e vento. Orari nel fuso della località e condizioni meteorologiche tradotte in italiano. Nessun anno o filtro inquinante nella schermata meteo; le altre fonti restano disponibili con le proprie selezioni.

API ufficiale `https://api.open-meteo.com/v1/forecast`, senza chiave, `timezone=auto`, unità °C/km/h/mm. Piano gratuito destinato a uso non commerciale: la sola gratuità dell'app non basta in presenza di pubblicità/monetizzazione. Attribuzione Open-Meteo e CC BY 4.0 visibile. Documentazione e condizioni: https://open-meteo.com/en/docs e https://open-meteo.com/en/terms.

Cache per coordinate di 15 minuti in memoria e localStorage, riuso delle richieste simultanee, timeout e pulsante Riprova. Nessun dato meteo inventato o fallback silenzioso su risposte scadute; valori null mostrati come sconosciuti. Richieste obsolete ignorate dopo cambio città/fonte. Geolocalizzazione attivata solo scegliendo Geolocalizza, senza richieste automatiche di permesso all'avvio. Il caricamento meteo non attende che le mappe siano pronte.

App **0.8.4 build 117**, cache PWA aggiornata; Worker, secret e database invariati. Verifiche: suite automatica (29 test), risposta API reale, browser con Roma/Milano e passaggio alle previsioni aria, layout mobile 390 px senza overflow, 24 schede orarie e 7 giornaliere.

### Calendari municipali 0.8.3 / Worker 0.11.0

La verifica del 21 novembre 2026 ha confermato che mancava la fonte `INF1520290`: 15 pagine municipali, `pagina=2..16`. Rilevati 13 interventi ancora nel periodo previsto (non 13 nuove date di inizio future), comprese piantumazioni fino al 31 marzo 2027. L'intervallo invertito di via Salaria viene scartato e diagnosticato; la fine 28 novembre 2027 di via Petrolini resta quella pubblicata, senza correzioni arbitrarie. Potature e messe in sicurezza generiche escluse, potatura e/o abbattimento con tipo sconosciuto. Quantità non indicate restano null.

Migrazione 0013: `event_end_date`, `source_kind`, `calendar_url` e registro separato `tree_calendar_sync_runs`. Identità stabile per municipio/atto/indirizzo, indipendente dall'ordine delle righe e dalle proroghe. Sincronizzazione separata alle 03:10 UTC: 15 richieste HTML, scritture D1 in batch, nessuna geocodifica nella stessa invocazione. Esclusioni e correzioni manuali preservate; calendari e record manuali non passano nel parser di avvisi. Aggiunto il feed dipartimentale Ambiente agli avvisi recenti e alla scansione paginata.

API e frontend espongono l'intervallo, lo mantengono negli anni sovrapposti e non usano più la pubblicazione come data lavori in assenza di indicazioni. Per i vecchi record automatici con data uguale alla pubblicazione, rivalutazione dell'estratto alla lettura, senza cambiare le date manuali. Nell'editor, fine lavori modificabile anche per ogni figlio della divisione; fonte calendario conservata dal server. Interventi programmati esclusi dai totali eseguiti, indirizzi generici senza coordinate inventate. 22 file di test superati, migrazioni SQLite reali, casi di intervalli, proroghe, date invalide, potature escluse, autenticazione, divisione e preservazione delle revisioni. App 0.8.3 build 116, Worker 0.11.0.


Distribuzione verificata il 21 novembre 2026: migrazione 0013 applicata, Worker 0.11.0 online e prima importazione dei 15 calendari completata senza errori. API pubblica: 305 eventi Roma 2026, di cui 13 da calendario ancora nel periodo programmato; i due figli manuali di `IDS1677374` restano separati con un abbattimento ciascuno. L'importazione iniziale usa gli stessi upsert del Worker su HTML ufficiali appena verificati, senza leggere secret. La geocodifica prosegue con il cron dedicato.

### Divisione eventi incompleti 0.8.2 / Worker 0.10.1

Caso pubblico `IDS1677374`, letto in sola lettura: titolo relativo a piazza San Saturnino / via Avigliana ma `locationName` vuoto e `locations: []`. Il server validava l'originale incompleto prima delle nuove parti e rispondeva 400, senza scritture. Ora i record esistenti non devono superare la validazione del risultato corretto: gli indirizzi sono obbligatori nei figli della divisione e negli eventi aggiornati. Anche rimozione e importazione da catalogo gestiscono originali senza località, senza inventarne.

Il frontend controlla le località delle parti prima dell'invio e mostra gli errori accanto ai pulsanti; il server indica il numero della parte non valida. Campi conservati sugli errori. Test locale dello stesso caso con due abbattimenti da una unità, fonte comune e transazione atomica; regressioni per modifica, rimozione, snapshot locale e parti invalide. Tutti i 21 file di test superati. App 0.8.2 build 115, cache PWA aggiornata, Worker 0.10.1 da distribuire. Nessuna nuova migrazione rispetto a 0012 e nessuna modifica ai secret; nessuna scrittura su D1 remoto durante lo sviluppo.

### Ricerca amministrativa 0.8.1

Campo “Cerca negli eventi” nell'editor amministratore, con filtro locale immediato per titolo, località, municipio, fonte, descrizione, data, quantità e tipo. Tutte le parole devono corrispondere; maiuscole e accenti sono ignorati. Conteggio accessibile e messaggio per risultati vuoti. Il filtro nasconde le schede senza ricrearle, conservando le modifiche non salvate. Si azzera alla riapertura del pannello e si riapplica al ricaricamento dell'elenco. App 0.8.1 build 114, cache PWA aggiornata; nessun nuovo deploy Worker o migrazione rispetto a 0.8.0.

### Amministrazione Alberi 0.8.0 / Worker 0.10.0

Nuovo accesso agli eventi per Comune e anno dal pannello amministrativo, senza richiedere una segnalazione: quantità e tipo modificabili (piantumazione verde, abbattimento rosso), divisione in interventi separati e rimozione permanente dalla pubblicazione. Ogni figlio può avere quantità, tipo, stato, data e indirizzi propri; fonte URL e pubblicazione restano comuni e sono imposti dal server. L'originale suddiviso è escluso nella stessa transazione degli inserimenti, non conteggiato insieme ai figli. Per assegnare quantità diverse a luoghi diversi si creano interventi distinti; non viene ripartita una quantità complessiva automaticamente.

Le esclusioni sono tombstone `manual_rejected`, preservate dagli aggiornamenti e dalla fusione col catalogo locale. Il crawler non reintroduce la stessa chiave né nuove chiavi automatiche di una fonte con esclusioni/divisioni; altri record già presenti restano distinti. Nuova cronologia `tree_admin_audit`, legame `parent_source_key`, protezione da salvataggi concorrenti o divisioni ripetute. Nessuna password nel frontend o conservata dopo l'operazione; per ogni decisione resta richiesta la password amministratore.

Necessaria **migrazione `0012_tree_admin_event_split.sql` prima del deploy del Worker 0.10.0**. App 0.8.0 build 113 e cache PWA aggiornata. Deploy e migrazione remoti non eseguiti nello sviluppo. Procedure nel [README del Worker](../cloudflare/temperature-proxy/README.md); secret, EEA e OpenAQ invariati.

Verifiche: 21 file di test superati, SQLite con tutte le migrazioni e rollback simulato, API con/senza autenticazione, limiti di divisione/geocodifica e regressioni di fusione. Collaudo browser locale su Worker e database in memoria: 5 piantumazioni e 2 abbattimenti, stessa fonte, due coordinate distinte, successiva modifica quantità e rimozione; nessun overflow a 390 px. Conferme native e geocoder simulati nel browser, senza operazioni sul database pubblico. Dry-run Wrangler 4.166.0 riuscito con binding esistenti. Le note seguenti sono storiche.

### Barre Alberi 0.7.32

La griglia `tree-compare` riservava solo 74 px alle etichette (68 su mobile), che debordavano sotto le barre. Ora la colonna desktop arriva a 11 rem, con ritorno a capo; fino a 480 px la griglia usa una sola colonna, con ogni etichetta sopra la relativa barra. App 0.7.32 build 112 e cache PWA/CSS aggiornata. Verifica browser con markup rappresentativo e CSS reali a 320, 390 e 1000 px: nessuna sovrapposizione o overflow orizzontale. Tutti i 19 file di test superati. Valori e proporzioni invariati; nessun deploy Worker o migrazione.

### Mappe mobile 0.7.31

MapLibre GL JS 5.24.0: `cooperativeGestures` attivo quando `matchMedia('(pointer: coarse)')` corrisponde. Vale per le tre mappe principali e la mappa segnalazioni, con messaggio italiano. Il contenitore del confronto consente il pan della pagina; `touch-action:none` è limitato al divisore. Desktop invariato. App 0.7.31 build 111, cache PWA/CSS aggiornata, nessun deploy Worker o migrazione. Comportamento nativo verificato nel [sorgente della versione usata](https://github.com/maplibre/maplibre-gl-js/blob/v5.24.0/src/ui/handler/cooperative_gestures.ts). Suite automatica superata; prova tattile su dispositivo fisico ancora da verificare.

### OpenAQ 0.7.30 — campo Periodo durante il caricamento

Il render condiviso mostrava `singleYearField` prima di attendere i dati; il wrapper OpenAQ lo nascondeva soltanto dopo la richiesta. La condizione iniziale ora esclude OpenAQ e la correzione tardiva è rimossa. App 0.7.30 build 110, cache PWA aggiornata. Regressione verificata con richieste sospese, riuscite e fallite; campo anno ancora visibile in EEA/ARPA e modalità temperatura/alberi. Nessuna modifica ai Worker, database o secret.

### OpenAQ 0.7.29 / proxy 0.4.3 — 21 novembre 2026

Stato iniziale verificato: checkout `main` e `origin/main` entrambi a `357f490`; app 0.7.28 build 108, EEA 0.2.2, temperature/alberi 0.9.14, OpenAQ 0.4.2. Versioni pubbliche verificate via HTTP: frontend 0.7.28 build 108 e proxy OpenAQ 0.4.2 configurato. Modifiche locali estranee preservate ed escluse dal commit.

Il catalogo ufficiale OpenAQ distingue ID per unità: NO₂ 5/7/15, CO 4/8/102, SO₂ 6/9/101 e O₃ 3/10/32 rispettivamente in µg/m³/ppm/ppb; PM10 1, PM2.5 2. Prima il proxy interrogava e filtrava soltanto gli ID ppm dei gas. Ora discovery e selezione dei sensori della vista includono tutte e tre le varianti, con normalizzazione a µg/m³ e nuove chiavi cache. Fonte e limiti della verifica nel [README OpenAQ](../cloudflare/openaq-proxy/README.md#catalogo-parametri--correzione-043).

Ripristinata la select città come EEA con `Geolocalizza` iniziale; scelta ricordata per fonte, centratura sulla città e ricerca stazioni al cambio. Una risposta geografica tardiva non sovrascrive una città scelta nel frattempo. Primo ingresso, cambio fonte e cambi di periodo mantengono i vincoli già esistenti.

Suite completa di 18 file superata, inclusi test per tutti gli inquinanti nei quattro periodi, conversioni e concorrenza città/geolocalizzazione. Verifiche con upstream simulato: disponibilità reale dei gas e deploy 0.4.3 ancora da verificare. Richiesto deploy del solo proxy OpenAQ, nessuna migrazione o modifica ai secret; EEA, Worker ambientale e dataset invariati. Le note storiche seguenti descrivono release precedenti.

### Correzione verificata in produzione — EEA 0.2.2

Il gateway Discodata rifiutava anche le POST del Worker prive di identificazione esplicita del client. Serializzare il multipart a dimensione nota non ha risolto il blocco. Aggiungendo lo User-Agent veritiero `QualitaAria/0.2.2 (+https://fabzip.github.io/qualita-aria/)` le richieste sono riuscite; la prova successiva, rimosso il buffering e su un bounding box non in cache, conferma che è sufficiente il normale POST FormData con identificazione A.R.I.A. Non sono stati cambiati query, autorizzazioni EEA o credenziali, né impersonati altri client.

Il Worker 0.2.2 è in produzione (versione Cloudflare `5f8b558a-0bb9-4d36-baa8-0a4f8355ef93`). Metadati nell'area Guidonia/Cavaliere: 15 righe ricevute, due stazioni PM2.5 selezionate; catalogo UTD: 334 file nazionali, due nell'area. Il test Chromium usa i moduli frontend reali `eea-proxy.js`/`eea-utd.js`, le librerie Parquet reali e risposte remote effettive del Worker tramite adattatore HTTP curl con Origin localhost; non equivale a un collaudo dell'intera cartografia di GitHub Pages. Primo caricamento e reload: 16 richieste tutte 200, due Parquet con 606 righe e 580 osservazioni accettate; GUIDONIA 10 µg/m³ e TENUTA DEL CAVALIERE 9 µg/m³, ultime medie giornaliere del 7 novembre 2026. Nessun file in errore. Frontend e dataset invariati; suite completa di 24 test superata, con regressioni per User-Agent, diagnostica limitata e propagazione dello stato upstream a UTD. Gli endpoint annuali 2024/2025 rispondono 200 con risultati realmente vuoti per questo filtro (confermato dalla query diretta, senza errori SQL): ciò non è un errore HTTP e non viene sostituito da dati inventati.

### Diagnosi iniziale Discodata POST 0.7.28 / EEA 0.2.1 (superata da 0.2.2)

L'8 novembre è stato riprodotto il 403 reale dal gateway `Microsoft-Azure-Application-Gateway/v2` di Discodata sulle query GET. Il proxy EEA restituisce di conseguenza 502 sia sui metadati sia sui file UTD; il fallback diretto del browser fallisce a sua volta con 403. La stessa query metadati per l'area Guidonia/Cavaliere tramite POST multipart, come il client ufficiale Discodata, risponde 200 con 15 righe, senza autenticazione.

`discodataPages` nel proxy EEA e `fetchDiscodataPages` nel browser ora usano FormData con `query`, `p`, `nrOfHits`, lasciando al client HTTP la boundary multipart. Restano invariati filtri, paginazione, cache ed endpoint GET del Worker. Nessun token EEA è richiesto; `TREE_ADMIN_TOKEN` riguarda solo gli alberi e le credenziali Cloudflare solo l'amministrazione/deploy. La cache PWA è aggiornata. Sono necessari push frontend e deploy del solo proxy EEA `0.2.1` con `npx wrangler@latest deploy --config ./wrangler.jsonc` dalla sua cartella.

Verifiche del codice: suite completa (18 file, 23 test), Chromium con upstream simulato per multipart/CORS, dry-run Wrangler 4.158.0 riuscito. I due helper modificati, eseguiti con adattatore HTTP curl verso EEA reale, ricevono entrambi 15 righe senza troncamento. Una POST reale con Origin GitHub Pages non espone `Access-Control-Allow-Origin`: il successo HTTP non garantisce il fallback cross-origin nel browser.

Verifica storica dopo il primo deploy: Wrangler 4.158.0 aveva distribuito `qualita-aria-eea`, versione Cloudflare `8ba98c2e-e606-4dbb-ac4f-e7bf3f1c30f7`; `/health` restituiva 200 e `0.2.1`, ma metadati e file UTD davano ancora 502 con `Discodata HTTP 403 · pagina 1`. Il confronto POST da curl riceveva 200. La diagnosi successiva e la correzione effettiva sono documentate nella sezione EEA 0.2.2 sopra: il problema non era un token e il cambio di metodo da solo era insufficiente.

### Avvisi misti e revisione completa 0.7.27 / Worker 0.9.14

Caso reale verificato: [avviso XIV Municipio, IDS1658896](https://www.comune.roma.it/web/it/informazione-di-servizio.page?contentId=IDS1658896), pubblicato il 20 ottobre, con abbattimenti entro il 30 ottobre e 19 piantumazioni in via Bitossi. L'endpoint Roma conteneva 256 eventi e nessuno con data futura; questa pagina era assente perché la classificazione globale dei due tipi restituiva `unknown` e la scartava. L'ultimo sync del 24 ottobre alle 03:00 UTC risultava completato senza errori: uno scarto del parser non veniva contato come errore di rete. Gli archivi ufficiali Guidonia restituivano HTTP 503, quindi non sono stati verificati integralmente.

Il parser nuovo legge l'articolo e separa blocchi omogenei, conservando località multiple, quantità esplicite e date proprie. La fixture `tests/fixtures/tree-mixed-xiv.html` riproduce il contenuto rilevante della pagina reale. Il gruppo abbattimenti ha tre località e quantità complessiva sconosciuta (una voce non è numerata); quello piantumazioni ha 19 e nessuna data lavori esplicita. I blocchi ambigui restano visibili come da verificare. Le chiavi dei gruppi aggiuntivi usano il tipo anziché un semplice ordine, con preservazione delle revisioni manuali. Pubblicazione e scadenza sono distinte e non si inventa una data comune a tutti i tipi.

Ogni evento localizzato offre anche `Segnala dati evento`. Ogni segnalazione, anche di posizione, apre all'amministratore tutti i campi dell'intervento: titolo, Comune, anno, data lavori, Municipio/zona, località (una per riga, fino a 100), tipo, stato, quantità complessiva, URL, pubblicazione e descrizione. Le coordinate della singola posizione hanno un'approvazione dedicata. La password resta richiesta per ogni decisione; errori e incompatibilità del Worker sono mostrati nel pannello. Il rifiuto della segnalazione non cambia l'evento; l'esclusione dell'evento richiede una conferma.

Le revisioni sono `manual_confirmed` e preservano anche fonte, pubblicazione e descrizione durante l'upsert. Se cambiano Comune o località, posizioni/override precedenti vengono invalidati e la geocodifica mirata riparte (massimo otto luoghi per passaggio). Cambi di anno/Comune ed esclusioni non fanno ricomparire il record consolidato nella vecchia selezione, usando `manualRevisions`; `availableYears` rende selezionabili gli anni degli eventi dinamici. Gli ID e la cronologia tecnica non sono modificabili.

Verifiche: 17 file di test, SQLite con tutte le migrazioni, pagina ufficiale interrogata in sola lettura, browser con Worker e D1 simulati (revisione completa di una segnalazione di posizione e comparsa di tre marker), e dry-run Wrangler. Nessuna scrittura sul database remoto né refresh remoto eseguiti durante lo sviluppo. Per attivare: deploy con `--config ./wrangler.toml`, quindi refresh con il token esistente o attesa dei cron, eventualmente più passaggi.

### Memoria filtri per fonte 0.7.26

`state.activeSource` identifica la fonte uscente; `state.sourceSettings` conserva una snapshot separata di modalità e select rilevanti per ogni fonte. `changeSource` salva i controlli prima di ricostruirli, ripristina area e città prima degli anni dipendenti, poi riapplica soltanto valori presenti fra le opzioni abilitate. Una seconda applicazione evita che la configurazione delle select sovrascriva, per esempio, il periodo OpenAQ. Le schede attive riflettono la modalità ripristinata; OpenAQ e previsioni mantengono i propri vincoli.

EEA conserva anche `Geolocalizza` e `Oggi`; OpenAQ conserva inquinante e finestra temporale; alberi mantiene città e periodi disponibili; ARPA conserva Comune e annualità di confronto; previsioni mantiene città e inquinante. La memoria vive soltanto nella pagina: non viene usato localStorage/sessionStorage e non vengono salvate nuove coordinate o credenziali. Primo ingresso in una fonte e valori divenuti indisponibili usano i controlli validi predefiniti.

Verifica: tutti i 16 file di test superati. Test browser con servizi simulati e due cicli fra le cinque fonti: EEA `Geolocalizza`/`Oggi`/PM10, previsioni Milano/CO, OpenAQ SO₂/15 giorni (verificato anche il parametro della richiesta), alberi Guidonia/2025 e ARPA Guidonia/NO₂/2019 con confronto 2018–2020 conservati. Primo avvio e reload EEA continuano a mostrare i dati giornalieri e orari simulati.

### EEA Oggi: supporto dati giornalieri 0.7.25

La diagnostica ricevuta mostrava due file Parquet, 582 righe e 556 osservazioni accettate, ma zero candidati: il vecchio selettore escludeva a priori `kind='day'`. Questo caso è riprodotto da una fixture sintetica con gli stessi conteggi; non è stata effettuata una lettura diretta dei file di produzione. La nuova diagnostica `observationsByAggregation` permette di confermare il tipo delle serie scaricate.

`selectLatestCandidates` include le medie giornaliere concluse e conserva inizio e fine dell'intervallo dalle osservazioni, quando presenti. Senza fine esplicita usa prudenzialmente inizio + 24 ore per il giornaliero; esclude intervalli non conclusi o futuri e preferisce il subgiornaliero a parità d'inizio per lo stesso sampling point. La selezione annuale e la soglia di copertura del 75% restano separate e invariate.

I dati giornalieri sono mostrati come `media giornaliera del …`, non come misure istantanee; il riquadro Periodo conserva la data effettiva. Le descrizioni chiariscono che `Oggi` mostra l'ultimo dato disponibile, anche precedente alla giornata corrente. Suite di 15 file di test superata; prova Chromium su primo avvio e reload, mappa principale caricata prima/dopo le mappe di confronto e risposte giornaliere/orarie simulate, senza errori. Nessun nuovo deploy proxy richiesto.

### Segnalazioni Alberi 0.7.24

Il modulo `treeReportDialog` mantiene la vista satellitare iniziale e aggiunge il pulsante `treeReportMapToggle` per passare a `MAP_STYLE` (mappa stradale con nomi delle vie) e tornare al satellite. Il cambio di stile non riposiziona la mappa, non altera le coordinate proposte e non rimuove il mirino HTML. La scelta resta attiva riaprendo la stessa mappa durante la sessione.

`submitTreeLocationReport` e `submitTreeEventReport` disabilitano il pulsante prima della richiesta; una risposta riuscita chiude il relativo dialogo e usa la notifica accessibile già presente (`showToast`) per confermare numero ed esito. Gli errori non chiudono il modulo e riabilitano l'invio senza cancellare i dati. Tutti i 14 file di test superati, compresi cambio stile, coordinate, chiusura, doppio invio ed errori HTTP/rete. Prova Chromium a 1000 e 390 px con risposte simulate: cambio stile senza spostare il punto, modali chiuse e notifica visibile. Worker `0.9.13`, secret, dataset e migrazioni invariati: questa release richiede soltanto l'aggiornamento del frontend.

### Correzioni Alberi 0.7.23 / Worker 0.9.13

- Il parser scartava avvisi futuri non strutturati senza quantità; ora conserva quelli programmati come `planned`/`automatic_pending`, esclusi dai totali. Migliorate date a intervallo, giorni multipli e campi senza anno.
- Il backfill poteva ritardare la scoperta delle nuove pubblicazioni: ogni refresh ricontrolla la prima pagina di tutte le fonti, con i primi due link fissi e gli altri a rotazione, e mantiene separati i cursori storici. Una data vecchia isolata non interrompe pagine contenenti date correnti. Restano massimo 40 dettagli per refresh, con spazio per i ricontrolli.
- La revisione dell'evento cancellava le coordinate e rinviava la ricerca al cron. Ora, se le località cambiano, invalida le posizioni vecchie, geocodifica subito l'evento corretto (massimo otto luoghi) e aggiorna lista e mappa. Se cambia solo il titolo conserva coordinate e override. Il frontend non riusa il vecchio tracciato consolidato dopo una correzione manuale.
- I vecchi eventi `manual_confirmed` senza alcuna coordinata vengono ritentati dopo 24 ore, senza modificare la revisione. I fallimenti di rete restano in coda; indirizzi non risolti o fuori area non ricevono coordinate inventate.
- Risposte eventi `no-store`, URL frontend aggiornato e stato Programmato visibile anche per eventi senza posizione.
- Dopo il deploy avviare un refresh con `TREE_ADMIN_TOKEN`, oppure attendere i cron; il completamento progressivo resta indicato da `scanComplete`. Nessuna modifica ai secret.
- Verifica automatica: 13 file di test superati, compresi database SQLite con tutte le migrazioni, parser, refresh durante backfill, revisione di località senza puntatore, conservazione delle coordinate, errori temporanei e aggiornamento del frontend. Prova Chromium riuscita: evento Guidonia 2025 senza puntatore → correzione località → puntatore presente senza ricaricare la pagina, con risposte simulate. Dry-run Wrangler riuscito con binding `TREE_DB`. Non equivale a una verifica dei dati in produzione.

## 2. Funzionalità principali

### Qualità dell’aria

L’utente può selezionare fonte, città o Comune, anno, inquinante e modalità di visualizzazione. Le fonti osservazionali trattano PM2.5, PM10 e NO₂ secondo la rispettiva disponibilità. La fonte previsionale separata tratta PM10, PM2.5, CO, SO₂, O₃ e NO₂ per i cinque giorni successivi. La CO₂ non viene ricavata dai dataset disponibili e non deve essere confusa con il CO.

Le stazioni vengono mostrate tramite posizione geografica, elenco sotto la mappa, valore annuale, copertura della serie e stato di validazione quando disponibile. I colori sulla mappa devono usare le stesse soglie dell’elenco.

### Temperature

Le statistiche annuali seguono queste regole:

- **MIN**: minima assoluta registrata nell’anno;
- **MEDIA**: media delle temperature medie giornaliere;
- **MAX**: massima assoluta registrata nell’anno.

Minima e massima annuali non devono essere medie degli estremi giornalieri. I dati modellistici non devono essere presentati come osservazioni fisiche.

### Eventi arborei

La fonte Alberi distingue:

- piantumazioni;
- abbattimenti o decrementi;
- eventi completati;
- eventi urgenti completati;
- eventi programmati;
- eventi comunicati ma non confermati;
- eventi da verificare.

Le statistiche arboree non rappresentano lo stato fitosanitario complessivo né un censimento completo del patrimonio. Censimenti, manutenzioni generiche e posti pianta non devono essere trasformati automaticamente in piantumazioni o abbattimenti.

Solo quantità note associate a interventi confermati come completati contribuiscono ai totali minimi documentati. Un evento programmato resta escluso dai totali; se la data è trascorsa senza conferma viene mostrato come `Programmato · data trascorsa`.

### Comportamento della mappa arborea

- verde: piantumazione;
- rosso: abbattimento;
- grigio: marker non appartenente all’evento selezionato;
- quantità sotto l’icona nella lista, oppure `-` se sconosciuta;
- stessa sagoma arborea nella lista e sulla mappa;
- più marker per eventi multilocalità;
- nessuna ripartizione artificiale delle quantità complessive;
- apertura di un evento con chiusura automatica del popup precedente;
- zoom su tutte le località dell’evento o sulla singola strada;
- geometrie stradali evidenziate in azzurro, senza significato semantico sul tipo di evento;
- linee poste sotto le etichette cartografiche;
- riempimento territoriale generale molto trasparente;
- popup territoriale disabilitato in modalità Mappa e disponibile, se utile, in Confronto e Differenza.

## 3. Architettura

### Frontend

Il frontend è una PWA statica basata su HTML, CSS, JavaScript, service worker, file JSON locali e una mappa interattiva. L’uso e la versione esatta di Leaflet sono **Da verificare** nel repository corrente.

Responsabilità principali:

- selezione di fonte, città, anno e inquinante;
- rendering delle mappe;
- confronto e differenza;
- eventi arborei, geometrie e popup;
- fusione tra dataset consolidato e dati dinamici;
- cache e installazione PWA;
- segnalazioni e pannello amministrativo.

Il frontend è destinato alla pubblicazione tramite GitHub Pages. Workflow esatto: **Da verificare**.

### Backend Cloudflare

Il Worker principale è denominato `qualita-aria-temperature` ed è sviluppato in:

```text
cloudflare/temperature-proxy
```

URL noto:

```text
https://qualita-aria-temperature.fabzip.workers.dev
```

Gestisce temperature osservate, eventi arborei dinamici, scansione automatica delle fonti, archivio D1, geocodifica, segnalazioni, revisione amministrativa e cron.

È stato utilizzato anche un proxy EEA separato:

```text
https://qualita-aria-eea.fabzip.workers.dev
```

La posizione del relativo sorgente nel repository è **Da verificare**.

### Database D1

Database logico:

```text
qualita-aria-tree-events
```

Binding:

```text
TREE_DB
```

Le migrazioni note vanno da `0001_tree_events.sql` a `0011_tree_source_cursor_offsets.sql` e gestiscono eventi, sincronizzazioni, coordinate, località multiple, segnalazioni, override geografici, cursori delle fonti e ripresa parziale dei link.

## 4. Struttura del repository

```text
/
├── assets/
│   └── branding/
│       └── aria-logo-header.svg
├── aria-splash/
├── cloudflare/
│   └── temperature-proxy/
│       ├── migrations/
│       │   ├── 0001_tree_events.sql
│       │   ├── 0002_tree_event_coordinates.sql
│       │   ├── 0003_tree_event_locations.sql
│       │   ├── 0004_tree_location_reports.sql
│       │   ├── 0005_guidonia_seed_events.sql
│       │   ├── 0006_guidonia_109_tree_authorization.sql
│       │   ├── 0007_remove_invalid_valle_pilella_event.sql
│       │   ├── 0008_guidonia_verified_tree_events.sql
│       │   ├── 0009_retry_guidonia_geocoding.sql
│       │   ├── 0010_tree_source_cursors.sql
│       │   └── 0011_tree_source_cursor_offsets.sql
│       ├── src/index.js
│       ├── README.md
│       ├── wrangler.toml
│       └── wrangler.toml.example
├── css/
│   ├── app.css
│   ├── aria-splash.css
│   ├── header-overrides.css
│   └── trees.css
├── data/
│   ├── italian-capitals.json
│   ├── tree-coordinates.json
│   ├── tree-paths.json
│   ├── trees-proxy.json
│   ├── trees.json
│   └── version.json
├── docs/
│   └── contesto-progetto.md
├── js/
│   ├── app.js
│   ├── aria-splash.js
│   ├── eea-utd.js
│   └── trees.js
├── CHANGELOG.md
├── README.md
├── index.html
├── manifest.json
├── service-worker.js
└── version.json
```

La presenza esatta di ogni file nella revisione Git corrente è **Da verificare**.

### Ruolo dei file principali

- `index.html`: struttura UI, selettori, mappe, modali, header, segnalazioni e pannello amministrativo.
- `js/app.js`: logica generale, fonti, città, anni, inquinanti, mappe, PWA e caricamento dati.
- `js/trees.js`: eventi arborei, marker, lista, paginazione, popup, geometrie, zoom, fusione dati e segnalazioni.
- `js/eea-utd.js`: flusso preliminare EEA E2a/UTD e file Parquet.
- `service-worker.js`: cache offline e invalidazione delle versioni precedenti.
- `data/trees.json`: dataset arboreo consolidato e fallback offline.
- `data/tree-coordinates.json`: coordinate consolidate.
- `data/tree-paths.json`: geometrie GeoJSON di strade, tratti, parchi e aree.
- `data/trees-proxy.json`: configurazione frontend dell’endpoint dinamico; contenuto corrente **Da verificare**.
- `data/version.json`: revisione dataset.
- `version.json`: versione e build dell’app.
- `cloudflare/temperature-proxy/src/index.js`: Worker principale.

L’header deve usare `assets/branding/aria-logo-header.svg` con testo alternativo `A.R.I.A. — Analisi e Rappresentazione degli Indicatori Ambientali`.

## 5. Fonti dati e flussi

### EEA E1a

Usa le statistiche annuali validate della tabella:

```text
AirQualityDataFlows.latest.AirQualityStatistics
```

### EEA E2a/UTD

Normalizzazione di presentazione dalla release `0.7.22`: `js/display-text.js`, caricato prima degli altri script, espone `displayText`. Ripristina solo sequenze convertibili in UTF-8 valido con decodifica rigorosa, fino a tre passaggi per doppia codifica. U+FFFD non viene sostituito genericamente: rimane la correzione del nome noto Milano Pascal Città Studi. La funzione è condivisa da EEA, OpenAQ, ARPA, catalogo città, elenco/ricerca, proprietà cartografiche e marker temperatura; non modifica URL, codici stazione, sampling point o valori numerici. I nomi vengono normalizzati anche dopo la cache. Scansione di 51 file runtime/dati: nessun UTF-8 invalido o altra sequenza sospetta rilevata. Test browser OpenAQ con nome corrotto simulato e ricerca `Città`; nessun nuovo deploy Worker richiesto.

Inquadratura dalla release `0.7.21`: il raggio cittadino è 10 km (in precedenza 40), con limite di zoom 11.5 durante il fit. Le previsioni usano zoom 11 quando si seleziona la città. Il filtro è spaziale attorno al centro, non un confine comunale.

Patch `0.7.20` build 100: `eeaStationName` corregge la denominazione nota `MILANO PASCAL CITTÀ STUDI` quando contiene il carattere sostitutivo U+FFFD o le varianti mojibake dell’accento. Si applica ai nomi annuali da proxy, al fallback Discodata e alle righe UTD; mantiene codici stazione e prefissi originali. È una normalizzazione mirata di presentazione, non una sostituzione generica dei caratteri sconosciuti. Il Worker EEA resta `0.2.0`, senza necessità di nuovo deploy per questa patch.

Correzione `0.7.19` build 99 / Worker EEA `0.2.0`: verifiche manuali del servizio hanno mostrato che `IT` e `PM2.5` restituiscono file, mentre `cities: ["Milano"]` li azzera. Non è un problema delle coordinate GPS. La richiesta upstream ora omette il filtro città (`cities: []`). Il frontend passa bbox e anno a elenco e download; il proxy usa i metadati dell’area per filtrare i codici stazione nei nomi dei file. I file dal nome non riconoscibile vengono mantenuti e le osservazioni filtrate tramite i sampling point dei metadati. Nessun troncamento ai primi 60/100 file; oltre 2000 viene segnalato un errore. La cache è versionata separatamente e il frontend rifiuta il vecchio contratto senza `meta.spatialSelection`. Occorre distribuire il Worker EEA `0.2.0`; la verifica con servizi reali in questo ambiente resta limitata dall’accesso a workers.dev e dalle credenziali Cloudflare non configurate.

Aggiornamenti `0.7.18` / `0.7.25`: il valore `today` nel selettore Periodo identifica la vista degli ultimi dati disponibili, senza limite alla giornata corrente. `selectLatestCandidates` sceglie il dato orario, subgiornaliero o giornaliero concluso più recente non futuro per sampling point; la fusione conserva il più recente per stazione. Il riquadro Periodo riporta la data massima delle stazioni effettivamente visualizzate; l'elenco distingue gli orari dalle medie giornaliere. Il badge usa `<inquinante> - ultima misura`. Il percorso usa i file disponibili nel catalogo UTD, non garantisce che una stazione trasmetta in tempo reale e non sostituisce dati mancanti con statistiche annuali. La temperatura resta attuale, con estremi previsti di oggi. Questa descrizione sostituisce la limitazione alla giornata della release `0.7.16` riportata di seguito.

Correzione preparata `0.7.17` build 97: `Oggi` è un valore di `yearSelect`, nello stesso selettore delle annualità, etichettato `Periodo`. `monthSelect` non viene usato per la vista odierna e resta nascosto. Il selettore Periodo rimane visibile durante la vista Oggi. La scelta di un anno ripristina il flusso annuale; Confronto, Differenza ed Europa ammettono soltanto annualità. Il routing UTD usa il parametro anno `today`, mentre l’overlay meteo riceve separatamente il periodo e l’anno corrente. Test in `tests/eea-period.test.mjs`; verifica browser con passaggio Oggi/2025/Oggi. Patch locale non ancora pubblicata.

La release preparata `0.7.16` build 96 aggiunge `js/eea-current.js`: `Geolocalizza` è la scelta iniziale del catalogo EEA e `Oggi` legge l’ultima osservazione oraria o subgiornaliera compresa tra mezzanotte locale e l’ora corrente. Il percorso annuale resta separato e continua a usare la soglia del 75%. Le serie giornaliere non sono trattate come valori istantanei. L’orario è mostrato nell’elenco stazioni; in assenza di misure odierne non si ripiegano sui dati di ieri.

La ricerca UTD attuale è limitata all’Italia: per la posizione si usa il capoluogo più vicino come filtro di catalogo e un raggio di circa 40 km dalla posizione reale. Possono mancare stazioni fuori dal catalogo cittadino restituito dal servizio. `Oggi` è disponibile in modalità Mappa/Italia; Confronto e Differenza mantengono le statistiche annuali. I file UTD del Worker possono restare in cache per sei ore, quindi i dati non sono garantiti in tempo reale. Non è necessario un nuovo deploy dei Worker.

Per EEA/Oggi, `temperature-overlay.js` interroga `api.open-meteo.com/v1/forecast` con `current=temperature_2m` e minima/massima giornaliere, conservando i risultati per cinque minuti. Il valore centrale è la temperatura attuale modellistica, non la media giornaliera né una misura EEA; popup e legenda lo esplicitano. La patch è ancora locale, non pubblicata.

Flusso preliminare dell’anno non consolidato:

1. richiesta lista file;
2. download Parquet;
3. lettura osservazioni;
4. selezione della serie con copertura migliore;
5. soglia minima di copertura del 75%;
6. associazione ai metadati delle stazioni;
7. calcolo annuale.

Gli identificativi dei sampling point possono non coincidere direttamente con i metadati. Non modificare prefissi o suffissi senza test di regressione. La mancanza di risultati per una città può dipendere dalla fonte EEA e non dal frontend.

### OpenAQ

La patch frontend `0.7.15` build 95 corregge il primo caricamento: render concorrenti attendono una sola inizializzazione geografica e la mappa viene ridimensionata prima della lettura del bounding box. Test di regressione in `tests/openaq-location.test.mjs`. Proxy invariato `0.4.2`; patch non ancora pubblicata.

Release preparata `0.7.14` build 94, con proxy `0.4.2` da distribuire: ingresso tramite geolocalizzazione (zoom 11), città nascosta, periodo predefinito `Oggi` e selettore con sei inquinanti. La ricerca allarga la vista di un livello alla volta, fermandosi alla prima area con misure o allo zoom 5; eventuali errori del servizio interrompono la ricerca. Senza autorizzazione alla posizione resta disponibile la navigazione manuale. I gas sono normalizzati a µg/m³ con riferimento a 25 °C e 1 atm.

Fornisce dati di stazioni fisiche. La select dei Comuni deve riposizionare la mappa e aggiornare le stazioni. La sua paginazione non deve rimanere visibile passando ad Alberi. Il selettore del periodo offre `Oggi`, 7, 15 e 30 giorni: `Oggi` invia al proxy la mezzanotte locale come `datetime_min` e accetta soltanto misure successive a quella soglia.

### ARPA Lazio — rimossa in 0.8.10 (note storiche)

Patch `0.7.21`: il parser CSV riconosce virgola, punto e virgola e tabulazione; il precedente separatore vuoto impediva la separazione corretta delle colonne nei file storici. `arpaRecordIdentity` distingue codici comunali da regione/provincia e normalizza valori decimali/scientifici e prefisso 12. `findArpaRecord` usa il nome esatto e univoco solo se manca un codice valido. La richiesta cattura Comune e nome prima del download; la select conserva il Comune riconosciuto anche quando manca il codice nel file. Test CSV e concorrenza in `tests/arpa-municipality.test.mjs`. La verifica dei file remoti ufficiali resta limitata dalla rete dell’ambiente; test con dati simulati.

La fonte si chiama `ARPA Lazio`, consente di scegliere il Comune e usa Roma come valore iniziale. I codici comunali ARPA a otto cifre vengono normalizzati al codice ISTAT a sei cifre, ad esempio `12058091 → 058091`. Il file 2025 conterrebbe 376 Comuni: **Da verificare** nel dataset corrente.

### Temperature osservate

Fonti dichiarate:

- rete micro-meteorologica ARPA Lazio;
- NOAA/NCEI Global Summary of the Year;
- Meteostat come fallback limitato a provider osservativi;
- cataloghi WMO/ICAO e GSOD.

ERA5-Land e altri provider modellistici non devono essere usati come osservazioni fisiche.

### OpenStreetMap e Nominatim

Usati per cartografia, geocodifica, ricerca indirizzi e geometrie. I risultati devono ricadere nel riquadro del Comune atteso. Sono configurati almeno Roma e Guidonia Montecelio.

### Roma Capitale

Fonti automatiche:

```text
https://www.comune.roma.it/web/it/informazioni-di-servizio.page?tem=verde_urbano
https://www.comune.roma.it/web/it/notizie.page?tem=verde_urbano
```

Il crawler deve seguire la paginazione dell’anno corrente, accettare interventi programmati fino al 31 dicembre, separare più blocchi `Ubicazione`, mantenere la pagina come gruppo ed escludere falsi positivi e manutenzioni generiche.

### Guidonia Montecelio

Fonti utilizzate:

- Determine Halley;
- Ordinanze Halley;
- sito istituzionale;
- comunicazioni AVR Group;
- atti e PDF verificati manualmente.

Archivi automatici:

```text
https://guidonia.halleyweb.it/zf/index.php/atti-amministrativi/determine/index/table-determine-public-page/{pagina}
https://guidonia.halleyweb.it/zf/index.php/atti-amministrativi/ordinanze/index/table-ordinanze-public-page/{pagina}
```

Il parser riconosce date `gg/mm/aaaa`. Quantità e indirizzi possono trovarsi soltanto nei PDF; l’estrazione automatica degli allegati nel Worker è **Da verificare**.

## 6. API ed endpoint

### Health check

```http
GET /health
```

Deve indicare versione Worker, disponibilità D1, Comuni arborei e cron configurati.

### Eventi arborei

```http
GET /v1/trees/events?city=roma&year=2026
GET /v1/trees/events?city=guidonia-montecelio&year=2026
```

### Refresh fonti

```http
POST /v1/trees/refresh
Authorization: Bearer <TREE_ADMIN_TOKEN>
```

Campi diagnostici previsti dalla `0.9.12`:

- `discovered`;
- `inserted`;
- `updated`;
- `excludedRemoved`;
- `errors`;
- `archivePagesScanned`;
- `archiveSources`;
- `scanComplete`;
- `futureEventsFound`;
- `scanThrough`;
- `geocoding`.

`scanComplete: true` significa che ogni archivio configurato ha raggiunto almeno una volta la fine delle pubblicazioni dell’anno corrente.

### Revisione e segnalazioni

```http
POST /v1/trees/review
POST /v1/trees/location-reports
POST /v1/trees/event-reports
GET  /v1/trees/geocode?q=<indirizzo>
```

La revisione può correggere titolo, data, località, tipo, stato, quantità e validazione, oppure rifiutare un evento.

Le segnalazioni geografiche usano una mappa satellitare con mirino fisso al centro, ricerca indirizzo e reset. Le segnalazioni possono essere anonime; autore ed email sono facoltativi. Quando la posizione non è il problema deve essere disponibile “Segnala evento”, senza mappa.

### Temperature

```http
GET /v1/temperature?bbox=<west,south,east,north>&year=<anno>
GET /v1/observed?pollutantSource=arpa&bbox=<bbox>&year=<anno>
GET /v1/observed?pollutantSource=eea&bbox=<bbox>&year=<anno>
```

### Proxy EEA

Endpoint osservati:

```http
GET /v1/utd/files?country=IT&city=Roma&pollutant=PM2.5
GET /v1/utd/file?country=IT&city=Roma&pollutant=PM2.5&index=0
GET /v1/annual?year=2025&pollutant=PM2.5&country=IT&bbox=<bbox>
```

Il contratto completo è **Da verificare**.

## 7. Configurazione locale e variabili

Percorso locale utilizzato:

```text
/mnt/linux-data/www/qualita-aria
```

Esempio `wrangler.toml`:

```toml
name = "qualita-aria-temperature"
main = "src/index.js"
compatibility_date = "2026-08-26"
preview_urls = false

[[d1_databases]]
binding = "TREE_DB"
database_name = "qualita-aria-tree-events"
database_id = "INSERIRE_DATABASE_ID"
migrations_dir = "migrations"

[triggers]
crons = ["0 3 * * *", "30 3 * * *"]

[vars]
TREE_SYNC_ENABLED = "true"
```

Variabili e secret:

| Nome | Tipo | Scopo |
| --- | --- | --- |
| `TREE_DB` | binding D1 | archivio arboreo |
| `TREE_SYNC_ENABLED` | variabile | abilita sincronizzazione |
| `TREE_ADMIN_TOKEN` | secret | refresh manuale e operazioni bearer protette |
| `TREE_ADMIN_PASSWORD` | secret | approvazioni amministrative |
| `ARIA_TREE_TOKEN` | variabile shell temporanea | valore locale del token amministrativo |

Non inserire valori segreti in Git, README, `wrangler.toml`, changelog, URL o log. I secret Cloudflare non sono recuperabili in chiaro: se persi, vanno sostituiti.

## 8. Comandi operativi

### Avvio frontend statico

```bash
cd /mnt/linux-data/www/qualita-aria
python3 -m http.server 8080
```

Comandi npm del frontend: **Da verificare**.

### Controlli JSON

```bash
jq empty version.json
jq empty data/version.json
jq empty data/trees.json
```

### Controllo sintattico Worker

Il Worker è un ES module. Con Node configurato come CommonJS, `node --check src/index.js` può fallire su `export default` pur senza errori Wrangler.

```bash
cp cloudflare/temperature-proxy/src/index.js /tmp/aria-worker.mjs
node --check /tmp/aria-worker.mjs
```

### Verifica account e D1

```bash
cd cloudflare/temperature-proxy
npx wrangler@latest whoami
npx wrangler@latest d1 list
npx wrangler@latest d1 migrations list \
  qualita-aria-tree-events \
  --remote \
  --config ./wrangler.toml
```

Sono già avvenuti errori `7403` e `7404` dovuti all’account Cloudflare sbagliato. Non modificare il `database_id` prima di aver verificato l’account.

### Migrazioni e deploy

```bash
npx wrangler@latest d1 migrations apply \
  qualita-aria-tree-events \
  --remote \
  --config ./wrangler.toml

npx wrangler@latest deploy \
  --config ./wrangler.toml
```

L’output deve mostrare `env.TREE_DB`, `env.TREE_SYNC_ENABLED` e i cron `0 3 * * *` e `30 3 * * *`.

### Health check

```bash
curl -sS \
  "https://qualita-aria-temperature.fabzip.workers.dev/health?t=$(date +%s)"
```

### Refresh manuale

```bash
read -rsp "Token: " ARIA_TREE_TOKEN
echo

curl -sS -X POST \
  -H "Authorization: Bearer $ARIA_TREE_TOKEN" \
  https://qualita-aria-temperature.fabzip.workers.dev/v1/trees/refresh

unset ARIA_TREE_TOKEN
```

Per il primo backfill può essere necessario ripetere il refresh fino a `scanComplete: true`.

Esito della verifica in produzione del 13 ottobre 2026:

- `/health` ha restituito la versione Worker `0.9.12`;
- il refresh manuale ha restituito `ok: true`, `discovered: 40`, `inserted: 7`, `updated: 22` ed `errors: 0`;
- la geocodifica ha elaborato 7 candidati, risolvendone 5 e rifiutandone 2;
- `scanComplete: false` conferma che il backfill progressivo deve ancora raggiungere la fine di tutti gli archivi configurati;
- l’esecuzione riuscita conferma insieme autenticazione amministrativa, binding D1 e disponibilità dello schema introdotto dalle migrazioni `0010`/`0011`.

### Rigenerazione token

```bash
ARIA_TREE_TOKEN="$(openssl rand -hex 32)"

printf '%s' "$ARIA_TREE_TOKEN" |
  npx wrangler@latest secret put TREE_ADMIN_TOKEN \
    --config ./wrangler.toml
```

Conservare il valore in un password manager, quindi:

```bash
unset ARIA_TREE_TOKEN
```

### Verifica endpoint arborei

```bash
curl -sS \
  "https://qualita-aria-temperature.fabzip.workers.dev/v1/trees/events?city=roma&year=2026&t=$(date +%s)"

curl -sS \
  "https://qualita-aria-temperature.fabzip.workers.dev/v1/trees/events?city=guidonia-montecelio&year=2026&t=$(date +%s)"
```

### Verifica patch ZIP

```bash
unzip -t qualita-aria-vX.Y.Z-patch.zip
unzip -Z1 qualita-aria-vX.Y.Z-patch.zip
sha256sum qualita-aria-vX.Y.Z-patch.zip
```

## 9. Decisioni tecniche consolidate

1. **Alberi è una fonte**, perché Mappa, Confronto e Differenza sono modalità di lettura.
2. **Gli avvisi producono totali minimi documentati**, non censimenti annuali completi.
3. **Gli aggregati pluriennali restano separati** e non vengono replicati sui singoli anni.
4. **Le quantità complessive non vengono divise** tra località senza una ripartizione ufficiale.
5. **Le correzioni `manual_confirmed` e `manual_rejected` prevalgono** sugli aggiornamenti automatici.
6. **Le chiavi devono rimanere stabili**: il primo blocco multilocalità conserva la chiave storica, i successivi usano `--2`, `--3`; gli atti Halley usano il token dell’atto e non la pagina dell’archivio.
7. **Il crawler segue la paginazione**, perché un evento futuro può essere stato pubblicato mesi prima.
8. **La scansione accetta date fino al 31 dicembre** dell’anno corrente.
9. **La geocodifica è conservativa**: se il risultato non è attendibile viene mostrato `da verificare`, senza coordinate inventate.
10. **Le segnalazioni possono essere anonime**; email e autore sono facoltativi.
11. **Il pannello amministrativo si apre con cinque clic sulla versione** e ogni approvazione richiede la password amministrativa.
12. **La password amministrativa deve essere un secret**, non codice frontend offuscato.
13. **Ogni release cambia la cache PWA**.
14. **Le patch contengono soltanto file modificati**, senza asset e dataset invariati.

## 10. Funzionalità completate o preparate

- PWA installabile e splash A.R.I.A.;
- logo orizzontale nell’header;
- fonti Meteo, EEA, OpenAQ, previsioni e alberi;
- selezione di città e Comuni;
- Mappa, Confronto e Differenza;
- fonte Alberi e fallback locale;
- bilanci, aggregati separati ed eventi datati;
- D1 per eventi dinamici;
- ordinamento decrescente e paginazione;
- icone arboree, quantità e stato scaduto;
- eventi multilocalità e geometrie;
- zoom su tutte le località;
- marker non pertinenti grigi;
- popup singolo;
- geocodifica progressiva e ricerca indirizzi;
- segnalazioni della posizione e dell’evento;
- pannello e revisione amministrativa;
- supporto Roma e Guidonia;
- cron e cursori di scansione;
- correzione coordinate e colori EEA;
- riposizionamento OpenAQ;
- calcolo corretto delle temperature annuali;
- pulsante “Installa app” nascosto quando la PWA è già aperta come app;
- suite di test versionata per parser, cursori, fusione degli eventi e riepiloghi arborei.

La catena backend Alberi è stata verificata in produzione il 13 ottobre 2026 con Worker `0.9.12`. Sono disponibili i commit frontend fino a `0.7.22`; la release `0.7.23` prepara le correzioni descritte nella sezione iniziale. Restano da distribuire e verificare in produzione il Worker ambientale `0.9.13` e il relativo frontend; lo stato del deploy OpenAQ `0.4.2` non è verificabile da questo ambiente.

## 11. Problemi noti, limitazioni e rischi

- La pubblicazione effettiva del frontend `0.7.23` build 103 e del Worker ambientale `0.9.13` deve essere verificata nella PWA pubblica; anche il deploy OpenAQ `0.4.2` resta da confermare.
- Il primo refresh del Worker `0.9.12` è riuscito senza errori, ma il backfill non è ancora completo (`scanComplete: false`).
- Account Cloudflare errato può produrre errori `7403` o `7404`.
- Gli allegati PDF di Guidonia possono contenere informazioni non presenti nell’HTML.
- `scanComplete` certifica la scansione dell’archivio configurato, non la completezza delle pubblicazioni comunali.
- Le pagine possono mescolare lavori eseguiti, futuri, più località e quantità aggregate.
- Incroci, parchi, intervalli di civici e descrizioni composite possono essere geocodificati male.
- Non tutte le vie dispongono di una geometria attendibile.
- Il flusso EEA UTD può scaricare file validi senza produrre stazioni visualizzabili.
- Dopo un deploy può servire ricaricare forzatamente o riaprire la PWA.
- Il Worker monolitico aumenta il rischio di regressioni tra temperatura e Alberi.
- Le fonti pubbliche possono cambiare HTML e rompere i parser.
- Esistono limiti Cloudflare e limiti di cortesia dei servizi di geocodifica.
- Modificare prefissi o suffissi EEA può impedire l’associazione tra osservazioni e stazioni.

## 12. TODO

### Priorità alta

- distribuire il Worker ambientale `0.9.13`, verificare il frontend `0.7.23` build 103 e confermare il deploy del proxy OpenAQ `0.4.2`;
- completare il backfill fino a `scanComplete: true`;
- verificare gli eventi futuri trovati per Roma e Guidonia;
- controllare i falsi positivi Halley;
- verificare manualmente gli eventi con dati soltanto nei PDF.

### Priorità media

- aggiungere test automatici con fixture HTML;
- testare multilocalità, date future e chiavi stabili;
- testare che gli upsert preservino le revisioni manuali;
- documentare formalmente lo schema JSON delle API;
- valutare estrazione sicura dei PDF;
- mostrare lo stato dei cursori nel pannello amministrativo;
- consolidare nel fallback locale le correzioni manuali affidabili;
- separare il Worker in moduli.

### Priorità bassa

- valutare la rinomina di `temperature-proxy`;
- unificare la documentazione dei proxy;
- introdurre test end-to-end;
- automatizzare patch minimali, SHA-256 e controllo ZIP;
- documentare una procedura di rollback.

## 13. Convenzioni per le modifiche

### Versionamento

Ogni release applicativa aggiorna:

- `version.json`;
- build;
- cache del service worker;
- `README.md`;
- `CHANGELOG.md`.

Se cambia il Worker, aggiornare versione nel `/health`, README del Worker, configurazione di esempio ed eventuali migrazioni.

### Commit

Includere la versione nel messaggio:

```text
feat(scope): vX.Y.Z descrizione
fix(scope): vX.Y.Z descrizione
```

### Sicurezza

Non committare token, password, API key, credenziali, valori dei secret o file temporanei che li contengano.

### Dati arborei

Non inventare quantità, non attribuire aggregati a singoli anni, non dividere quantità complessive, non trasformare manutenzioni in abbattimenti, non considerare “programmato” come “completato”, non creare coordinate fittizie e non sovrascrivere correzioni manuali.

### Compatibilità

Prima di modificare identificativi o normalizzazioni verificare tutti i consumatori, mantenere le chiavi esistenti e testare anni e città già funzionanti. Controllare Roma e almeno una città diversa, oltre ai dataset EEA validati e preliminari.

### UI

Mantenere leggibilità mobile, un solo popup, etichette cartografiche visibili, legende non duplicate, testi brevi, select coerenti e assenza di messaggi tecnici non necessari.

### Patch

Le patch devono essere ZIP minimali, verificate con `unzip -t`, accompagnate da SHA-256 e da comandi Git/Worker. Non reinserire asset invariati.

## 14. Indicazioni per un agente Codex

Prima di intervenire:

1. leggere `README.md`, `CHANGELOG.md`, `version.json`, `data/version.json`, README del Worker e tutte le migrazioni;
2. eseguire `git status --short` e preservare modifiche locali non correlate;
3. usare `rg` e `rg --files` per cercare nel progetto;
4. verificare la versione realmente presente nei file;
5. non assumere che una patch preparata sia stata applicata o distribuita;
6. distinguere codice locale, Git remoto, Worker pubblicato, D1 remoto e cache browser;
7. non sovrascrivere il `wrangler.toml` reale o il suo `database_id`;
8. controllare `whoami` e `d1 list` prima delle migrazioni;
9. testare parser Roma, parser Guidonia, multilocalità, date future, chiavi stabili, revisioni manuali, geocodifica, popup, zoom e cache;
10. usare “Da verificare” per le informazioni non dimostrate;
11. classificare come da verificare gli eventi ambigui, escludendoli dai totali;
12. al termine fornire modifiche, test, ZIP, SHA-256, comandi Git, comandi Worker e indicazione esplicita su migrazioni e deploy.

## 15. Sequenza consigliata per riprendere il lavoro

```bash
cd /mnt/linux-data/www/qualita-aria

git status --short
git log -5 --oneline

jq . version.json
jq . data/version.json

rg -n "version|treeSyncSchedule|TREE_ADMIN|TREE_DB" \
  cloudflare/temperature-proxy/src/index.js \
  cloudflare/temperature-proxy/README.md \
  cloudflare/temperature-proxy/wrangler.toml \
  version.json

cd cloudflare/temperature-proxy

npx wrangler@latest whoami
npx wrangler@latest d1 list
npx wrangler@latest d1 migrations list \
  qualita-aria-tree-events \
  --remote \
  --config ./wrangler.toml

curl -sS \
  "https://qualita-aria-temperature.fabzip.workers.dev/health?t=$(date +%s)"
```

Confrontare quindi:

| Elemento | Locale | Remoto |
| --- | --- | --- |
| Versione app | `version.json` | GitHub Pages |
| Versione Worker | `src/index.js` | `/health` |
| Migrazioni | cartella `migrations` | `wrangler d1 migrations list --remote` |
| Cron | `wrangler.toml` | output deploy |
| Eventi | JSON di fallback | `/v1/trees/events` |
| Cache | `service-worker.js` | browser/PWA |

Una nuova modifica deve iniziare solo dopo questo confronto.

Verifica pacchetto del 21 novembre 2026: `wrangler 4.166.0 deploy --dry-run --config ./wrangler.jsonc` riuscito (36,57 KiB, gzip 8,77 KiB), senza deploy remoto.
