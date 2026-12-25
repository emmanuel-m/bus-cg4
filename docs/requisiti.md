# Requisiti – Bus CG4

Che cosa deve fare il progetto e perché. Ogni voce si legge da sola: il requisito, il perché, le alternative
scartate, lo stato con la data. Gli id `Rnnn` non si rinumerano mai: una voce nuova prende il primo numero libero.
Ricostruiti a posteriori il 04/12/2026 dal progetto e dalle decisioni della v1. La copia per i commenti è
`requisiti.xlsx`, generata da `scripts/requisiti-xlsx.py`.

## Glossario

- **Corsa**: il viaggio della linea Castel Gandolfo 4 (CG4) che parte alle 07:10 dal capolinea di Castel Gandolfo e
  arriva alle 08:15, nei giorni di scuola. Nel GTFS ha l'id `Csgf4_SCOL_LU_VE_001` e 13 fermate, numerate da 0 a 12.
- **GTFS**: il formato pubblico degli orari dei trasporti. Quello della rete UdR 4 (Castelli Romani) sta nel repo
  GitHub `astral-spa/UDR4`.
- **Tempo reale**: lo stato della corsa in questo momento (in attesa o in viaggio, ritardo in secondi, prossima
  fermata, ultimo segnale). Viene da un servizio non ufficiale, un «proxy» di un privato sopra le API di Astral.
- **Fermata scelta**: la fermata che chi usa l'app ha indicato su quel telefono.
- **Controllo**: il programma che ogni mattina di scuola gira su GitHub Actions, legge il tempo reale una volta al
  minuto e manda le notifiche.
- **Lettura** (nel codice «foto»): una risposta del tempo reale salvata dal controllo.
- **Argomento FCM**: un canale di Firebase Cloud Messaging; chi si iscrive riceve tutti i messaggi mandati lì.
- **File dei ritardi**: `ritardi-cg4.csv`, una riga per mattina.

## Scopo e perimetro

### R001 Seguire la sola corsa del mattino della CG4
- **Requisito:** l'app e il controllo seguono una sola corsa, quella delle 07:10 della CG4 nei giorni di scuola.
- **Perché:** è l'unica corsa che serve. Il sito ufficiale (udr4.astralspa.it) è confuso e non avvisa.
- **Scartato:** altre linee e altre corse; il ritorno, che non ha una corsa da seguire (vedi R003).
- **Stato:** In funzione (03/12/2026).

### R002 App Android nativa a sé, iOS non ostacolato
- **Requisito:** un'app Expo/React Native separata. Per ora solo Android, ma senza scelte che impediscano iOS: codice
  nativo generato (CNG), `Platform.OS` per le API solo Android, `ios.bundleIdentifier` impostato.
- **Perché:** riusa strumenti, firma e lezioni di un'app già fatta; iOS arriverà poi.
- **Scartato:** pagina web o PWA, perché il servizio del tempo reale rifiuta i browser che non sono siti Astral e
  servirebbe un proxy nostro; una scheda dentro un'altra app, perché l'utente vuole un'app separata.
- **Stato:** In funzione su Android (03/12/2026); iOS Aperto.

### R003 Che cosa l'app non fa
- **Requisito:** niente «esci di casa entro…», niente storico o statistiche nell'app, niente widget, niente mappa
  geografica, niente altre linee, niente account o profili. Il ritorno c'è (R036–R040).
- **Perché:** lo storico serve solo a chi lo analizza e sta nei file dei ritardi. La mappa geografica è impossibile
  senza coordinate GPS nel tempo reale e richiederebbe una chiave Google. Le altre cose sono state scartate
  dall'utente. Il ritorno era escluso finché le corse CG4 del pomeriggio andavano verso le scuole (registrazione del
  03/12/2026); dal GTFS del 14/12/2026 ci sono tre corse dal liceo, quattro dal 21/12/2026.
- **Scartato:** —
- **Stato:** Deciso (03/12/2026). Cambiato il 12/12/2026: il ritorno entra.

### R004 Nessun account, nessun server nostro, nessun dato dei telefoni
- **Requisito:** l'app non chiede di registrarsi; non c'è un server del progetto; nessun dato dei telefoni (fermata,
  identificativi) viene salvato fuori dal telefono.
- **Perché:** semplicità e privacy; funziona uguale con 2 o 200 telefoni.
- **Scartato:** una lista di telefoni destinatari delle notifiche, con codici da copiare.
- **Stato:** In funzione (03/12/2026).

## Dati

### R005 Orari dal GTFS pubblico, incorporati nell'app
- **Requisito:** fermate, orari e calendario dei giorni di scuola si generano dal GTFS con
  `npx tsx scripts/genera-orari.ts` in `src/logica/orari.json` e si incorporano alla build. Se gli orari sono
  scaduti l'app lo dice; se la corsa non si trova più, lo dice come «corsa non trovata».
