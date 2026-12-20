# FreeKawa Studio · FK–01
## Designförslag 1.0, sparat 20 december 2026

**Uppdraget är att ge den fungerande FreeKawa-appen en ny visuell form.** Behåll alla befintliga funktioner och beteenden. Detta är en referens för ett kommande arbete. Den senaste utformningen av tangenterna är ett förslag som återstår att bedöma på telefonen.

[Startprompt för nästa chatt](STARTPROMPT.md) · [Prototypens källkod](demo/index.html) · [Appens huvudgren](https://github.com/wredas/freekawa-web/tree/main)

### Granska skissen

Välj grenen `design/mobile-studies` och hämta projektet via **Code → Download ZIP**. Packa upp och öppna `design/studio-v1/demo/index.html` i webbläsaren. Behåll filerna i mappen tillsammans. Ingen installation eller Bluetooth behövs. För att se mätvärdena direkt, välj **Live**. För hela flödet, välj **Anslut rost → Redigera → Ladda kopia → Kör demo**.

Den här katalogen innehåller hela v1-referensen. Koden i `demo/` simulerar en rostning och skickar inga kommandon. [Startprompten](STARTPROMPT.md) beskriver hur designen senare ska överföras till den riktiga appen.

## Varför den ser ut så här

Appen är ett personligt verktyg för IKAWA Home på iPhone i Bluefy. Den ska kännas som en del av rosten, med samma tydlighet som ett välmärkt mätinstrument. Använd FreeKawa som produktnamn och IKAWA Home för maskinen.

| Ursprung | Behåll | Undvik |
| --- | --- | --- |
| Studio, inspirerat av Teenage Engineering och Braun | Ljusgrå material, monospaced siffror, fysiska tangenter och återhållsam signalorange | Generiska webbknappar, rundade kort överallt och dekorativa reglage |
| Optik, inspirerat av Leica | Lugn svart display, stora mätvärden och precision | Dubbla visare för samma värde och skalor utan enhet |
| Punkt, inspirerat av Nothing | Ljus graf med mjuka, tunna stödlinjer | Punktmatris som försvårar avläsning |

## Form och material

- **Typografi.** Barlow Condensed Bold 700 för FK–01, rubriker och korta tillstånd. DM Mono Regular 400 för tid, temperatur, enheter, tangenter och funktionsetiketter. IBM Plex Sans Regular 400 för korta instruktioner. Använd de lokala filerna och behåll licenserna. Låt siffrorna stå still när värden ändras.
- **Proportioner.** Referensen har en arbetsyta på 380 × 714 med ungefär 20 enheters sidmarginal. Använd responsiv layout och riktiga HTML-kontroller. Undvik att skala hela gränssnittet som en enda SVG. Ge tryckytor minst 44 × 44 CSS-pixlar där det är möjligt. Kontrollera långa texter, tangentbordsfokus och skärmens säkra marginaler.
- **Material.** Ljus, matt instrumentkåpa med tunn skarv, försiktig relief och några precisa detaljer. Mörkt infälld display. Låt den genererade bilden av rostkammaren vara en illustration i anslutningsvyn. Glasreflexen får skifta lätt när pekaren rör sig. Bilden ska aldrig se ut som ett kameraflöde eller ange att rosten är aktiv. Respektera minskad rörelse.
- **Tangenter.** Korta rektangulära tangenter med cirka 4–6 px hörnradie, mörk fals, smal överkant och en synlig nederkant. Cirka 3 px rörelse vid tryck, omkring 80 ms. Ljus sekundärknapp, grafit för växellägen och ett tydligt orange huvudval. Använd små linjesymboler ihop med ord. Knapparna ska se tryckbara ut även utan hover. Undvik stor glans, diffus skugga och långa versala meningar.

| Yta | Färger i referensen |
| --- | --- |
| Instrumentkåpa | #EEEEE9 till #D6D7D1 |
| Text och stödtext | #20231F och #585E58 |
| Display | #161B19 till #30342F |
| Signalorange och siffror på mörk yta | #FB581E och #FF763E |
| Graf och stödlinjer | #FFFFFC och #D8DCD4 |
| Grafittangent | #434641 till #2C2F2C |
| Ljus tangent | #FFFFFF till #E7E7DF |
| Orange tangent | #FF7236 till #FB5818 |

## Översätt skissen till den riktiga appen

De sex flikarna i prototypen är genvägar för att granska olika tillstånd. Behåll appens riktiga navigering. Lägg endast till visuell form och förtydligande texter där motsvarande tillstånd eller funktion redan finns. Behåll appens nuvarande språk. Exemplen nedan är svenska för att förklara avsikten.

| Referens | Prioritet i den riktiga appen |
| --- | --- |
| Start | Visa tydlig åtgärd för att ansluta rosten. En ensam Bluetooth-symbol är svår att tolka på mobil. |
| Recept | Visa receptnamn och var profilen kommer från. Gör det tydligt när ett recept redan ligger på rosten. Skilj på att läsa från rosten, öppna i editorn och skicka till rosten. |
| Kurva | Prioritera grafen och visa vald punkt med tid, värde och enhet. Behåll befintliga redigeringsmöjligheter, inklusive tabeller och tillgängliga kommandon för att lägga till och ta bort punkter. Demoeditorns förenklingar är ingen kravlista. |
| Live | Stor uppmätt temperatur och tid, sedan grafen. Visa mål, avvikelse och återstående tid när dessa finns. Ge fläkt, effekt och teknisk information lägre visuell prioritet utan att ta bort dem. |
| Kylning och klar | Använd endast tillstånd som faktiskt finns i appen. Hämta inga tider eller temperaturer från prototypen. Skapa ingen ny sammanfattningsfunktion. |

### Grafen

Låt grafen få så mycket av livevyn som läsbarheten tillåter, gärna omkring 40 procent. Orange heldragen linje visar uppmätt temperatur. Mörk streckad linje visar receptet. Använd en kort teckenförklaring, läsbara axlar och enheter. Behåll skillnaden mellan recept, maskinens aktuella börvärde och mätning när de visas separat. Benämn sensorer enligt den befintliga appen. En vald redigeringspunkt får markeras i orange. Undvik en extra prick som bara upprepar en visare.

### Ord som förebygger misstag

- Skriv exempelvis **Anslut rost**, **Läs recept**, **Redigera en kopia** och **Skicka till rosten**, förutsatt att det beskriver vad kommandot faktiskt gör.
- Startknappen på maskinen och överföring av recept är olika saker. Låt aldrig en knapp för överföring antyda att den startar rostningen.
- **Stoppa livevisning** är tydligare än **Stop** när man enbart stoppar avläsningen. Behåll maskininformation, status och felsökning åtkomliga.
- Märk varningar med vad de gäller. Exempelvis kan export till IKAWA Home ha en gräns på tre fläktpunkter. Behåll valideringen och alla varningar. Dra inga slutsatser om maskinens fysiska gränser av detta.

## Avgränsning för första implementationen

Ändra inte Bluetooth, protokoll, kommandon, validering, dataflöden, beräkningar, uppdateringsintervall, import/export, lagring eller start- och stopplogik. Inga simulerade värden, hårdkodade recept eller demokontroller i produktion. Lägg inte till nya funktioner eller ta bort befintliga. Spara idéer om historik, synkning, ångra, ny punktredigering, automatisk övervakning, RoR och nya felsökningslägen till ett separat arbete.

### Godkännandekontroll

1. Dokumentera nuvarande funktioner före ändring. Jämför samma tillstånd och kommandon efteråt, även fel, frånkopplad rost och inaktiverade knappar.
2. Kontrollera att mottagen profil och utkast går att skilja åt, att alla ursprungliga reglage är nåbara och att grafens data är oförändrade.
3. Kontrollera 320, 390 och 430 px bredd samt desktop. Säkerställ att långa namn, valideringstexter och felsökning får plats. Kontrollera även liggande läge.
4. Kör projektets typkontroll, bygg och tillgängliga tester. Redovisa vad som faktiskt verifierats. En testad webbläsarvy bevisar inte att Bluefy och en fysisk rost har testats.
5. Visa före- och efterbilder för granskning. Lämna ändringarna i en ny gren i användarens fork. Låt main, referensdemon och befintlig publicering vara orörda.

## Källor för återupptagning

- Produktionskod [wredas/freekawa-web](https://github.com/wredas/freekawa-web). Utgå från aktuell main vid framtida arbete.
- Designreferens [design/studio-v1](https://github.com/wredas/freekawa-web/tree/design/mobile-studies/design/studio-v1) på grenen `design/mobile-studies`. HTML-filerna direkt under `design/` är tidigare experiment.
- Använd [kontrollsummorna](SHA256SUMS.txt) för att verifiera de åtta ursprungliga demofilerna med `sha256sum -c SHA256SUMS.txt` från denna katalog.
- Navigering och centrala reglage är testade i Chrome. Knapparnas känsla och layouten på iPhone i Bluefy återstår att verifiera.
