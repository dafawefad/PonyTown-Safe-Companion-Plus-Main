[README(1).md](https://github.com/user-attachments/files/29862790/README.1.md)
# PonyTown Safe Companion Plus

A modular Tampermonkey companion overlay for **Pony Town** with local utilities, accessibility tools, translation, opt-in Companion networking, minigames, and persistent map markers.

> [!IMPORTANT]
> This project is **not affiliated with, endorsed by, or maintained by Pony Town**.  
> It is designed as a local browser companion and does not include teleportation, packet manipulation, automated movement, hidden-player tracking, or other gameplay cheats.

[![Version](https://img.shields.io/badge/version-3.1.0-blue.svg)](#version-310)
[![Platform](https://img.shields.io/badge/platform-Tampermonkey-black.svg)](#installation)
[![Status](https://img.shields.io/badge/status-experimental-orange.svg)](#known-limitations)

## Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) in your browser.
2. Open the repository's [latest release](../../releases/latest).
3. Download the latest `.user.js` file.
4. Open the downloaded file and select **Install** in Tampermonkey.
5. Reload [Pony Town](https://pony.town/).
6. Press `F8` to show or hide the Companion panel.

For manual installation, create a new Tampermonkey script, replace its contents with the complete userscript, save it, and reload Pony Town.

## Features

### Core companion panel

- Draggable and lockable interface
- Adjustable panel opacity
- Fullscreen control
- Current time and browser FPS
- Session timer and stopwatch
- Break reminders and browser notifications
- Persistent local notes
- Settings import and export

### Visual tools

- Custom crosshair
- Adjustable screen dimmer
- Grid overlay
- Local labeled markers
- Marker undo and clear controls
- Optional drawing and screen-overlay tools
- Canvas screenshot and permission-based screen recording

### Map-anchored markers

Markers can be anchored to an estimated location instead of remaining fixed to the screen.

- Place a marker with `Alt + Click`
- Walk away and return to the estimated location
- Off-screen markers are hidden until they return to view
- Adjustable movement-speed calibration
- Manual view re-anchoring and marker nudging
- Marker positions persist through page reloads

> [!NOTE]
> Map anchoring estimates movement from keyboard input. It does not read Pony Town's internal world coordinates. Walls, lag, teleportation, browser zoom, or unusual movement can cause drift.

### Translation

- Automatic translation of newly detected visible chat text
- Selectable source and target languages
- Automatic source-language detection
- Browser on-device translation when supported
- Public translation fallback with no personal server required
- Optional custom translation endpoint
- Manual text translation
- Local translation cache and recent history
- Translation-feed overlay
- Translated text can be copied or placed into the chat input for review

The script does **not** automatically send translated messages.

### Companion Network

The optional Companion Network allows users running the script to create or join the same private room.

- Explicit room creation and joining
- Shared room names and passwords
- Duplicate-room prevention with case-insensitive room matching
- Owner badges and owner-only kick controls
- Opt-in presence list
- Custom display names
- Clan tags
- Custom status messages
- Clickable Companion profiles
- Optional public profile URLs
- Floating roster overlay
- Local multi-tab testing mode
- Automatic reconnection

Only users running the compatible Companion script and connected to the same relay room appear in the roster. Joining a missing room fails instead of creating it; use **Create Room** first, then share the relay URL, room name, and password with trusted users.

> [!WARNING]
> This is not a server-wide player list or ESP. Normal Pony Town players, hidden entities, and internal game positions are not exposed.

### Minigames

- Reaction-time test
- Tic-tac-toe against a local opponent
- Sequence-memory challenge
- Ten-second click sprint
- Persistent local high scores

All minigames run locally and do not send automated input to Pony Town.

### Additional utilities

- Pomodoro timer
- Checklist
- Hydration counter
- Clipboard message slots
- Pixel magnifier
- Color sampler
- Click heatmap
- Route-planning overlay
- Dice and coin randomizers
- Roleplay prompt generator
- Character-name generator
- Timestamped session journal
- Static JavaScript safety scanner
- Local image-to-pattern converter

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `F8` | Show or hide the main Companion panel |
| `F9` | Toggle the crosshair |
| `F10` | Toggle the grid |
| `Alt + Click` | Place a local marker |
| `Escape` | Disable the active marker or visual mode |
| `F6` | Show or hide the Extra Pack, when enabled |
| `F7` | Show or hide the Creative Companion, when enabled |
| `Ctrl + Alt + M` | Toggle the magnifier |
| `Ctrl + Alt + C` | Toggle the color sampler |
| `Ctrl + Alt + P` | Toggle route-planning mode |

Some browser or operating-system shortcuts may override these keys.

## Companion relay setup

A public relay is required for Companion users on different devices or networks to see each other.

### Local test mode

Local test mode works between tabs in the same browser:

1. Open Pony Town in two tabs.
2. Open the **Network** tab in both.
3. Enter the same room name.
4. Enable **Local test mode**.
5. Enter different display names.
6. Join both tabs.

### Hosted relay

1. Download the Companion Relay package from the repository release.
2. Open the `relay/` folder.
3. Install dependencies:

```bash
npm install
```

4. Start the relay:

```bash
npm start
```

5. Deploy it to a host that supports WebSockets.
6. Enter the resulting secure WebSocket URL in the Network tab:

```text
wss://your-relay.example
```

7. Create a room in the userscript, then share the relay URL, room name, and room password only with users you trust.

## Translation modes

| Mode | Description |
|---|---|
| Automatic | Uses browser translation first and a public fallback when required |
| Browser on-device | Keeps supported translations on the local device |
| Public service | Requires no personal Worker or API key |
| Custom endpoint | Uses a self-hosted translation endpoint |

When a public or custom translation provider is used, the text being translated and the selected language pair are sent to that provider.

## Privacy

Most settings and data are stored locally in the browser using `localStorage`.

The project does not intentionally transmit:

- Pony Town login credentials
- Authentication cookies
- Account tokens
- Hidden player data
- Internal game coordinates
- Private chat history that was not selected for translation
- Automated gameplay commands

The optional Companion Network can transmit:

- A random Companion session identifier
- Chosen display name
- Chosen clan tag
- Chosen status
- Optional profile URL
- Room-presence information

The relay stores salted password hashes, not plaintext room passwords. Owner tokens are generated by the relay, returned only to the creator, and are never broadcast in roster snapshots.

Translation providers receive the text submitted for translation and the requested language pair.

## Known limitations

- Map markers use estimated movement and may drift.
- Companion profiles only represent users who voluntarily connect.
- Public translation services can have request limits or temporary outages.
- Browser translation support differs between browsers and language pairs.
- Pony Town interface updates may temporarily break DOM-based features.
- The script does not provide true ESP, teleportation, packet modification, hidden-player detection, or automated movement.

## Troubleshooting

### The panel is missing

- Press `F8`.
- Confirm the script is enabled in Tampermonkey.
- Confirm the current URL matches `https://pony.town/*`.
- Reload the page after installing or updating.
- Check the browser console for errors.

### Translation is not working

- Try a different translation mode.
- Confirm Tampermonkey granted permission for the public translation domain.
- Check whether the browser supports on-device translation.
- Reduce the message length.
- Wait briefly if a public service rate limit was reached.

### Companion users do not appear

- Confirm every user has the same relay URL.
- Confirm every user has the same room code.
- Use `wss://`, not `ws://`, on HTTPS pages.
- Confirm the relay host supports WebSocket upgrades.
- Update both the userscript and relay package to compatible versions.

### Markers drift away from their location

- Adjust movement-speed calibration.
- Use **Re-anchor view**.
- Use the marker nudge controls.
- Recreate markers after browser zoom or major movement changes.

## Updating

1. Download the newest `.user.js` file from [Releases](../../releases).
2. Open it with Tampermonkey.
3. Approve the update.
4. Reload Pony Town.

Export your settings before major upgrades when possible.

## Version 2.6.0

Version 2.6.0 adds map-anchored marker estimation with:

- Movement tracking
- Calibration controls
- View re-anchoring
- Marker nudging
- Off-screen visibility handling
- Persistent estimated world positions

## Contributing

Issues and pull requests are welcome.

When reporting a problem, include:

- Browser and version
- Tampermonkey version
- Companion version
- Steps to reproduce
- Relevant console errors
- Whether other userscripts were enabled

Do not include account tokens, cookies, room secrets, or private messages in bug reports.

## Responsible use

Use this project only as a local companion and accessibility utility. Do not modify it to interfere with Pony Town services, bypass restrictions, automate gameplay, inspect hidden entities, impersonate users, or access information that other players did not voluntarily share.

## License

Add a `LICENSE` file to the repository and replace this section with the selected license terms.

A standard open-source license permits commercial reuse. If commercial use must be prohibited, use a clearly written source-available license and do not label it as OSI-approved open source.
