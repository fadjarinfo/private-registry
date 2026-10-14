// env-detection.js
/**
 * Environment Detection Utility
 * Mendeteksi apakah berjalan di Browser, Node.js, atau Bun.js
 */
export const Environment = {
  // Environment types
  BROWSER: 'browser',
  NODE: 'node',
  BUN: 'bun',
  DENO: 'deno',
  UNKNOWN: 'unknown',

  _detected: null,
  _features: {},

  /**
   * Detect environment sekali saja (lazy initialization)
   */
  detect() {
    if (this._detected) return this._detected;

    // Check for Bun.js (harus dicek pertama karena Bun juga punya globalThis.process)
    if (typeof globalThis !== 'undefined' && 'Bun' in globalThis) {
      this._detected = this.BUN;
      this._features = {
        name: 'Bun',
        version: Bun.version || 'unknown',
        hasWeakRef: typeof WeakRef !== 'undefined',
        hasFinalizationRegistry: typeof FinalizationRegistry !== 'undefined',
        hasSetInterval: typeof setInterval !== 'undefined',
        hasProcess: typeof process !== 'undefined',
        isServer: true,
        supportsCleanup: true,
        bunOptimized: true 
      };
      return this._detected;
    }

    // Check for Deno
    if (typeof globalThis !== 'undefined' && 'Deno' in globalThis) {
      this._detected = this.DENO;
      this._features = {
        name: 'Deno',
        version: Deno.version?.deno || 'unknown',
        hasWeakRef: typeof WeakRef !== 'undefined',
        hasFinalizationRegistry: typeof FinalizationRegistry !== 'undefined',
        hasSetInterval: typeof setInterval !== 'undefined',
        hasProcess: false,
        isServer: true,
        supportsCleanup: true
      };
      return this._detected;
    }

    // Check for Node.js
    if (typeof process !== 'undefined' && process.versions?.node) {
      this._detected = this.NODE;
      this._features = {
        name: 'Node.js',
        version: process.versions.node,
        hasWeakRef: typeof WeakRef !== 'undefined',
        hasFinalizationRegistry: typeof FinalizationRegistry !== 'undefined',
        hasSetInterval: typeof setInterval !== 'undefined',
        hasProcess: true,
        isServer: true,
        supportsCleanup: true
      };
      return this._detected;
    }

    // Check for Browser
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      this._detected = this.BROWSER;
      this._features = {
        name: 'Browser',
        userAgent: navigator.userAgent,
        hasWeakRef: typeof WeakRef !== 'undefined',
        hasFinalizationRegistry: typeof FinalizationRegistry !== 'undefined',
        hasSetInterval: typeof setInterval !== 'undefined',
        hasProcess: false,
        isServer: false,
        supportsCleanup: false // Browser tidak perlu auto-cleanup (ada page reload)
      };
      return this._detected;
    }

    // Unknown environment
    this._detected = this.UNKNOWN;
    this._features = {
      name: 'Unknown',
      isServer: false,
      supportsCleanup: false
    };

    return this._detected;
  },

  /**
   * Get environment type
   */
  get type() {
    return this.detect();
  },

  /**
   * Get environment features
   */
  get features() {
    this.detect(); // Ensure detection is run
    return { ...this._features }; // Return copy
  },

  /**
   * Check if running in browser
   */
  isBrowser() {
    return this.type === this.BROWSER;
  },

  /**
   * Check if running in server environment (Node.js, Bun.js, Deno)
   */
  isServer() {
    return this.type === this.NODE || this.type === this.BUN || this.type === this.DENO;
  },

  /**
   * Check if running in Bun.js
   */
  isBun() {
    return this.type === this.BUN;
  },

  /**
   * Check if running in Node.js
   */
  isNode() {
    return this.type === this.NODE;
  },

  /**
   * Check if running in Deno
   */
  isDeno() {
    return this.type === this.DENO;
  },

  /**
   * Get environment name
   */
  getName() {
    return this.features.name;
  },

  /**
   * Get environment version
   */
  getVersion() {
    return this.features.version || 'unknown';
  },

  /**
   * Reset detection (untuk testing)
   */
  reset() {
    this._detected = null;
    this._features = {};
  }
};

// Export singleton instance
export const env = Environment;

// Export helper constants
export const IS_BROWSER = env.isBrowser();
export const IS_SERVER = env.isServer();
export const IS_BUN = env.isBun();
// export const IS_NODE = env.isNode();
// export const IS_DENO = env.isDeno();