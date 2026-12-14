# Tankwise

Aquarium log and tank health tracker, for phone and desktop.

## What it does
- Tanks, equipment, fish and plants, all linked to each other
- Maintenance tasks, reminders, health rings, streaks and badges
- Reads water test strips from a photo, with results and trends
- Timeline, calendar and canister filter diagram with media history
- CSV import from another aquarium app

## Files
| Path | What it is |
|---|---|
| `index.html` | Page shell |
| `css/style.css` | All styles |
| `icons/`, `manifest.webmanifest` | Install support |
| `sw.js` | Push notifications |
| `js/config.js` | App name, **version**, Supabase settings, public push key |
| `js/app.js` | Start-up, navigation and main screens |
| `js/db.js` | Database connection |
| `js/maint.js`, `js/tasks.js` | Maintenance screens, and schedule and score rules |
| `js/testing.js`, `js/colour.js` | Water testing and strip colour matching |
| `js/timeline.js`, `js/calendar.js` | Timeline and calendar |
| `js/life.js` | Fish, plants and equipment pages |
| `js/filter.js` | Filter diagram and service history |
| `js/media.js` | Photo attachments |
| `js/importer.js` | CSV import |
| `js/push.js` | Reminder notifications |
| `js/scene.js`, `js/livescene.js` | Header artwork and the creatures drawn in it |
| `js/units.js`, `js/dt.js` | Unit and date/time helpers |

## Backend
- Database setup is saved in [`supabase/`](supabase/)
- Supabase project: **My Apps** (`wupafyrlpzxbvhpvpfvg`), shared with the other personal apps
- Tables all start with `aq_`; photos are in the private bucket `aq-photos`
- Reminders use the edge function `aq-reminders`
- New tables need an explicit `grant` to `authenticated`, as well as row-level security policies

## Updating
Upload the changed files to `main`; GitHub Pages republishes on its own. Bump `APP_VERSION` in `js/config.js` with each new build.
