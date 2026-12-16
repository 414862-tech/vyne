# VYNE Build 003 — groepen + logo

## Groepen
- Ledenlijst met usernames in de groepslijst en in de groepskop.
- Afzendernaam boven elk bericht in een groep.
- **＋ Lid** in een groep: username typen of iemand uit de lijst kiezen. Werkt ook nadat de groep is gemaakt.
- Nieuwe SQL: `supabase-groups.sql` (`add_group_members`, `group_members`, insert-policy voor groepsleden).

## Logo
- `logo.svg` — mint badge, donkere V, 512×512 viewBox.
- `icon-192.png`, `icon-512.png`, `icon-512-maskable.png`, `apple-touch-icon.png`, `favicon-32.png`, `favicon.ico`.
- Gebruikt in de zijbalk, de loginkaart, de favicon en het webmanifest.

## Overig
- `index.html`: icon-links, stylesheet `?v=5`, scripts `?v=3`, footer "Build 003 · Groepen".
- Open thread wordt gesloten zodra je Social/Groups verlaat.
