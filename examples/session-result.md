bun run ./examples/session.js
=== Memulai Skenario Session ===

--- Audit Logger Report ---
Profile: {
  name: "Budi",
  role: "admin",
}
Last Active: 2026-12-09T11:49:06.474Z

--- Percobaan Akses Ilegal oleh Logger ---
Logger Error: [SessionRegistry] Access to 'authToken' is not permitted
Symbols yang terlihat oleh Logger: 0
---------------------------

Validasi token salah: false
Validasi token benar: true
[UserSession user_123] Token refreshed.
Validasi token baru: true
[UserSession user_123] Failed attempts: 1
[UserSession user_123] Failed attempts: 2

=== Skenario Selesai ===
