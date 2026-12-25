# Ateliê de Vasos (Plant Pot Studio)

[Português](README.md) | **English**

Design 3D-printable plant pots, sell them, and send the files to whoever prints them. No 3D modeling
skills needed: pick a model, change what you like, and download files that have been checked.

The app itself is in Brazilian Portuguese. This guide gives the on-screen names in Portuguese, with
a translation.

![Pots with layered and carved textures](docs/imagens/destaques-18.jpg)

> These images are computer renders. No pot has been printed yet, so print a test before selling.

## Install

1. Install [Node.js](https://nodejs.org) 24 or newer and [Git](https://git-scm.com).
2. Download the project:

```powershell
git clone https://github.com/murilonerdx/atelie-de-vasos-3d.git
```

## Open

On Windows, double-click **Abrir Atelie.cmd**. The first time takes a few minutes.
Your browser opens at http://localhost:3000.

On other systems, run `npm install`, `npm run build` and `npm start` inside the folder.

The first time, go to http://localhost:3000/entrar and enter the code shown in the terminal window.

## Use

![Editor with the 3D pot and the list of models](docs/imagens/editor.jpg)

| Tab | What it does |
|---|---|
| Modelos (Models) | Ready-made pots by theme: layers and cuts, unusual shapes, grandma's house, animals and more |
| Inventar (Invent) | Creates new pots for you. **Ramificar** (Branch) makes six variations of one of them |
| Estúdio (Studio) | Drag symbols, shapes, faces and photos onto the pot |
| Nome e logo (Name and logo) | Adds a name or your brand |
| Cor e material, Tamanho, Detalhes (Color and material, Size, Details) | Fine adjustments. Under **Detalhes**, *Jeito do vaso* bends, crumples or facets the whole body |

A pot that fails the print check can't be published in the shop or exported.

## Make the cardboard box

The app works out a box from the size of the pot, with cuts, folds and room for padding.

![Box generator: measurements, the box folding in 3D, and the flat cardboard with cuts and folds](docs/imagens/gerador-de-caixa.jpg)

Click **Fazer caixa** (Make box) next to the pot in the editor. The shop owner also has **Caixas**
(Boxes) in the menu.

1. Type the size of the pot, such as "12 por 15 cm" (12 by 15 cm).
2. Choose the box type, the padding and the cardboard.
3. Download the template as a PDF (A4 sheets), or the file for a cutting machine (SVG).
4. Print at 100%, check the 10 cm ruler, cut along the dark lines and fold along the blue ones.

Make one test box before cutting several: none has been built from real cardboard yet.

## Sell

1. Sign in as the owner at `/entrar` and fill in the settings: WhatsApp, Pix (Brazilian instant
   payment), costs and who prints for you.
2. Save a pot and publish it in the shop.
3. When an order arrives, review and approve the price in the dashboard.
4. Download the order package and send it to whoever prints it.

## Ask Claude Code

Open Claude Code in this folder and accept the `atelie` connection. Then ask, for example:

- "Create a kitten pot in coral."
- "Invent 5 mystical pots and make variations of the second one."
- "Make the box for a 12 by 15 cm pot."
- "Save R3 as Blue Moon and generate the files to print."

It can't approve orders, change prices or see customer data.
Photos and logos are added in the Estúdio and Nome e logo tabs.

## Promotional images

They are in `docs/imagens`. To make them again:

```powershell
node roteiros/destaques.ts docs/imagens/novas
```

## Maintenance

| Command | Purpose |
|---|---|
| `npm run backup` | Copies orders and pots to `backups` |
| `npm run restaurar -- <backup folder> <new folder>` | Restores a backup |
| `npm run senha -- <new password>` | Changes the owner's password |
| `npm run dev` | Opens in development mode |
| `npm run verificar` | Checks the code and runs the tests |
| `npm run test:telas` | Tests the screens at phone and desktop sizes |

Docker files are included but have never been tested.

## How the code is organized

| Folder | Contents |
|---|---|
| `pacotes/contratos` | Fields, limits, models and pricing rules |
| `pacotes/nucleo` | 3D geometry, print checks, boxes, and 3MF and STL export |
| `aplicativos/servidor` | API, SQLite database, orders, supplier package and the Claude Code connection |
| `aplicativos/web` | Screens |
| `roteiros` | Scripts that make the thumbnails and promotional images |

The database, orders and passwords stay on your computer, in the `dados` folder, outside Git.
What is missing or untested is listed in [docs/ESTADO.md](docs/ESTADO.md) (in Portuguese).

## License

[MIT](LICENSE): use, change and sell it, as long as you keep the copyright notice. The raised
lettering is under the [OFL license](pacotes/nucleo/src/letras.LICENCA-OFL.txt), and each library keeps its own license.
