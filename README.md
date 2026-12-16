# VYNE — Build 003

Alles werkt nu echt: accounts, cloud sync, AI, music, chat, groepen met leden, arcade en het founder-systeem.

## Nieuw in Build 003

- **Groepen met namen.** In de groepenlijst zie je hoeveel leden erin zitten en wie dat zijn. In de groep zelf staat elk lid in de kop, en bij elk bericht zie je van wie het komt.
- **Mensen toevoegen na het aanmaken.** Open een groep en tik op **＋ Lid**. Je kunt een username typen of iemand uit de lijst met VYNE-accounts kiezen. Wie je toevoegt ziet de groep meteen in zijn of haar eigen lijst.
- **Logo.** Nieuwe VYNE-mark (mint badge met donkere V) in de zijbalk, op de login en als favicon/app-icoon. Bestanden: `logo.svg`, `icon-192.png`, `icon-512.png`, `icon-512-maskable.png`, `apple-touch-icon.png`, `favicon.ico`.

## Eenmalige stap — database

Heb je Build 002 al gedraaid? Run dan alleen `supabase-groups.sql` in Supabase → SQL Editor → Run. Daarmee komen `add_group_members` en `group_members` erbij, plus de policy waarmee een lid iemand aan een groep mag toevoegen.

Nieuwe installatie? Draai in één keer `supabase.sql` (daar zit Build 003 al in) en daarna:

```sql
select public.bootstrap_founder('jouwusername');
```

## Deploy

Deze map op Vercel (of push naar de repo; Vercel deployt dan automatisch). `api/ai.js` wordt automatisch een serverfunctie.

Environment variables in Vercel:

| Naam | Waarde |
| --- | --- |
| `OPENAI_API_KEY` | je OpenAI key (optioneel; zonder key gebruikt de AI een gratis provider) |
| `SUPABASE_URL` | je Supabase project URL |
| `SUPABASE_ANON_KEY` | je publishable/anon key |

## Wat werkt

- Echte accounts met profielen, rollen (founder / cofounder / member) en RLS
- Cloud sync voor notities, taken, studylijsten, rooster, scores en AI-chat
- AI-chat en AI-stem via `/api/ai` — de key staat nooit in de browser
- Music: Spotify- en YouTube-links worden echte players
- Social: 1-op-1 chats en groepen, nu met ledenlijst, namen bij berichten en leden toevoegen
- Arcade: 12 spellen, waaronder schaak en sudoku
- Study: lijsten importeren, spaced repetition en statistieken
- Agenda: Magister-rooster plakken en per dag bekijken
- Founder-paneel: cofounders via een eenmalige code of link

## Wat nog niet bestaat

StudyGo-import via link (geen open API), echte Magister-koppeling (geen officiële API), achievements en de zwevende AI-widget. Die staan als volgende laag in de buildplanning.