- **Perché:** gli orari cambiano di rado e così l'app funziona anche se il GTFS non è raggiungibile.
- **Scartato:** scaricare il GTFS dall'app a ogni avvio (più lento, un punto di guasto in più).
- **Stato:** In funzione (03/12/2026). Dal 14/12/2026 il GTFS nuovo cambia id e orari della corsa del mattino
  (arrivo al liceo 08:00 invece di 08:15): `orari.json` ha l'id in vigore in `tripId` e quelli dei GTFS precedenti
  in `altriTripId`, perché il tempo reale potrebbe usarli ancora; la corsa si cerca prima con l'id in vigore. Lo
  script accetta una data (`genera-orari.ts AAAAMMGG`) per preparare gli orari prima che entrino in vigore. Gli
  orari attuali valgono fino all'08/06/2027. Dal 21/12/2026 (GTFS «orario13dic correzioni», caricato il 18/12) la
  mattina non cambia; il ritorno ha la prima corsa alle 13:00 invece che alle 13:10 e una corsa in più alle 14:40.
  Dal 24/12/2026 un GTFS nuovo arriva nel repo da solo (R043); per l'app serve comunque una build.

### R043 Sentinella degli orari
- **Requisito:** ogni notte un'Action (`.github/workflows/orari.yml`, 03:30 UTC) rigenera gli orari dal GTFS in
  vigore quel giorno. Se sono uguali a quelli nel repo (a parte la data di generazione e il nome del file GTFS) non
  fa nulla. Se cambiano: verifica dei tipi e test, commit in `main`, e una issue «Orari nuovi dal GTFS …: serve una
  build dell'app» con il riassunto delle corse. Prima del commit un controllo di plausibilità ferma tutto, senza
  toccare `main`, se nella corsa del mattino cambiano il numero o i codici delle fermate, se la partenza si sposta di
  più di 15 minuti, se il calendario non ha giorni futuri, o se in una corsa del ritorno che resta cambiano le
  fermate; lo stesso se la corsa non si trova o i test falliscono. Per un GTFS già caricato che entra in vigore più
  avanti e cambia gli orari, una issue di preavviso «GTFS in arrivo: … (dal …)», una sola volta, che dice anche se
  il cambio andrà fatto a mano.
- **Perché:** a dicembre 2026 Astral ha cambiato gli orari due volte (14/12 e 21/12) e nessuno se ne accorgeva da
  solo: finché qualcuno non guardava, controllo e app usavano gli orari vecchi senza dirlo. Così il controllo è
  giusto entro un giorno e l'avviso arriva per mail da GitHub. Le fermate del mattino sono protette perché i
  telefoni salvano la fermata scelta come posizione nell'elenco e il file dei ritardi ha una colonna per fermata.
- **Scartato:** orari scaricati dall'app senza build (tocca schermate, preferenze e notifiche ad app chiusa per
  risparmiare due o tre build l'anno; si può aggiungere dopo); solo un avviso senza rigenerare (il controllo
  resterebbe sbagliato finché qualcuno non interviene); commit senza controllo di plausibilità.
- **Stato:** Deciso (24/12/2026), dalla 1.3.0. Le issue sono pubbliche come il repo e contengono solo dati del GTFS.

### R006 Tempo reale dal servizio non ufficiale, con controllo della forma
- **Requisito:** il tempo reale si legge da `https://udr-realtime.antonini1971.workers.dev/corse`. Ogni risposta si
  controlla: se la forma non è quella attesa diventa un errore «formato non valido», mai dati inventati. Gli stati
  sconosciuti si mostrano come tali. Le fermate soppresse si accettano come indici, id o nomi.
- **Perché:** il servizio non è documentato e può cambiare o sparire.
- **Scartato:** accesso ufficiale alle API Astral, che sono private (servirebbe un accordo).
- **Stato:** In funzione (03/12/2026).

### R007 Non sovraccaricare il servizio del tempo reale
- **Requisito:** al massimo una richiesta ogni 30 secondi dall'app aperta, e una al minuto dal controllo; timeout di
  15 secondi. Nei giorni senza corse, né andata né ritorno, l'app scarica una volta all'apertura (e quando torna in
  primo piano), poi solo con «Aggiorna»; se resta aperta fino a un giorno con corse riparte da sola. Con gli orari
  scaduti il calendario non lo sa e l'app continua ogni 30 secondi.
