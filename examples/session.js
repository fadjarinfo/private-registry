// examples/session.js
import { PrivateRegistry, createPrivateSymbols } from "../private-registry.js";

// 1. Buat Registry dan Helper Symbols
const sessionRegistry = new PrivateRegistry("SessionRegistry", false);
const SESSION_SYMBOLS = createPrivateSymbols("session");
// Menghasilkan: { state: Symbol(session_state), internal: Symbol(session_internal), config: Symbol(session_config) }

// 2. Definisikan Class UserSession
class UserSession {
  constructor(userId, token, profile) {
    this.userId = userId;

    sessionRegistry.setPrivate(this, {
      // String keys: Boleh dibaca oleh service lain yang diizinkan
      publicProfile: profile,
      lastActive: Date.now(),

      // ✅ Menggunakan Symbol dari Helper untuk data super-rahasia
      [SESSION_SYMBOLS.internal]: {
        authToken: token,
        encryptionKey: "super-secret-key-123",
      },

      [SESSION_SYMBOLS.state]: {
        isLoggedIn: true,
        failedLoginAttempts: 0
      }
    });
  }

  // Method internal (Self-access)
  validateRequest(requestToken) {
    const privateData = sessionRegistry.getPrivate(this, this);
    // Akses langsung ke nested object di dalam Symbol
    return privateData[SESSION_SYMBOLS.internal].authToken === requestToken;
  }

  // ✅ Method refreshToken yang sebelumnya hilang
  refreshToken(newToken) {
    const privateData = sessionRegistry.getPrivate(this, this);
    privateData[SESSION_SYMBOLS.internal].authToken = newToken;
    console.log(`[UserSession ${this.userId}] Token refreshed.`);
  }

  incrementFailedAttempts() {
    const privateData = sessionRegistry.getPrivate(this, this);
    privateData[SESSION_SYMBOLS.state].failedLoginAttempts++;
    console.log(`[UserSession ${this.userId}] Failed attempts: ${privateData[SESSION_SYMBOLS.state].failedLoginAttempts}`);
  }

  // Memberikan akses ke pihak ketiga
  grantAccessTo(serviceInstance) {
    // Proxy OTOMATIS menyembunyikan SESSION_SYMBOLS.internal dan SESSION_SYMBOLS.state
    sessionRegistry.allowCaller(this, serviceInstance, ["publicProfile", "lastActive"]);
  }
}

// 3. Definisikan Class AuditLogger (Pihak Ketiga)
class AuditLogger {
  constructor() {
    this.name = "AuditLogger";
  }

  logSession(sessionInstance) {
    try {
      // Mendapatkan data via proxy (karena bukan self-access)
      const data = sessionRegistry.getPrivate(sessionInstance, this);

      console.log("--- Audit Logger Report ---");
      console.log("Profile:", data.publicProfile);
      console.log("Last Active:", new Date(data.lastActive).toISOString());

      console.log("\n--- Percobaan Akses Ilegal oleh Logger ---");
      // Mencoba tebak key (tidak mungkin karena Symbol itu unik)
      try {
        console.log("Akses via string 'authToken':", data.authToken);
      } catch (e) {
        console.log("Logger Error:", e.message);
      }

      // Mencoba enumerasi semua keys (Symbol tidak akan muncul)
      const symbols = Object.getOwnPropertySymbols(data);
      console.log("Symbols yang terlihat oleh Logger:", symbols.length); // Output: 0
      console.log("---------------------------\n");

    } catch (error) {
      console.error("Logger Fatal Error:", error.message);
    }
  }
}

// 4. Eksekusi Skenario
console.log("=== Memulai Skenario Session ===\n");

const session = new UserSession("user_123", "bearer_xyz_789", { name: "Budi", role: "admin" });
const logger = new AuditLogger();

// Berikan akses terbatas ke Logger
session.grantAccessTo(logger);

// Logger mencoba membaca data
logger.logSession(session);

// Instance sendiri menggunakan Symbol untuk validasi
console.log("Validasi token salah:", session.validateRequest("wrong_token")); // false
console.log("Validasi token benar:", session.validateRequest("bearer_xyz_789")); // true

// Refresh token menggunakan Symbol
session.refreshToken("new_bearer_abc_456");
console.log("Validasi token baru:", session.validateRequest("new_bearer_abc_456")); // true

// Menguji state internal
session.incrementFailedAttempts();
session.incrementFailedAttempts();

console.log("\n=== Skenario Selesai ===");
