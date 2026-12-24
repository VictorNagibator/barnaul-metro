# Barnaul Metro

A first-person walk through a metro that Barnaul, Russia, does not have. Two lines, ten stations and a winter city above them. Built with Three.js and no ready-made 3D models: geometry, textures and sound are all generated in code.

**[Open in the browser](https://maryyywq.github.io/barnaul-metro/)** (you need a computer with a keyboard and a mouse). The in-game interface is in Russian.

## What you can do

- Walk around the street by any station, in daylight, at dusk or at night
- Go down to the ticket hall and buy a ticket or a transport card from a machine or at the cash desk
- Tap at the turnstile, which stays shut until you pay
- Take the escalator, check the countdown board and board a train
- Sit down, ride through the tunnel, change lines and come out in another part of the city

## Run locally

```bash
npm install
npm run dev      # open the address shown in the terminal
npm run build    # bundles everything into dist/index.html
npm test         # routes, fares and collisions
```

`dist/index.html` is a single file that opens with a double click, no server needed.

## Lines

- **Line 1, Leninskaya:** Rechnoy Vokzal, Demidovskaya Ploshchad, Ploshchad Sovetov, Ploshchad Oktyabrya, Transmash, Prospekt Kosmonavtov
- **Line 2, Pavlovskaya:** Ploshchad Sovetov, Vokzal, Ulitsa Malakhova, Pavlovsky Trakt, Vlasikha

Change lines at Ploshchad Sovetov. A ride costs 40 ₽.

## Controls

| Key | Action |
| --- | --- |
| `W` `A` `S` `D`, mouse | walk and look around |
| `Shift` | run |
| `E` or click | use a ticket machine, cash desk, turnstile or seat |
| `M` | map, route planner and fast travel |
| `F` | hold on a train to speed up the ride |
| `T` | day, dusk, night |
| `Esc` | pause and settings |

If the picture stutters, choose the lowest graphics setting («Быстрая») in the pause menu. Announcements are spoken when the system has a Russian voice and always appear as subtitles.

## Code

- `src/data`: lines, stations, routes, city outline
- `src/gfx`: renderer, lighting, materials, textures, signs
- `src/world`: platform halls, escalators, turnstiles, ticket halls, tunnels
- `src/street`: streets, landmarks, traffic, weather
- `src/train`, `src/people`: scheduled trains and passengers
- `src/core`, `src/game`, `src/ui`: player, payment, game loop, sound, interface

Every push to `main` is tested, built and deployed to GitHub Pages.

## Fact and fiction

The lines, stations, fare and design are invented. Landmarks are stylised and do not copy the real buildings. Station positions and the city map are based on data © OpenStreetMap contributors, available under the [ODbL](https://www.openstreetmap.org/copyright).
