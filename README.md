# Vedant's Rally Game

A 3D, point-to-point rally game for desktop and touch browsers. Four cars, four stages and optional parties for two to six drivers. The game, server, fonts, textures and sound synthesis work locally.

## Play on this Mac

1. Double-click **Start Vedant's Rally Game.command** in Finder. It opens [Vedant's Rally Game](http://127.0.0.1:4173/) in your browser. If you downloaded a ZIP, extract the entire folder first.
2. Choose **Play** for the first stage. Hold **W** or the up arrow during the countdown. The car moves when the clock starts.
3. Leave the computer awake while friends are connected. Double-click **Stop Vedant's Rally Game.command** when finished. Closing a browser tab leaves the server running.

The launcher uses an installed Node.js 20 or newer, including the compatible copy on this Mac. For a manual start on macOS, Windows or Linux, open a terminal in the folder containing this file and run the following.

```sh
node server.mjs
```

Open the local address printed in the terminal. **Ctrl+C** stops a foreground server. Run `node server.mjs --loopback` to restrict access to this computer. On macOS or Linux, `PORT=4567 node server.mjs` selects a different port. No package installation or build step is required. Opening `index.html` from a file manager bypasses the server and will fail.

## Race with friends

- Click **Invite** to create a party immediately. **Multiplayer** lets you set a driver name and choose **Create party** or **Join party**.
- Connect everyone to the same private network. Use **Copy link**, the system **Share** button where supported, or the lobby QR code. Tap the code to enlarge it. The link includes the host's local network address and the party code. Friends can also enter the six digits in **Multiplayer** on the same server.
- The host selects the stage. Each driver chooses a car. Guests press **Ready** and the host selects **Start race**. Changing the course clears guest readiness.
- After everyone loads, all drivers start together. Other cars are visible but do not collide with yours. The fastest time including recovery penalties wins. The server controls movement, timing and the result.
- Opening the menu in multiplayer brakes the car while the clock runs. Closing the tab or leaving mid-race retires that driver. The host role moves to a remaining member if needed. After the first finish, other racers have up to 90 seconds to finish, subject to a ten-minute race limit. **Back to lobby** sets up another round.
- Use a trusted network. These links are temporary and reach only the local server. Anyone on the network with the link or code can join an open lobby. The server does not expose a public matchmaker or use a tunnel.

If an invite shows `127.0.0.1`, it works on this computer only. Connect to Wi-Fi and restart the server to pick up the private address. If a phone cannot join, check that it is on the same network, that the Mac allows local connections and that the router allows devices to communicate. Guest Wi-Fi may isolate devices. Restart the server after changing networks.

## Drive

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Accelerate | W or ↑ | Right trigger |
| Brake, hold at rest to reverse | S or ↓ | Left trigger |
| Steer | A / D or ← / → | Left stick |
| Handbrake | Space or left Shift | A |
| Recover on the road, +2 seconds | R | B |
| Chase, wide chase, bumper | C | X |
| Look back | Hold B | Hold Y |
| Pause or race menu | Esc or P | Start |
| Mute or unmute | M | |
| Toggle fullscreen | F | |

Use the D-pad to move between menu choices, A to select and B to go back. Use a keyboard or the on-screen keyboard for driver names and party codes.

Touch controls appear on touch devices. Hold the gold pedal with one thumb and use the steering arrows with the other. The down arrow brakes, and **Drift** operates the handbrake. The three small buttons recover the car, change the camera and open the race menu. Rotate the phone to landscape for a wider view. Browser support for fullscreen and gamepads varies.

Pace notes show the direction, the distance to the turn and a number from **1** (tight) to **6** (fast). A red warning suggests a target speed if you need to slow down. Brake on the straight, ease off as you turn, then feed in the throttle. Tap the handbrake briefly to rotate on loose surfaces. Try **Settings → Spoken pace notes** if your browser has a local English voice.

## Stages and garage

| Stage | Surface | Distance | Gold time |
| --- | --- | ---: | ---: |
| Pine Ridge | Gravel | 1.55 km | 1:01 |
| Azure Coast | Tarmac | 1.82 km | 1:09 |
| Red Canyon | Dirt | 1.90 km | 1:19 |
| Frost Pass | Snow | 1.82 km | 1:31 |

**My Garage** lets you drag to look around, switch cars, preview paints and pick a stage. All cars are available immediately. Try the forgiving Vortex RS, the front-wheel-drive Lynx GT, the rear-wheel-drive Falken 6 or the high-powered Strada XR. Stage finishes earn XP and credits for paint. Credits have no monetary value.

**Settings → Solo rival** offers a Club driver, a Pro driver, your best ghost or no rival. Your fastest solo run under ten minutes without recovery supplies the replay for each stage. The first attempt is a time trial when **Best ghost** is selected. **Records** tracks overall best times separately. Settings, results, paint and replays live in this browser's local storage, separately for each address. Switching between localhost and a LAN address creates a different profile.

## Performance

Use a modern browser with WebGL enabled. **Auto** selects a starting detail level and reduces detail or rendering resolution if sustained frame rate is low. **Low power** caps the internal image at roughly 510,000 pixels, turns off dynamic shadow maps and reduces scenery detail and draw distance. The interface stays at screen resolution. You can change graphics in the pause menu. **Show frame rate** displays the active level.

The fixed 100 Hz driving model uses front and rear tyre slip, engine power, gearing, weight transfer, surface friction, road slope, banking and suspension motion. It is tuned for responsive keyboard and touch driving, with stability assist enabled initially. Roads and roadside barriers constrain the course. It is an arcade rally simulation without vehicle damage or simulated collisions between players.

A short Chromium test on an Apple M1 used a 1440 × 900 browser window with one computer-controlled rival. Over the same 480 frames of Pine Ridge, High averaged about 252,000 triangles per frame and Low power about 47,000. Both averaged 60 FPS. A separate Low power run with fourfold CPU throttling also averaged 60 FPS. Those are desktop measurements. A phone's GPU, heat and browser can change the result.

## Development and tests

The browser loads ES modules from `public/src`. The client and server both use `physics.js` and `data.js`. Three.js renders the cars, workshop and streamed scenery. Web Audio generates engine, road and impact sounds at runtime. `server/parties.mjs` simulates driver inputs and sends compact snapshots to `public/src/party.js`, which predicts local motion and smooths remote cars.

Run the included tests in this folder.

```sh
node --test tests/physics.test.mjs tests/party.test.mjs tests/controls.test.mjs
```

The tests cover all 16 car and course pairings, driving controls, recovery, tyre grip, solo replays, local file serving and party management. They also check a synchronized six-driver start and host migration.

## Included resources

- Three.js r160, MIT. See [Three.js license](public/vendor/three.LICENSE.txt).
- ws 8.18.3, MIT. See [ws license](vendor/ws/LICENSE).
- QR Code Generator by Kazuhiko Arase, MIT. See [QR generator license](public/vendor/qr.LICENSE.txt).
- Montserrat and Barlow Condensed, SIL Open Font License. See [Montserrat](public/assets/montserrat.LICENSE.txt) and [Barlow](public/assets/barlow.LICENSE.txt).
- See [Artwork](Artwork.md) for menu art, stage thumbnails and sky panoramas. Vehicles, terrain, trackside objects and workshop scenes are rendered from 3D geometry during play.
