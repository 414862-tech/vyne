# VYNE — Build 002

Alles werkt nu echt: accounts, sync, AI, music, chat, groepen, arcade en het founder-systeem.

## Wat er nieuw is

- **Profiles in de database** met username en rol (founder / cofounder / member)
- **Cloud sync**: notities, taken, flashcards, gamescores, AI-chat en music staan op je account, dus laptop en iPhone hetzelfde
- **AI chat + voice**: via je eigen serverfunctie (`/api/ai`), key staat nooit in de browser
- **Music**: Spotify en YouTube links worden echte players
- **Social**: 1-op-1 chats en groepen met andere VYNE-accounts
- **Arcade**: Pong, Space Invaders, Block Drop en VYNE Dash erbij
- **Founder-systeem**: jij bent founder, jij maakt cofounders via een eenmalige code
- **Bugfix**: `showAuth()` crasht niet meer als Supabase niet laadt

## Stap 1 — Database

Supabase > SQL Editor > New query > plak alles uit `supabase.sql` > Run.

Daarna jezelf founder maken (eenmalig, onderaan in dat bestand):

```sql
select public.bootstrap_founder('jouwusername');
```

## Stap 2 — Deploy

Zet deze map op Vercel (of sleep hem in de Vercel UI). `api/ai.js` wordt automatisch een serverfunctie.

Environment variables in Vercel:

| Naam | Waarde |
| --- | --- |
| `OPENAI_API_KEY` | je OpenAI key |
| `SUPABASE_URL` | `https://rfegnmyjbpptpxpevpie.supabase.co` |
| `SUPABASE_ANON_KEY` | je publishable key |
| `AI_MODEL` | optioneel, bv. `gpt-4o-mini` |

Zonder `OPENAI_API_KEY` krijg je in de AI-chat een nette melding dat hij nog niet gekoppeld is. De rest van VYNE werkt gewoon.

## Stap 3 — Founder

1. Log in met je eigen account
2. Settings > Founder panel
3. **Nieuwe invite-code** maakt een eenmalige code
4. Je vriend logt in, gaat naar Settings en vult de code in bij "Use code" → die is cofounder
5. Jij kunt hem ook direct benoemen met zijn username, en met **Remove** weer member maken

Cofounders zien het founder panel niet en kunnen niemand benoemen. Er is geen premium unlock: het is een rol, geen betaling.

## Wat je nodig hebt

- Supabase project met de SQL hierboven
- Vercel (gratis) voor de AI-functie
- OpenAI key voor de AI-chat (optioneel, de rest werkt zonder)

## Bestanden

- `index.html` — layout, laadt alle modules
- `app.js` — bestaande workspace, games, notes, taken, flashcards, focus
- `cloud.js` — profielen, rollen, founder panel, sync
- `music.js` — Spotify/YouTube players
- `social.js` — chats en groepen
- `ai.js` — AI chat en voice
- `games.js` — Pong, Space Invaders, Block Drop, VYNE Dash
- `api/ai.js` — serverfunctie met de key
- `supabase.sql` — alle tabellen, RLS en functies
