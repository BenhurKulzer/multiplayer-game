<div align="center">

# War Room

**Arena de tiro 3D em times no navegador com multiplayer por código de sala, bots com visão e busca ativa, armas aleatórias trocáveis no chão (incluindo Pistola de Água) e falas do SMZinho.**

![React](https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-0.188-000000?style=for-the-badge&logo=three.js&logoColor=white)
![React Three Fiber](https://img.shields.io/badge/React_Three_Fiber-9.8-000000?style=for-the-badge&logo=three.js&logoColor=white)
![Drei](https://img.shields.io/badge/Drei-10.7-111827?style=for-the-badge)
![Rapier](https://img.shields.io/badge/Rapier_Physics-2.2-FF6B35?style=for-the-badge)
![Postprocessing](https://img.shields.io/badge/Postprocessing-3.2-8B5CF6?style=for-the-badge)
![Playroom Kit](https://img.shields.io/badge/Playroom_Kit-0.0.97-EC4899?style=for-the-badge)
![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![PostCSS](https://img.shields.io/badge/PostCSS-8.4-DD3A0A?style=for-the-badge&logo=postcss&logoColor=white)
![Autoprefixer](https://img.shields.io/badge/Autoprefixer-10.4-DD3A0A?style=for-the-badge&logo=autoprefixer&logoColor=white)
![Leva](https://img.shields.io/badge/Leva-0.10-18181B?style=for-the-badge)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Blender](https://img.shields.io/badge/Blender-Map_3D-F5792A?style=for-the-badge&logo=blender&logoColor=white)

</div>

---

## Sobre o projeto

**War Room** é um jogo de tiro top-down 3D construído com **React Three Fiber**, física rígida via **Rapier** e multiplayer instantâneo com **Playroom Kit** (com fallback automático para modo local). Entre em uma sala com amigos usando o código compartilhável ou jogue contra bots com IA diretamente no navegador.

## Funcionalidades

- **Tela inicial customizada**: escolha seu **nome**, **ícone**, **cor**, **quantidade inicial de bots** e opcionalmente cole o **código de uma sala** para entrar direto com amigos (perfil salvo em `localStorage`).
- **Times balanceados e sem friendly fire**: **Time Azul** vs **Time Vermelho**, placar em tempo real no topo (`AZUL X × Y VERMELHO`), projéteis coloridos por time e bloqueio total de dano entre aliados.
- **Multiplayer por código de sala**: compartilhe o link `#r=CODIGO` pelo botão **`Copiar link`** no topo direito. Capacidade máxima de **6 participantes** (`MAX_ROOM_PLAYERS = 6`): se a sala estiver cheia e entrar um novo jogador, um **bot é substituído automaticamente**; se todos forem jogadores reais, o jogo informa que a sala está cheia.
- **15 armas (úteis, meme e Pistola de Água)**:
  - **Fortes / úteis:** `AK-47`, `SMG`, `Escopeta` (4 projéteis com *spread*), `Sniper`, `Sniper Tática`, `Bazuca`, `Lança-Granada`, `Canhão Curto`, `Revólver`, `Pistola`.
  - **Meme / curto alcance:** `Garrucha Véia`, `Faca de Pão`, `Peixeira`, `Pá de Obra`.
  - **Pistola de Água (`WaterGun`):** causa **0 de dano**, dispara jatos azul-água e toca áudios especiais ao pegar (*"Ali vem água!"*) e ao acertar alguém (*"Nem doeu!"*).
- **Armas 3D reais no chão**: 6 pickups giratórios com modelos 3D extraídos do `Character_Soldier.gltf`, anel colorido por raridade e troca instantânea com a tecla **`E`** (bots também pegam armas melhores automaticamente).
- **Bots com área de visão e busca ativa**: cone frontal de `120°`, alcance de detecção (`22`), alcance de tiro baseado na arma equipada, checagem de **linha de visada (raycast)** contra obstáculos e navegação por *waypoints* quando estão sem alvo.
- **Áudios engraçados do SMZinho**: 14 clipes locais em `public/audios/smzinho/` disparados aleatoriamente ao levar tiro, morrer e matar, com canal único, cooldown anti-spam e toast com a frase.
- **Controles híbridos**: `WASD` / `Setas` + `Espaço` + `E` no desktop (sem joystick virtual atrapalhando) e joystick virtual angular em dispositivos touch.
- **Performance otimizada**: pool reutilizável de áudio, geometrias/materiais compartilhados em projéteis e partículas, IA de bots e raycast com *throttle* (`130ms`), limite de projéteis simultâneos (`36`), `PerformanceMonitor` adaptativo e desativação automática do `Bloom` em arenas mais cheias.
- **Responsivo / PWA-ready**: ajuste dinâmico de FOV conforme orientação/tela, tela cheia e `manifest.json` configurado.

## Controles

| Ação | Teclado | Touch / Mobile |
| --- | --- | --- |
| Mover / Mirar | `W` `A` `S` `D` ou Setas (`↑` `←` `↓` `→`) | Joystick virtual |
| Atirar | `Espaço` | Botão `Fire` |
| Trocar arma no chão | `E` | — |
| Compartilhar sala | Botão `CODIGO · Copiar link` (topo direito) | Botão `CODIGO · Copiar link` |
| Gerenciar bots (host) | Botões `− Bot` / `+ Bot` (topo direito) | Botões `− Bot` / `+ Bot` |
| Tela cheia | Botão de expandir (topo direito) | Botão de expandir |

## Como executar localmente

### Pré-requisitos

- [Node.js](https://nodejs.org/) (LTS recomendado)
- [Yarn](https://yarnpkg.com/) ou npm

### Instalação e execução

```bash
# Instalar dependências
yarn

# Iniciar servidor de desenvolvimento
yarn dev

# Gerar build de produção
yarn build

# Pré-visualizar build de produção
yarn preview
```

## Estrutura do projeto

```text
.
├── map.blend                     # Arquivo fonte do mapa no Blender
├── public/
│   ├── audios/
│   │   ├── smzinho/              # 14 falas do SMZinho (hit, dead, kill)
│   │   ├── watergun/             # Áudios da Pistola de Água
│   │   ├── dead.mp3
│   │   ├── hurt.mp3
│   │   └── rifle.mp3
│   ├── images/                   # Ícones e favicon
│   ├── models/                   # Modelos 3D (map.glb, Character_Soldier.gltf)
│   └── manifest.json             # Metadados PWA
├── src/
│   ├── components/
│   │   ├── Bullet.jsx            # Projéteis por time/arma e bloqueio de friendly fire
│   │   ├── BulletHit.jsx         # Partículas de impacto otimizadas
│   │   ├── Experience.jsx        # Cena 3D, salas, times, bots e pickups
│   │   ├── Leaderboard.jsx       # Placar de times, compartilhamento de sala e bots
│   │   ├── Map.jsx               # Mapa GLB, collider e cache de obstáculos (LOS)
│   │   ├── Soldier.jsx           # Modelo animado do soldado e troca visual de armas
│   │   ├── SoldierController.jsx # Movimento, câmera, IA de visão/busca e combate
│   │   ├── StartScreen.jsx       # Tela inicial (nome, ícone, cor, sala e bots)
│   │   └── WeaponPickup.jsx      # Pickups 3D reais das armas no chão
│   ├── gameConfig.js             # Times, capacidade da sala e stats das 15 armas
│   ├── input.js                  # Teclado, visão/cone dos bots e busca por waypoints
│   ├── playerUtils.js            # Perfil, stats, isBotPlayer e pool de áudio
│   ├── smzinho.js                # Disparo aleatório das frases do SMZinho
│   ├── App.jsx                   # Canvas R3F, Physics, HUD, toasts e estado global
│   ├── index.css                 # Estilos globais / Tailwind
│   └── main.jsx                  # Entrypoint React
├── index.html
├── package.json
├── tailwind.config.js
└── vite.config.js
```

## Tecnologias

| Tecnologia | Versão | Uso no projeto |
| --- | --- | --- |
| React / React DOM | `^19.3.1` | Interface e composição da árvore 3D |
| Three.js / three-stdlib | `0.188.0` / `^2.27.1` | Renderização 3D e utilitários (`SkeletonUtils`) |
| @react-three/fiber | `9.8.2` | Renderer React para Three.js |
| @react-three/drei | `10.7.9` | `Environment`, `CameraControls`, `Billboard`, `Text`, `useGLTF` |
| @react-three/rapier | `^2.2.0` | Motor de física e colisões |
| @react-three/postprocessing | `^3.2.2` | Pós-processamento (`EffectComposer`, `Bloom`) |
| playroomkit | `^0.0.97` | Salas multiplayer, código de convite e joystick touch |
| Vite | `^8.4.5` | Bundler e servidor de desenvolvimento |
| Tailwind CSS / PostCSS / @tailwindcss/postcss | `^4.3.5` | Estilização da HUD, tela inicial e placar |
| Leva | `^0.10.1` | Dependência instalada para debug/controles em cena |
| Blender | — | Modelagem do mapa (`map.blend` → `map.glb`) |

## Limitações conhecidas

- Os bots são executados e renderizados no **host** da sala; em partidas multiplayer com convidados (*guests*), os bots e pickups ainda podem ser sincronizados de forma completa via `useMultiplayerState`.
