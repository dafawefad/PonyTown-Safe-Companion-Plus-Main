# PTSC v3.1.0 Changelog

- Added explicit `create-room` and `join-room` relay protocol. Joining no longer creates missing rooms.
- Added normalized room-name keys with duplicate detection for case and surrounding whitespace variants.
- Added server-generated owner tokens, owner badges, and owner-only kick controls.
- Added kicked-user handling that closes the target socket and disables auto-reconnect for that room.
- Added password hashing with salted `scrypt`, safe comparisons, payload validation, and request rate limiting.
- Added room lifecycle cleanup for empty rooms after a timeout while keeping temporarily empty rooms reserved.
- Added automated relay tests for creation, duplicate prevention, joins, passwords, owner tokens, kicking, roster updates, concurrent creation, and companion message forwarding.
- Updated the Tampermonkey Network tab with room name, password, Create Room, Join Room, Leave Room, status messages, owner badges, and kick buttons.
