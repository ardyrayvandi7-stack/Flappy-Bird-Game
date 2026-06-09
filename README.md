# 🌤️ Aurora Wings: Whimsical 3D Arcade Flight

**🎮 Play Live:** [https://ardyrayvandi7-stack.github.io/Flappy-Bird-Game/](https://ardyrayvandi7-stack.github.io/Flappy-Bird-Game/)

![Aurora Wings Gameplay](screenshot.png)

[![GitHub license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Built with Three.js](https://img.shields.io/badge/built%20with-Three.js%20r128-00ffff.svg)](https://threejs.org/)

**Aurora Wings** is a premium, visually stunning 3D browser flight experience. Built on Three.js, it translates the classic flappy bird arcade mechanics into a bright, whimsical daytime paradise featuring organic feathered wings, classic green pipes, flat-shaded mountain ranges, and a neon-decorated city skyline.

---

## 🎮 Game Features

### 🪶 1. Organic Feathered Wings & Real Physics
* **Layered Feather System:** The bird’s wings are constructed from overlapping flat-feather geometries that fan out realistically.
* **Hierarchical Flex Animation:** Wing structure bends dynamically in flight. Feathers flex wave-like during flaps and hold a sleek, streamlined glide position when diving.
* **Realistic Tilt (Pitch):** Corrected flight physics tilt the bird's head upward during jumps (+30 degrees) and nose-dive downward (-50 degrees) during falls.

### 🌴 2. Whimsical Daytime Scenery & Green Pipes
* **Classic Green Pipes:** Visual tribute to the original game featuring bright emerald columns with deep green shading, mint trims, and glowing green energy cores.
* **Vibrant Sky & Clouds:** A sunny gradient blending turquoise, light blue, and warm golden peach, complemented by fluffy, bright white clouds.
* **Layered Low-Poly Mountains:** Flat-shaded indigo and mint mountain ranges that cast and receive crisp, professional 3D shadows.
* **Skyscraper City Grid:** A futuristic background skyline with randomly decorated building neon light stripes and glowing roofs.

### 🥳 3. Interactive UI & Audio
* **Glassmorphic HUD:** Translucent white panels detailing current score, high score, and sound states.
* **Bouncy Micro-Animations:** Clean CSS-powered hover and active states with custom spring physics on buttons.
* **Synthesized Web Audio:** Procedurally generated sound effects (flap, point, crash) utilizing the native browser Web Audio API (no external asset files required).
* **Festive Confetti:** A particle system casting large, multi-colored floating confetti particles throughout the flight space.

---

## 🕹️ Controls

* **Flap / Fly Upward:**
  * Keyboard: `Spacebar` or `Arrow Up`
  * Mouse: Click anywhere on screen
  * Touch: Tap anywhere on mobile devices
* **Menu Navigation:** Click **Start Flight** or **Fly Again** to launch.
* **Sound Toggle:** Toggle sound on/off using the speaker button in the top-right corner.

---

## 🚀 Getting Started

### Prerequisites
You only need a modern web browser and Python (or any simple HTTP server) installed.

### Running Locally
1. Clone or download this project folder.
2. In your terminal/console, run the start command to initialize a local server:
   ```powershell
   npm start
   ```
   *Note: This command runs a fast, native Python server (`python -m http.server 5173 --bind 127.0.0.1`).*
3. Open your browser and navigate to:
   ```text
   http://127.0.0.1:5173/
   ```

---

## 🛠️ Architecture & Tech Stack

* **Core Logic:** Vanilla JavaScript (ES6+ Modules)
* **Rendering Engine:** [Three.js r128](https://threejs.org/) (WebGL)
* **UI Styling:** Custom HSL-tailored CSS with blur-backdrop glassmorphism
* **Shadow Engine:** PCFSoftShadowMap & ACESFilmicToneMapping for high-quality daytime lighting
* **Audio Engine:** Web Audio API (OscillatorNode & GainNode synthesizer)

---

## 📄 License
This project is licensed under the MIT License - see the LICENSE file for details.
