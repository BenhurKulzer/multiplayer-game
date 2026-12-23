<div align="center">

# War Room

**Real-time 3D team shooter in the browser with shareable room codes, LOS-aware roaming bots, swappable 3D ground weapons (including a 0-damage Water Gun), and funny SMZinho combat quotes.**

![React](https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-0.188-000000?style=for-the-badge&logo=three.js&logoColor=white)
![React Three Fiber](https://img.shields.io/badge/React_Three_Fiber-9.8-000000?style=for-the-badge&logo=three.js&logoColor=white)
![Drei](https://img.shields.io/badge/Drei-10.7-111827?style=for-the-badge)
![Rapier](https://img.shields.io/badge/Rapier_Physics-2.2-FF6B35?style=for-the-badge)
![Postprocessing](https://img.shields.io/badge/Postprocessing-3.2-8B5CF6?style=for-the-badge)
![PeerJS WebRTC](https://img.shields.io/badge/PeerJS_WebRTC-1.5.5-EC4899?style=for-the-badge&logo=webrtc&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![PostCSS](https://img.shields.io/badge/PostCSS-8.4-DD3A0A?style=for-the-badge&logo=postcss&logoColor=white)
![Autoprefixer](https://img.shields.io/badge/Autoprefixer-10.4-DD3A0A?style=for-the-badge&logo=autoprefixer&logoColor=white)
![Leva](https://img.shields.io/badge/Leva-0.10-18181B?style=for-the-badge)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Blender](https://img.shields.io/badge/Blender-Map_3D-F5792A?style=for-the-badge&logo=blender&logoColor=white)

</div>

---

## About

**War Room** is a top-down 3D shooter built with **React Three Fiber**, rigid-body physics via **Rapier**, and peer-to-peer multiplayer powered by **PeerJS / WebRTC** (with automatic local fallback). Share a room code to play with friends or jump into a match against AI bots right in your browser.

## Features

- **Custom start screen**: pick your **username** (leave blank to get a random funny Brazilian nickname like *Zé Ruela*, *Mira de Vesgo*, or *Cone de Guerra*), **avatar icon**, **character color**, **initial bot count**, and optionally enter a **room code** to join friends (profile saved in `localStorage`).
- **Balanced teams & no friendly fire**: **Blue** vs **Red** team auto-balancing, live top scoreboard (`AZUL X × Y VERMELHO`), team-colored projectiles, and zero damage between teammates.
- **Room code sharing & capacity rules**: copy the invite link (`#r=CODE`) with one click. Maximum room capacity is **6 participants** (`MAX_ROOM_PLAYERS = 6`): when full and a new human player joins, a **bot is automatically replaced**; if all slots are real players, the room reports that it is full.
- **15 weapons (useful, meme, and a Water Gun)**:
  - **Strong / useful:** `AK-47`, `SMG`, `Escopeta` (4 pellets with spread), `Sniper`, `Sniper Tática`, `Bazuca`, `Lança-Granada`, `Canhão Curto`, `Revólver`, `Pistola`.
  - **Meme / close range:** `Garrucha Véia`, `Faca de Pão`, `Peixeira`, `Pá de Obra`.
  - **Water Gun (`WaterGun`):** deals **0 damage**, fires bright aqua streams, and plays custom audio cues on pickup (*"Ali vem água!"*) and on hit (*"Nem doeu!"*).
- **Real 3D ground weapon pickups**: 6 spinning pickups rendered from the actual `Character_Soldier.gltf` weapon meshes, color-coded by tier, swappable with **`E`** (bots also upgrade automatically when walking past better weapons).
- **Vision-cone & searching AI bots**: `120°` forward vision cone, `22`-unit detection range, weapon-specific shooting range, **line-of-sight raycasting** against map obstacles, and waypoint roaming when no target is visible.
- **SMZinho combat audio quotes**: 14 local MP3 clips in `public/audios/smzinho/` triggered randomly on hit, death, and kill with a single-channel anti-spam cooldown and on-screen toast notifications.
- **Hybrid controls**: `WASD` / `Arrow Keys` + `Space` + `E` on desktop, and a custom floating virtual joystick + `Fire` + contextual `Swap` button on touch devices (pinch/double-tap zoom blocked). Both keyboard and touch inputs are synced from WebRTC guests to the room host.
- **Performance optimizations**: pooled/throttled audio playback, shared geometries and materials for bullets and hit sparks, throttled bot AI & LOS checks (`130ms`), active bullet cap (`36`), adaptive `PerformanceMonitor`, and automatic `Bloom` disable on fuller arenas.
- **Responsive / PWA-ready**: dynamic FOV adjustment for orientation/screen size, fullscreen toggle, and `manifest.json`.

## Controls

| Action | Keyboard | Touch / Mobile |
| --- | --- | --- |
| Move / Aim | `W` `A` `S` `D` or Arrow keys (`↑` `←` `↓` `→`) | Virtual joystick |
| Fire | `Space` | `Fire` button |
| Swap ground weapon | `E` | Contextual swap button |
| Share room link | `CODE · Copiar link` button (top-right) | `CODE · Copiar link` button |
| Manage bots (host) | `− Bot` / `+ Bot` buttons (top-right) | `− Bot` / `+ Bot` buttons |
| Fullscreen | Expand button (top-right) | Expand button |

## Running Locally

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS recommended)
- [Yarn](https://yarnpkg.com/) or npm

### Install & Run

```bash
# Install dependencies
yarn

# Start development server
yarn dev

# Build for production
yarn build

# Preview production build
yarn preview
```

### Optional Self-Hosted PeerServer

By default, rooms signal through PeerJS Cloud (`0.peerjs.com`) and Google public STUN servers. To use your own PeerServer, configure these optional environment variables:

```bash
VITE_PEER_HOST=your-peer-server.example.com
VITE_PEER_PORT=9000
VITE_PEER_PATH=/peerjs
VITE_PEER_SECURE=true
```

## Project Structure

```text
.
├── map.blend                     # Source Blender map file
├── public/
│   ├── audios/
│   │   ├── smzinho/              # 14 SMZinho combat quotes (hit, dead, kill)
│   │   ├── watergun/             # Water Gun sound effects
│   │   ├── dead.mp3
│   │   ├── hurt.mp3
│   │   └── rifle.mp3
│   ├── images/                   # Icons and favicon
│   ├── models/                   # 3D assets (map.glb, Character_Soldier.gltf)
│   └── manifest.json             # PWA metadata
├── src/
│   ├── components/
│   │   ├── Bullet.jsx            # Team/weapon projectiles & friendly-fire filter
│   │   ├── BulletHit.jsx         # Optimized impact spark particles
│   │   ├── Experience.jsx        # 3D scene, WebRTC rooms, teams, bots & pickups
│   │   ├── Leaderboard.jsx       # Team scoreboard, room sharing & bot controls
│   │   ├── Map.jsx               # GLB map loader, collider & LOS obstacle cache
│   │   ├── MobileControls.jsx    # Floating touch joystick, Fire & Swap buttons
│   │   ├── Soldier.jsx           # Animated soldier model & weapon swapping
│   │   ├── SoldierController.jsx # Movement, camera, vision/search AI & combat
│   │   ├── StartScreen.jsx       # Start screen (name, icon, color, room & bots)
│   │   └── WeaponPickup.jsx      # Real 3D weapon pickups on the ground
│   ├── fullscreen.js             # Fullscreen & touch/mobile detection helpers
│   ├── gameConfig.js             # Teams, capacity, funny random names & 15 weapons
│   ├── input.js                  # Keyboard input, bot vision cone & waypoint search
│   ├── network.js                # PeerJS / WebRTC host & guest room sessions
│   ├── playerUtils.js            # Profile, stats, isBotPlayer & audio pool
│   ├── smzinho.js                # Random SMZinho quote trigger with cooldown
│   ├── App.jsx                   # R3F Canvas, Physics, HUD, toasts & global state
│   ├── index.css                 # Global styles / Tailwind
│   └── main.jsx                  # React entrypoint
├── index.html
├── package.json
├── tailwind.config.js
└── vite.config.js
```

## Tech Stack

| Technology | Version | Purpose |
| --- | --- | --- |
| React / React DOM | `^19.3.1` | UI and 3D scene composition |
| Three.js / three-stdlib | `0.188.0` / `^2.27.1` | 3D rendering and utilities (`SkeletonUtils`) |
| @react-three/fiber | `9.8.2` | React renderer for Three.js |
| @react-three/drei | `10.7.9` | `Environment`, `CameraControls`, `Billboard`, `Text`, `useGLTF` |
| @react-three/rapier | `^2.2.0` | Physics engine and collisions |
| @react-three/postprocessing | `^3.2.2` | Post-processing (`EffectComposer`, `Bloom`) |
| peerjs | `^1.5.5` | Peer-to-peer WebRTC multiplayer rooms & state sync |
| Vite | `^8.4.5` | Bundler and dev server |
| Tailwind CSS / PostCSS / @tailwindcss/postcss | `^4.3.5` | HUD, start screen and scoreboard styling |
| Leva | `^0.10.1` | Installed for debug/scene controls |
| Blender | — | Map modeling (`map.blend` → `map.glb`) |

## Known Limitations

- The room **host** runs the physics/simulation and broadcasts snapshots (players, bots, bullets, hits, and ground pickups) to guests every `50ms`. If the host disconnects, guests automatically switch to local mode.
- Strict symmetric NATs / restrictive mobile or corporate networks may require adding a **TURN** server to `DEFAULT_ICE_SERVERS` in `src/network.js`.
