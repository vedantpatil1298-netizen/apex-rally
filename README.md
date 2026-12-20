# Vedant's Rally Game

A 3D, point-to-point rally game for desktop and touch browsers. Start in the Vortex RS and earn credits for seven more cars. Race on seven stages. Race solo or start a party for two to six drivers. [Play online](https://vedants-rally-game.vercel.app/).

## Battle Rally

Race Nova and Jett solo or invite up to five other drivers. New parties start in Battle Rally. The host can switch to Classic from the lobby. Both modes have car-to-car contact and garage powers.

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Activate equipped garage power | Q | LB |
| Use weapon from a loot box | E | RB |
| Cycle camera, including cockpit | C | X |

On touchscreens, use the two power buttons beside the driving controls. The Vortex starts with five seconds of Nitrous. Equip Nitrous, Grip or Shield from **My Garage → Powers**. Drift to recharge twice as fast. Floating loot boxes supply a rocket, tripmine or machine gun and cut three seconds off your boost recharge.

Two unblocked weapon hits wreck a car. It rejoins at the same distance after 1.6 seconds with full armor and temporary protection. Finishing earns 100 extra credits per knockout and 25 per loot box. Classic and battle times have separate tabs in **Records**.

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
- Use **Copy link**, the system **Share** button where supported, or the lobby QR code. Tap the code to enlarge it. Friends can also enter the six digits in **Multiplayer**. On the public site, keep the host's tab open and active. Online parties use Supabase Realtime and end when the host leaves.
- The host selects the stage. Each driver chooses a car. Guests press **Ready** and the host selects **Start race**. Changing the course clears guest readiness.
- After everyone loads, all drivers start together. Cars can make contact and push one another wide. The fastest time including recovery penalties wins. The server controls movement, timing and the result.
- Opening the menu in multiplayer brakes the car while the clock runs. Closing the tab or leaving mid-race retires that driver. After the first finish, other racers have up to 90 seconds to finish, subject to a ten-minute race limit. **Back to lobby** sets up another round.
- For local multiplayer, connect everyone to the same private network. Anyone on the network with the link or code can join an open lobby. The local Node server can transfer the host role to another player if the first driver leaves.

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

Pace notes show the direction, the distance to the turn and a number from **1** (tight) to **6** (fast). A red warning suggests a target speed if you need to slow down. Brake on the straight, ease off as you turn, then feed in the throttle. Tap the handbrake briefly to rotate on loose surfaces. The co-driver calls turns over the radio. Use **Settings → Spoken pace notes** to toggle the calls.

## Stages and garage

| Stage | Surface | Distance | Gold time |
| --- | --- | ---: | ---: |
| Pine Ridge | Gravel | 1.55 km | 1:01 |
| Azure Coast | Tarmac | 1.82 km | 1:09 |
| Red Canyon | Dirt | 1.90 km | 1:19 |
| Frost Pass | Snow | 1.82 km | 1:31 |
| Amber Vale | Gravel | 1.51 km | 0:56 |
| Neon Port | Tarmac | 2.05 km | 1:23 |
| Basalt Run | Dirt | 2.14 km | 1:44 |

**My Garage** lets you drag to look around, switch cars, preview paints and pick a stage. New profiles start in the Vortex RS. Buy the other cars with credits earned by finishing stages, then select an owned car for your next solo or party race. The lineup includes Vortex RS, Lynx GT, Falken 6, Strada XR, Nomad 4X, Pulse R, Dusk V8 and Arrow S. Stage finishes earn XP and credits for cars, powers and paint. Credits have no monetary value.

**Settings → Solo rival** offers a Club driver, a Pro driver, your best ghost or no rival. Your fastest solo run under ten minutes without recovery supplies the replay for each stage. The first attempt is a time trial when **Best ghost** is selected. **Records** tracks overall best times separately. Open **Driver profile** from the main menu to create or switch drivers. Each profile keeps its own progress, settings and replays in this browser at the current site address.

## Performance

Use a modern browser with WebGL enabled. **Auto** selects a starting detail level and reduces detail or rendering resolution if sustained frame rate is low. **Low power** caps the internal image at roughly 510,000 pixels, turns off dynamic shadow maps and reduces scenery detail and draw distance. The interface stays at screen resolution. You can change graphics in the pause menu. **Show frame rate** displays the active level.

The fixed 100 Hz driving model uses front and rear tyre slip, engine power, gearing, weight transfer, surface friction, road slope, banking and suspension motion. Stability assist starts enabled. Crests can launch a car. Speed vibration rises above 100 km/h and a crash at 140 km/h or higher triggers a half-second black-and-white frame.

A short Chromium test on an Apple M1 used a 1440 × 900 browser window with one computer-controlled rival. Over the same 480 frames of Pine Ridge, High averaged about 252,000 triangles per frame and Low power about 47,000. Both averaged 60 FPS. A separate Low power run with fourfold CPU throttling also averaged 60 FPS. Those are desktop measurements. A phone's GPU, heat and browser can change the result.

## Development and tests

The browser loads ES modules from `public/src`. The client and server both use `physics.js` and `data.js`. Three.js renders the cars, workshop and streamed scenery. Web Audio generates engine, road and impact sounds at runtime. `server/parties.mjs` simulates driver inputs and sends compact snapshots to `public/src/party.js`, which predicts local motion and smooths remote cars.

Run the included tests in this folder.

```sh
node --test tests/*.test.mjs
```

The tests cover every car and stage pairing, driving controls, recovery, tyre grip, solo replays, local file serving and party management. They also check a synchronized six-driver start, host migration, power cooldowns, pickups, damage and respawns.

## Included resources

- Three.js r160, MIT. See [Three.js license](public/vendor/three.LICENSE.txt).
- ws 8.18.3, MIT. See [ws license](vendor/ws/LICENSE).
- QR Code Generator by Kazuhiko Arase, MIT. See [QR generator license](public/vendor/qr.LICENSE.txt).
- Montserrat and Barlow Condensed, SIL Open Font License. See [Montserrat](public/assets/montserrat.LICENSE.txt) and [Barlow](public/assets/barlow.LICENSE.txt).
- See [Artwork](Artwork.md) for menu art, stage thumbnails and sky panoramas. Vehicles, terrain, trackside objects and workshop scenes are rendered from 3D geometry during play.