- **Perché:** il servizio è gestito da un privato, gratis.
- **Scartato:** aggiornamento più frequente; fermarsi anche lontano dagli orari delle corse nei giorni di scuola (con una
  corsa molto in ritardo l'app smetterebbe di aggiornarsi proprio quando serve).
- **Stato:** In funzione (03/12/2026). Dalla 1.3.0 (24/12/2026) lo scaricamento è uno solo per tutte le schede; dalla
  1.1.0 alla 1.2.0 ogni scheda aperta faceva la sua richiesta, quindi fino a due ogni 30 secondi. La pausa nei giorni
  senza corse (deciso il 25/12/2026) è nel codice dopo la 1.3.0: arriva sui telefoni con la prossima build.

### R008 Ora sempre di Roma
- **Requisito:** ogni calcolo di data e ora usa il fuso `Europe/Rome`, mai l'ora della macchina.
- **Perché:** il controllo gira su GitHub in UTC e il telefono potrebbe essere in un altro fuso; nel giorno del cambio
  d'ora gli errori sarebbero di un'ora.
- **Scartato:** —
- **Stato:** In funzione (03/12/2026).

### R009 Segnale perso e fine corsa
- **Requisito:** una corsa vista in viaggio che torna «in attesa» è un segnale perso, non una corsa non partita: resta
  in viaggio con l'ultimo dato e l'avviso di segnale vecchio. La corsa si considera conclusa solo dopo 3 letture di
  fila in cui non compare.
- **Perché:** visto davvero il 03/12/2026; una sola risposta vuota a metà viaggio chiudeva la corsa per sbaglio.
- **Scartato:** chiudere la corsa alla prima assenza.
- **Stato:** In funzione (03/12/2026).

## Schermata

### R010 Il riquadro della fermata scelta
- **Requisito:** in alto, in grande, l'orario stimato alla fermata scelta (orario programmato più il ritardo reale) e
  fra quanti minuti. Se il bus è già passato lo dice, con l'orario stimato del passaggio.
- **Perché:** è la sola cosa che serve sapere a colpo d'occhio la mattina.
- **Scartato:** —
- **Stato:** In funzione (03/12/2026).

### R011 Il ritardo si evidenzia, l'anticipo no
- **Requisito:** da 1 minuto in su si scrive «in ritardo di N min»; da 5 minuti l'etichetta del riquadro diventa
  «In ritardo» in ambra, mai rosso (R041; fino alla 1.1.0 era tutto il riquadro arancione). Fra −1 e +1 è «in orario». L'anticipo si scrive in testo neutro, senza colore.
- **Perché:** scelta dell'utente; il rosso è riservato agli errori.
- **Scartato:** evidenziare l'anticipo nell'app (rimandato, vedi R025 per la notifica).
- **Stato:** In funzione (03/12/2026). Evidenza dell'anticipo nell'app: Aperto.

### R012 La linea con tutte le fermate
- **Requisito:** sotto il riquadro, le 13 fermate con l'orario; quelle passate segnate, il bus segnato prima della
  prossima fermata, la fermata scelta con la stella piena e in grassetto (R020), le fermate soppresse barrate.
- **Perché:** dà la posizione del bus senza una mappa (R003).
- **Scartato:** mappa geografica.
- **Stato:** In funzione (03/12/2026).

### R013 Stati distinti, mai «in orario» senza dati
- **Requisito:** la schermata distingue con un testo chiaro, non solo con il colore: oggi la corsa non c'è (con la
  prossima corsa); non ancora partito; non risulta partito (ancora in attesa 5 minuti dopo la partenza programmata, 15 per il
  ritorno, R036); in viaggio; segnale vecchio oltre 5 minuti; già passato dalla fermata scelta; corsa conclusa; la corsa non compare
  nei dati; stato sconosciuto. «Non risulta partito» si dice solo se il servizio dà la corsa in attesa; se la corsa
  manca si dice che non compare.
- **Perché:** il guasto peggiore sarebbe rassicurare quando non ci sono dati.
- **Scartato:** —
- **Stato:** In funzione (03/12/2026). Una corsa mai vista in viaggio resta «non compare nei dati» fino a 30 minuti
  dopo l'arrivo programmato, e solo dopo diventa «conclusa»: deciso il 24/12/2026 (prima era annotato come
  scostamento dal progetto), perché in quattro mattine su nove il tempo reale non ha mostrato il bus e «conclusa»
  direbbe più di quanto si sa.

### R014 Si vede sempre a quando risalgono i dati
- **Requisito:** in cima sono sempre visibili l'ora dell'ultima risposta riuscita e l'ora dell'ultimo segnale del
  bus. Oltre 2 minuti la scritta diventa un avviso. Dopo un errore i dati precedenti restano solo se marcati come
  vecchi; se sono di un altro giorno non si mostrano. Se il servizio dà dati vecchi di oltre 3 minuti, si avvisa.
  Nei giorni senza corse (R007) questi due avvisi non compaiono: l'app non aggiorna più da sola e non c'è un bus da seguire.
- **Perché:** mostrare dati vecchi come attuali è un fallimento anche se l'app «funziona».
- **Scartato:** —
- **Stato:** In funzione (03/12/2026).

### R015 Errori spiegati, con «Riprova»
- **Requisito:** ogni errore ha un messaggio in italiano semplice e il tasto «Riprova»: telefono senza rete, servizio
  che non risponde, errore del servizio, formato cambiato, orologio del telefono sbagliato, orari scaduti, errore
  imprevisto (con «Riparti»). Dopo errori consecutivi l'app riprova da sola con pause crescenti fino a 2 minuti, e
  subito quando torna la rete.
- **Perché:** richiesta dell'utente: gestire tutti i casi e dire che cosa fare.
- **Scartato:** —
- **Stato:** In funzione (03/12/2026).

### R016 Aggiornamento
- **Requisito:** tasto «Aggiorna» e aggiornamento automatico ogni 30 secondi, solo con l'app in primo piano e nei giorni
  con corse (R007).
  Toccare una notifica apre l'app.
- **Perché:** come il sito Astral; in background non serve e consumerebbe batteria.
- **Scartato:** —
- **Stato:** In funzione (03/12/2026).

### R017 Fermata scelta su ogni telefono, nessuna predefinita
- **Requisito:** ciascuno sceglie la propria fermata fra le 13; si salva solo sul telefono. Nel codice non c'è una
  fermata predefinita: al primo avvio l'app chiede quale scegliere. Il cambio vale subito, anche per le notifiche.
- **Perché:** due persone, due telefoni, esigenze diverse; il repo è pubblico e una fermata predefinita direbbe dove
  aspetta il bus chi usa l'app.
- **Scartato:** fermata predefinita nel codice; fermata configurata nel controllo.
- **Stato:** In funzione (03/12/2026).

### R018 La fermata si sceglie solo dal comando a destra
- **Requisito:** sulla linea la fermata si sceglie solo toccando la stella a destra della riga (area di 48 dp); nelle
  Impostazioni solo toccando il pallino a destra. Toccare il nome non fa nulla.
- **Perché:** scorrendo la lista capitava di cambiare fermata per sbaglio toccando una riga.
- **Scartato:** riga intera toccabile (causa del problema); conferma con un dialogo a ogni scelta (un passo in più;
  resta il ripiego se gli sbagli continuano); pressione lunga (poco scopribile).
- **Stato:** In funzione dalla versione 1.0.1 (04/12/2026).

### R019 Barra in basso: Andata, Ritorno, Impostazioni
- **Requisito:** tre schede nella barra in basso: Andata (la corsa del mattino), Ritorno (le corse dal liceo) e
  Impostazioni (fermata dell'andata, orario e fermata del ritorno, notifiche, stato dell'iscrizione, versione,
  fonte dei dati).
- **Perché:** con il ritorno ci sono due corse da guardare; la barra era prevista per questo.
- **Scartato:** una sola schermata con l'ingranaggio per le Impostazioni (fino alla 1.0.2).
- **Stato:** In funzione (03/12/2026). Barra in basso dal 12/12/2026 (versione 1.1.0).

### R020 Aspetto
- **Requisito:** si segue il design system delle app di famiglia (il `DESIGN.md` del modello `template-app-expo`): React Native Paper
  (Material 3), font di sistema, tema e mattoncini (`ui.tsx`) copiati dal modello. Aspetto «Quaderno e penne»: fondo
  neutro, riquadri bianchi (in scuro grafite) con bordo sottile e senza ombre; il blu penna `#1F3A93` solo per ciò che
  si tocca; il colore dice lo stato con un'etichetta a evidenziatore (R041); rosso solo per errori veri, ambra per
  ritardi, dati vecchi e «non visto partire»; spaziature multiple di 4, angoli 12. Le fermate sono una linea del
  tempo: orari incolonnati a sinistra, tratto pieno per le fermate passate e tratteggiato per quelle da fare, la
  fermata scelta in grassetto con il pallino più grande e la stella piena, senza fondo colorato.
- **Perché:** richiesta dell'utente: coerenza con le altre app di famiglia, contrasto leggibile, un aspetto sobrio da
  strumento di cui fidarsi (niente «blu su blu»).
- **Scartato:** palette verde iniziale; riquadro della corsa blu pieno e riga della fermata azzurra (fino alla 1.1.0).
- **Stato:** In funzione (03/12/2026). Allineato al modello di famiglia il 12/12/2026. Aspetto «Quaderno e penne» dal
  12/12/2026, per la versione dopo la 1.1.0.

### R041 Etichetta di stato in cima al riquadro della corsa
- **Requisito:** il riquadro della corsa apre con una parola di stato su una banda d'evidenziatore: «In viaggio»
  (verde), «Segnale perso» / «Posizione incerta» quando il segnale del bus manca o è vecchio (R013), «In ritardo»
  dalla soglia di R011 in su, «Non risulta partito» (al ritorno «Non visto partire»), «Non nei
  dati» (ambra), «In attesa», «Già passato», «Conclusa», «Nessuna corsa», «Stato sconosciuto» (grigio). Con dati
  vecchi (dopo un errore o con l'avviso di freschezza di R014) l'etichetta è sempre «Dati vecchi» grigia, al posto
  della riga «ULTIMI DATI (non aggiornati)».
- **Perché:** l'utente vuole capire lo stato per primo, a colpo d'occhio; la parola c'è sempre, non solo il colore.
- **Scartato:** pallino colorato accanto alla parola (progetto del 12/12/2026, sostituito dall'evidenziatore);
  riquadro tutto colorato.
- **Stato:** In funzione (12/12/2026), per la versione dopo la 1.1.0.

## Controllo e notifiche

### R021 Il controllo su GitHub Actions
- **Requisito:** ogni giorno di scuola un'Action legge il tempo reale una volta al minuto dalle 06:40 a fine corsa, al
  massimo fino alle 09:30. Esce subito se oggi la corsa non c'è o se è fuori orario. Se riparte nello stesso giorno
  rilegge le letture già fatte e non rimanda le notifiche. Un errore di git a metà mattina non lo ferma.
- **Perché:** le notifiche devono arrivare anche con l'app chiusa e in tempo: un'app in background gira troppo di
  rado su Android. Le 06:40 servono a vedere le partenze in anticipo.
- **Scartato:** notifiche generate dall'app in background; repo privato con controllo ogni 5 minuti (i minuti di
  Actions sono limitati, notifiche in ritardo); servizio esterno a pagamento.
- **Stato:** In funzione (03/12/2026).

### R022 L'avvio del controllo
- **Requisito:** l'avvio principale è esterno: cron-job.org alle 06:30 ora di Roma, lunedì–venerdì, con una chiamata
  `workflow_dispatch` all'API di GitHub. I cron di GitHub (06:35 ora solare e legale) restano di riserva. Un solo
  controllo al giorno: chi parte dopo trova il segno di fine (`log/<data>.fine`) o aspetta per `concurrency`. Il
  primo del mese un commit «Controllo attivo» impedisce che GitHub spenga i cron d'estate. Che il controllo sia
  davvero partito lo guarda il guardiano (R044).
- **Perché:** il 04/12/2026 il cron di GitHub non è partito affatto, e GitHub dichiara che può saltare.
- **Scartato:** solo cron di GitHub; avvio dal PC di casa (che può essere spento).
- **Stato:** In funzione (04/12/2026), provato con un giro di prova; primo giro vero da verificare il 07/12/2026. La
  chiave di GitHub usata da cron-job.org scade intorno al 05/12/2027.

### R023 Notifiche a un argomento comune, decide il telefono
- **Requisito:** il controllo manda un messaggio «solo dati», ad alta priorità, all'argomento FCM `cg4-mattina`; ogni
  app è iscritta e decide da sé se mostrarlo, in base alla fermata scelta e a ciò che ha già mostrato quella mattina.
  I messaggi si gestiscono anche ad app chiusa.
- **Perché:** GitHub non conosce la fermata di nessuno (R017, R004); funziona per qualsiasi numero di telefoni.
- **Scartato:** notifiche con testo già scritto dal controllo e un argomento per fermata (era il ripiego, non è
  servito: la ricezione ad app uccisa è stata verificata).
- **Stato:** In funzione (03/12/2026). Noto: i messaggi durano 10 minuti, quindi un «sta arrivando» trattenuto dal
  risparmio energetico può arrivare tardi.

### R024 Quali notifiche e quando
- **Requisito:** quattro avvisi:
  - **partito**, alla prima lettura in viaggio (con il testo «Bus in viaggio» se il bus è già oltre le prime
    fermate, R025);
  - **non risulta partito**, se alle 07:15 la corsa è ancora in attesa o assente;
  - **in ritardo**, quando il ritardo arrotondato al minuto arriva a 5 minuti (da 4 min 30 s, nello stesso
    momento in cui l'app scrive «In ritardo», R011), ripetuto solo se cresce di altri 5;
  - **sta arrivando**, quando la prossima fermata è a 2 fermate o meno dalla fermata scelta.

  Ognuno al massimo una volta per mattina per telefono; «in ritardo» e «sta arrivando» non partono più dopo che il bus
  ha passato la fermata scelta.
- **Perché:** sapere in tempo se uscire, senza avvisi doppi o inutili.
- **Scartato:** «esci di casa entro…».
- **Stato:** In funzione (03/12/2026). Noti: se il controllo parte tardi, «partito» usa l'ora in cui lo vede; un
  avvio a mano dopo l'arrivo previsto può mandare «non risulta partito». Dalla 1.3.0 (24/12/2026) la soglia del
  ritardo usa il minuto arrotondato; fino alla 1.2.0 scattava a 5 minuti pieni, dopo l'etichetta dell'app.

### R025 La notifica di partenza dice l'anticipo o il ritardo
- **Requisito:** la notifica di partenza dice a che ora il bus è partito dal capolinea e di quanto rispetto alle 07:10:
  «Partito dal capolinea alle HH:MM, N min in anticipo / N min in ritardo / in orario». La precisione è di circa un
  minuto. Se però alla prima lettura in viaggio il bus è già oltre le prime fermate (la prossima fermata è la terza
  o una successiva), l'ora della lettura non è l'ora di partenza, e la notifica non la afferma: «Bus in viaggio, N
  min in anticipo / N min in ritardo / in orario», con lo scarto preso dal ritardo dichiarato dal servizio, e sotto
  «Visto alle HH:MM verso {fermata}. A {fermata scelta} verso le HH:MM.» (oppure «…, già oltre la tua fermata.»).
  In questo caso il ritardo lo dice già questa notifica: «in ritardo» (R024) parte solo se cresce di altri 5 minuti.
- **Perché:** il bus passa spesso in anticipo; chi aspetta vuole saperlo appena parte. Dai log il tempo reale mostra
  il bus quasi sempre già in viaggio: il 10/12/2026 è comparso alle 07:12 verso la quarta fermata con 4,6 minuti di
  anticipo, e la notifica diceva «Partito dal capolinea alle 07:12, 2 min in ritardo». Al ritorno succede ogni
  giorno (R036).
- **Scartato:** una notifica separata solo per l'anticipo (due notifiche per lo stesso fatto); stimare l'ora di
  partenza da orario programmato e scarto (un dato ricavato, mai osservato).
- **Stato:** In funzione dalla versione 1.0.1 (04/12/2026). Cambia una decisione del 03/12/2026, che rimandava ogni
  avviso sull'anticipo. «Bus in viaggio»: deciso il 24/12/2026, dalla 1.3.0; il controllo manda la prossima fermata
  nel messaggio di partenza, e i telefoni con la 1.2.0 continuano a mostrare «Partito … alle …».

### R026 Avviso unico se il servizio non risponde
- **Requisito:** se il controllo non riesce a leggere il tempo reale per 10 minuti di fila, manda una sola notifica:
  le notifiche di oggi potrebbero mancare. Se il controllo stesso è fermo quando il guardiano guarda, questo lo
  rilancia (R044), e solo se il rilancio non riesce i telefoni ricevono questo stesso avviso.
- **Perché:** il silenzio non deve sembrare «tutto bene».
- **Scartato:** —
- **Stato:** In funzione (03/12/2026). Decisione cambiata il 24/12/2026: prima, se il controllo non partiva, nessuna
  notifica (l'app lo rendeva evidente solo con l'ora dei dati, R014).

### R044 Guardiano del controllo
- **Requisito:** nei giorni con corse, alle 06:50 (mattina) e alle 12:55 (ritorno), un'Action
  (`.github/workflows/guardiano.yml`, avviata da cron-job.org con i cron di GitHub di riserva) guarda se il controllo
  della fascia è in corso o ha già finito. Se è fermo lo rilancia, aspetta 10 minuti e riguarda. Ogni volta che ha
  dovuto rilanciarlo il job finisce in errore, così GitHub manda la mail. Solo se dopo l'attesa il controllo è ancora
  fermo, i telefoni ricevono una volta l'avviso di R026. Nei giorni senza corse e fuori dalla finestra (mattina
  06:45–09:30; ritorno dalle 12:50 a 60 minuti dopo l'ultimo arrivo) esce senza fare nulla. Contano solo i giri veri
  della stessa fascia, riconosciuti dal nome (`run-name` di `controllo.yml`). Se GitHub non risponde alle letture il
  controllo si considera fermo.
- **Limiti:** guarda una volta per fascia: un controllo che cade più tardi non viene rilanciato, e se cade dopo un
  rilancio non arriva una seconda mail. Guardiano e controllo dipendono tutti e due da cron-job.org e dalla chiave
  GitHub che usa: se il sito è fermo o la chiave è scaduta mancano entrambi, perché i cron di GitHub a dicembre 2026
  sono partiti con ore di ritardo.
- **Perché:** se il controllo non parte o cade a metà, sul telefono c'è solo silenzio, che sembra «tutto bene»; le
  mail di cron-job.org e di GitHub possono essere lette troppo tardi. Il rilancio alle 06:50 fa ancora in tempo.
- **Scartato:** avvisare i telefoni a ogni intervento (allarme anche quando il rilancio risolve); solo la mail (chi
  aspetta il bus non saprebbe nulla); un sorvegliante su un altro servizio (un conto e una chiave in più per un caso
  raro: se è GitHub a essere fermo, è fermo anche il guardiano).
- **Stato:** Deciso (24/12/2026). L'avviso riusa il messaggio «servizio giù», l'unico adatto che le app installate
  conoscono: il titolo parla del tempo reale, non del controllo. Un testo apposta richiede una build dell'app.

### R027 Le notifiche sul telefono
- **Requisito:** canale Android «Bus» con suono; un interruttore in Impostazioni per spegnerle su quel telefono; se il
  permesso è negato, le Impostazioni lo dicono con il tasto per aprire le impostazioni di Android; lo stato
  dell'iscrizione è visibile, con «Riprova» se non è riuscita.
- **Perché:** senza suono le notifiche passano inosservate (lezione di un'app precedente); chi non le vuole le spegne.
- **Scartato:** —
- **Stato:** In funzione (03/12/2026).

## Registro dei ritardi

### R028 Registro grezzo di ogni mattina
- **Requisito:** il controllo salva ogni lettura (ora, stato, ritardo, prossima fermata, avanzamento, segnale, targa,
  soppresse) in `log/<data>.jsonl` nel repo, con un commit circa ogni 10 minuti e uno a fine corsa.
- **Perché:** dati per verificare se gli orari pubblicati sono sbagliati; i dati restano su GitHub anche se il PC
  è spento.
- **Scartato:** un commit a ogni minuto.
- **Stato:** In funzione (03/12/2026).

### R029 Una riga al giorno nel file dei ritardi
- **Requisito:** a fine controllo una riga in `ritardi-cg4.csv`: data, corsa nel calendario, partito sì/no, partenza
  osservata, anticipo e ritardo alla partenza, ritardo a ciascuna delle 13 fermate, massimi di ritardo e anticipo,
  letture riuscite, note. Separatore `;`, UTF-8 con BOM, virgola decimale.
- **Perché:** si apre in Excel italiano; il ritardo a tutte le fermate evita di indicare nel repo pubblico la fermata
  di qualcuno.
- **Scartato:** solo la fermata della famiglia.
- **Stato:** In funzione (03/12/2026). Dalla 1.3.0 (24/12/2026), se alla prima lettura in viaggio il bus è già
  oltre le prime fermate (R025), `partenza_osservata` e `anticipo_partenza_min` restano vuote e la nota dice «visto
  in viaggio alle HH:MM verso la fermata N»; `ritardo_partenza_min` resta il ritardo dichiarato a quella lettura.
  Vale anche per il file del ritorno (R038). Le righe già scritte non si riscrivono: fino al 24/12/2026 quelle due
  colonne possono contenere l'ora della prima lettura in viaggio invece della partenza.

### R030 Copia del file dei ritardi su Drive
- **Requisito:** l'attività pianificata «Bus CG4 - copia ritardi» del PC, alle 17:50 o appena possibile, aggiorna il
  repo e copia `ritardi-cg4.csv` nella cartella Drive dell'utente.
- **Perché:** l'utente consulta il file da Drive.
- **Scartato:** copiare anche i documenti di lavoro (dal 04/12/2026 hanno un loro repo privato).
- **Stato:** In funzione (03/12/2026; cambiata il 04/12/2026).

## Privacy, sicurezza e qualità

### R031 Repo pubblico senza dati personali
- **Requisito:** nei file tracciati non compaiono la fermata, i nomi, la scuola o l'organizzazione Sentry di chi usa
  l'app. I documenti con dati personali (progetto, piani, HANDOFF) stanno in una cartella di lavoro privata a parte.
- **Perché:** il repo è pubblico perché GitHub Actions è gratuito senza limiti solo così (R021); dire dove aspetta il
  bus una persona sarebbe un rischio.
- **Scartato:** repo privato (vedi R021); `docs/` ignorata da git, com'era fino al 04/12/2026, che lasciava il repo
  senza documentazione.
- **Stato:** In funzione (04/12/2026). Nella storia git già pubblicata restano alcuni riferimenti: riscriverla è una
  scelta dell'utente, Aperta.

### R032 Segreti fuori dal repo
- **Requisito:** `google-services.json`, la chiave del service account Firebase e i file `.env` sono esclusi da git.
  La chiave sta nel segreto `FCM_SERVICE_ACCOUNT` dell'Action; se non è valida i log danno un messaggio fisso, mai
  pezzi della chiave.
- **Perché:** il repo e i log delle Action sono pubblici.
- **Scartato:** —
- **Stato:** In funzione (03/12/2026).

### R033 Errori dai telefoni con Sentry, con privacy
- **Requisito:** gli errori dell'app vanno a Sentry senza dati personali, schermate o testi digitati; delle richieste
  resta l'URL senza parametri. Senza DSN Sentry resta spento.
- **Perché:** sapere quando l'app si rompe sui telefoni, senza raccogliere niente di personale.
- **Scartato:** —
- **Stato:** Deciso, in parte in funzione: spento finché l'utente non crea il progetto Sentry (04/12/2026).

### R034 Qualità: logica testata, lezioni Android
- **Requisito:** la logica (stato, eventi, testi, decisioni sulle notifiche, file dei ritardi) sta in funzioni pure,
  condivise fra app e controllo e coperte da test che usano risposte vere salvate in `test/fixtures/`. Prima di ogni
  build: verifica dei tipi, lint e test. Le lezioni di `LEZIONI-APP-ANDROID.md` valgono come requisiti.
- **Perché:** i casi difficili (cambio d'ora, salti di fermate, dati di ieri) non si provano a mano.
- **Scartato:** —
- **Stato:** In funzione (03/12/2026), 107 test alla versione 1.0.1.

### R035 Distribuzione
- **Requisito:** l'APK si firma con la chiave delle app di famiglia e si installa a mano da Drive. Ogni versione alza
  `version` e `android.versionCode`, così si installa sopra la precedente.
- **Perché:** due telefoni; il Play Store non serve per ora.
- **Scartato:** —
- **Stato:** In funzione (04/12/2026). Pubblicazione su Google Play per chiunque usi la linea: Aperta. Prima servono
  il permesso di chi gestisce il servizio del tempo reale o un accesso ufficiale, un nome e una grafica che non
  sembrino ufficiali, un'informativa privacy.

## Ritorno

### R036 Notifiche del ritorno
- **Requisito:** per la corsa del ritorno scelta per oggi il telefono mostra «Ritorno: partito dal liceo alle
  {hh:mm}, {scarto}» (con l'orario stimato alla fermata del ritorno; «Ritorno: bus in viaggio, {scarto}» quando il
  bus è visto già oltre le prime fermate, cioè quasi sempre, R025), «Ritorno: bus in ritardo di N min», «Ritorno:
  il bus sta arrivando» e il «servizio giù». Se 15 minuti dopo la partenza programmata la corsa non risulta in
  viaggio: «Ritorno: il tempo reale non vede partire il bus delle {partenza}» / «Può viaggiare senza segnale: chiedete a
  chi è sul bus». Nella scheda Ritorno lo stesso caso si intitola «Il tempo reale non lo vede partire».
- **Perché:** al ritorno conta sapere presto se il bus non passa, per andare a prendere chi doveva salire; ma il tempo reale a volte
  non vede partire il bus (il 7 e l'11/12 la corsa del mattino è rimasta «in attesa»), quindi l'avviso non afferma
  che il bus non è partito. I 15 minuti (invece dei 5 dell'andata) vengono dai giri dal 14 al 18/12: il tempo reale
  ha mostrato in viaggio le corse dal liceo solo 7–13 minuti dopo la partenza, già oltre la fermata 2 e in anticipo;
  con 5 minuti l'avviso sarebbe stato falso 8 volte su 8.
- **Scartato:** testo deciso «il bus non è partito» (finché non si sa quanto spesso il tempo reale sbaglia); avvisi
  per le corse che non si prendono; soglia di 5 minuti (falsi allarmi quasi ogni giorno) o di 12 (falso il 16/12);
  togliere l'avviso (nei giorni in cui il tempo reale non mostra nulla è l'unico segnale).
- **Stato:** Deciso (12/12/2026), soglia a 15 minuti il 19/12/2026. Si rivede il testo dopo qualche «non visto
  partire» verificato con chi era sul bus.

### R037 Orario settimanale del ritorno
- **Requisito:** nelle Impostazioni, per ogni giorno da lunedì a venerdì, la corsa del ritorno (le partenze di quel
  giorno della settimana nel calendario, la 15:35 solo lunedì e venerdì) oppure «nessuna». Una corsa si identifica
  con l'ora di partenza dal liceo; il telefono riconosce come sua la corsa di un messaggio entro 15 minuti dall'ora
  scelta. Se una scelta salvata non c'è più fra le partenze, l'app lo dice. Senza scelta per oggi, nessuna notifica
  del ritorno.
- **Perché:** l'uscita da scuola cambia nei vari giorni; si imposta una volta. L'id GTFS cambia fra un GTFS e
  l'altro (è successo il 14/12), l'ora di partenza no, o di poco.
- **Scartato:** «oggi torno alle…» per il singolo giorno (idea per dopo).
- **Stato:** Deciso (12/12/2026).

### R038 Controllo del pomeriggio e file dei ritardi del ritorno
- **Requisito:** un secondo avvio del controllo alle 12:45 (cron-job.org, fascia `ritorno`; alle 13:00 fino al 18/12/2026) segue in un solo giro
  tutte le corse del ritorno del giorno: ciascuna da 10 minuti prima della partenza finché si chiude come la mattina
  o, al più tardi, 60 minuti dopo l'arrivo programmato. Passata quell'ora dall'arrivo dell'ultima corsa, la scheda
  Ritorno mostra il prossimo giorno con corse (dalla 1.3.0; prima restava su oggi fino a mezzanotte). Log `log/<data>-ritorno.jsonl` e `.fine`; a fine giro una
  riga per corsa in `ritardi-cg4-ritorno.csv` (colonna `corsa` dopo la data, `partito` = `si` | `non_visto` |
  `sconosciuto`), copiato in Drive come quello del mattino. Il file del mattino non cambia.
- **Perché:** l'utente vuole statistiche su tutte le corse del ritorno, anche quelle che non si prendono; un
  solo avvio in più da sorvegliare.
- **Scartato:** un avvio per corsa (tre job in più); un solo controllo dalle 06:30 alle 16:45 (oltre le 6 ore di
  GitHub).
- **Stato:** Deciso (12/12/2026).

### R039 Argomento delle notifiche del ritorno separato
- **Requisito:** i messaggi del ritorno vanno all'argomento FCM `cg4-ritorno` con
  `{ v: 1, data, ritorno: true, corsa, evento }`; quelli del mattino restano su `cg4-mattina` con lo stesso formato.
  L'app si iscrive a entrambi; «Notifiche attive» vale per tutti e due.
- **Perché:** i telefoni con l'app vecchia, iscritti solo a `cg4-mattina`, leggerebbero i messaggi del ritorno come
  eventi del mattino; con un argomento separato non li ricevono e continuano a ricevere quelli del mattino.
- **Scartato:** alzare la versione dei messaggi (le app vecchie smetterebbero di ricevere anche il mattino).
- **Stato:** Deciso (12/12/2026).

### R040 Fermata del ritorno separata
- **Requisito:** la fermata del ritorno si sceglie a parte, con la stella nella scheda Ritorno, ed è salvata solo
  sul telefono come quella del mattino (R023).
- **Perché:** le fermate del ritorno sono diverse da quelle dell'andata (spesso l'altro lato della strada).
- **Scartato:** ricavarla da quella del mattino.
- **Stato:** Deciso (12/12/2026).

### R042 Risposte originali del tempo reale nel log del ritorno
- **Requisito:** il controllo del pomeriggio, oltre al riassunto di ogni lettura, salva la risposta originale del
  servizio in `log/<data>-ritorno-grezzo.jsonl` ogni volta che cambia lo stato di una corsa della CG4 (compare,
  passa da in attesa a in viaggio o indietro, sparisce): una riga `{ ora, risposta }` con le sole voci della CG4.
  La prova scrive le sue tre in `log/prova-ritorno-grezzo.jsonl`.
- **Perché:** il 14/12 la 13:10 è risultata in viaggio solo dopo 10 minuti e la 15:35 mai: per capire questi casi
  e scrivere i test sul formato vero servono le risposte così come arrivano, raccolte da GitHub senza un PC acceso.
- **Scartato:** salvare tutte le letture (centinaia di righe al giorno); salvare le altre linee (repo pubblico);
  una lettura a mano alle 13 dal PC.
- **Stato:** In funzione (14/12/2026).
