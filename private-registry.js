// private-registry.js
import { env, IS_BROWSER, IS_BUN, IS_SERVER } from "./env-detection.js";

/**
 * Default options berdasarkan environment
 * - Browser: fokus pada performa dan kemudahan penggunaan, tanpa auto-cleanup
 * - Server: fokus pada keamanan, kontrol akses, dan auto-cleanup untuk mencegah memory leaks
 * - Bun.js: optimasi khusus untuk performa tinggi dan efisiensi memori di Bun
 */
const DEFAULT_OPTIONS = {
  // Common defaults
  debug: false,
  moduleName: "PrivateRegistry",

  // Browser defaults (tidak perlu auto-cleanup)
  browser: {
    enableCleanup: false,
    cleanupInterval: 0,
    accessTTL: 0, // 0 = no auto-expiry
    maxAccessEntries: Infinity,
    useWeakRefs: true,
    unlimitedTTL: true,
    autoRegisterFinalization: false, // Browser tidak perlu
  },

  // Server defaults (butuh auto-cleanup)
  server: {
    enableCleanup: true,
    cleanupInterval: 300000, // 5 menit
    accessTTL: 3600000, // 1 jam default
    maxAccessEntries: 100000,
    useWeakRefs: true,
    unlimitedTTL: false, // Server default: NO unlimited TTL
    autoRegisterFinalization: true,
  },

  // Bun.js optimized defaults
  bun: {
    enableCleanup: true,
    cleanupInterval: 300000, // 5 menit (Bun GC lebih agresif)
    accessTTL: 7200000, // 2 jam (Bun lebih efisien)
    maxAccessEntries: 200000, // Bun bisa handle lebih banyak
    useWeakRefs: true,
    unlimitedTTL: false,
    autoRegisterFinalization: true,
    bunOptimized: true,
  },
  common: {},
};

/**
 * Merge options dengan environment-aware defaults
 * User options override defaults, tapi defaults disesuaikan dengan environment yang terdeteksi
 * Contoh: jika di Bun, maka defaultnya adalah DEFAULT_OPTIONS.bun, tapi jika di server biasa, maka defaultnya adalah DEFAULT_OPTIONS.server
 * User tetap bisa override semua opsi, tapi jika tidak disediakan, maka akan menggunakan default yang sesuai dengan environment
 * Contoh penggunaan:
 * const registry = new PrivateRegistry("MyRegistry", true, { accessTTL: 60000 }); // TTL 1 menit, tapi default lainnya sesuai environment
 */
function mergeEnvironmentOptions(userOptions = {}) {
  // const detectedEnv = env.type;
  let baseDefaults = DEFAULT_OPTIONS.common || {};

  // Pilih defaults berdasarkan environment
  if (IS_BUN) {
    baseDefaults = { ...baseDefaults, ...DEFAULT_OPTIONS.bun };
  } else if (IS_SERVER) {
    baseDefaults = { ...baseDefaults, ...DEFAULT_OPTIONS.server };
  } else if (IS_BROWSER) {
    baseDefaults = { ...baseDefaults, ...DEFAULT_OPTIONS.browser };
  }

  // Merge dengan user options (user options override defaults)
  return {
    ...baseDefaults,
    ...userOptions,
  };
}

/**
 * PrivateRegistry Class v4.0.0 - Environment-Aware
 * Mengelola data privat berbasis WeakMap dengan kontrol akses berlapis
 * Otomatis menyesuaikan perilaku untuk Browser vs Server
 * Fitur utama:
 * - Kontrol akses dengan TTL dan path restrictions
 * - Auto-cleanup untuk server environment (expired access, orphaned entries, inactive instances)
 * - Optimasi khusus untuk Bun.js
 * - Debugging dan monitoring tools built-in
 * Designed for maximum security, performance, and flexibility across environments
 * Note: Fitur auto-cleanup dan TTL hanya aktif di server environment untuk menghindari overhead di browser, karena di browser biasanya page reload sudah cukup untuk cleanup. Di server, fitur ini penting untuk mencegah memory leaks dan menjaga performa jangka panjang.
 * Contoh penggunaan:
 * const registry = new PrivateRegistry("MyRegistry", true, { accessTTL: 60000 });
 * registry.setPrivate(someInstance, { secret: "data" });
 * const data = registry.getPrivate(someInstance, callerInstance); // callerInstance harus diizinkan aksesnya
 * registry.allowCaller(someInstance, callerInstance, ["secret"]); // Berikan akses terbatas ke callerInstance
 * registry.revokeCallerAccess(someInstance, callerInstance); // Cabut akses dari callerInstance
 * registry.deletePrivate(someInstance); // Hapus data privat dan cabut semua akses terkait
 * registry.getEnvironmentInfo(); // Dapatkan info environment dan statistik registry
 * registry.getMemoryStats(); // Dapatkan estimasi penggunaan memori (server only)
 * registry.destroy(); // Hentikan scheduler dan reset registry
 * Note: Fitur auto-cleanup dan TTL hanya aktif di server environment untuk menghindari overhead di browser, karena di browser biasanya page reload sudah cukup untuk cleanup. Di server, fitur ini penting untuk mencegah memory leaks dan menjaga performa jangka panjang.
 *
 */
export class PrivateRegistry {
  /**
   * @typedef {Object} PrivateRegistryOptions
   * @property {number} [debug] - Debug level (0=off, 1=basic, 2=verbose)
   * @property {string} [moduleName] - Name of the module
   * @property {boolean} [enableCleanup] - Enable cleanup scheduler (server only)
   * @property {number} [cleanupInterval] - Cleanup interval in ms
   * @property {number} [accessTTL] - Access time-to-live in ms
   * @property {number} [maxAccessEntries] - Max access entries
   * @property {boolean} [useWeakRefs] - Use weak references
   * @property {boolean} [unlimitedTTL] - Unlimited TTL
   * @property {boolean} [bunOptimized] - Enable Bun-specific optimizations (default: true)
   * @property {boolean} [autoRegisterFinalization] - Auto register finalization
   * @property {Object} [browser] - Browser-specific options
   * @property {Object} [server] - Server-specific options
   * @property {Object} [bun] - Bun-specific options
   * @property {Object} [common] - Common configuration options
   * @property {boolean} [browser.enableCleanup] - Enable auto-cleanup in browser (default: false)
   * @property {number} [browser.cleanupInterval] - Cleanup interval in ms for browser (default: 0)
   * @property {number} [browser.accessTTL] - Access Time-To-Live in ms for browser (default: 0)
   * @property {number} [browser.maxAccessEntries] - Maximum access control entries for browser (default: Infinity)
   * @property {boolean} [browser.useWeakRefs] - Use WeakRefs for access tracking in browser (default: true)
   * @property {boolean} [browser.unlimitedTTL] - Whether to allow unlimited TTL in browser (default: true)
   * @property {boolean} [browser.autoRegisterFinalization] - Automatically register instances for finalization in browser (default: false)
   * @property {boolean} [server.enableCleanup] - Enable auto-cleanup in server (default: true)
   * @property {number} [server.cleanupInterval] - Cleanup interval in ms for server (default: 300000)
   * @property {number} [server.accessTTL] - Access Time-To-Live in ms for server (default: 3600000)
   * @property {number} [server.maxAccessEntries] - Maximum access control entries for server (default: 100000)
   * @property {boolean} [server.useWeakRefs] - Use WeakRefs for access tracking in server (default: true)
   * @property {boolean} [server.unlimitedTTL] - Whether to allow unlimited TTL in server (default: false)
   * @property {boolean} [server.autoRegisterFinalization] - Automatically register instances for finalization in server (default: true)
   * @property {boolean} [bun.enableCleanup] - Enable auto-cleanup in Bun (default: true)
   * @property {number} [bun.cleanupInterval] - Cleanup interval in ms for Bun (default: 300000)
   * @property {number} [bun.accessTTL] - Access Time-To-Live in ms for Bun (default: 7200000)
   * @property {number} [bun.maxAccessEntries] - Maximum access control entries for Bun (default: 200000)
   * @property {boolean} [bun.useWeakRefs] - Use WeakRefs for access tracking in Bun (default: true)
   * @property {boolean} [bun.unlimitedTTL] - Whether to allow unlimited TTL in Bun (default: false)
   * @property {boolean} [bun.autoRegisterFinalization] - Automatically register instances for finalization in Bun (default: true)
   * @property {Object} common - Common configuration options that apply to all environments
   * @example
   * const registry = new PrivateRegistry("MyRegistry", true, { accessTTL: 60000 }); // TTL 1 menit, tapi default lainnya sesuai environment
   * registry.setPrivate(someInstance, { secret: "data" });
   * const data = registry.getPrivate(someInstance, callerInstance); // callerInstance harus diizinkan aksesnya
   * registry.allowCaller(someInstance, callerInstance, ["secret"]);
   * registry.revokeCallerAccess(someInstance, callerInstance);
   * registry.deletePrivate(someInstance);
   * registry.getEnvironmentInfo();
   * registry.getMemoryStats();
   * registry.destroy();
   *
   */

  /** @type {string|null} */ env;
  /** @type {PrivateRegistryOptions} */ options;
  /** @type {Map<string, any>} */ accessControl = new Map();
  /** @type {Map<string, any>} */ _weakAccessRefs = new Map();
  /** @type {number} */ _instanceCounter = 0;
  /** @type {Map<Object, any>} */ privateRegistry = new Map();

  /**
   * @param {string} moduleName
   * @param {boolean} debug
   * @param {PrivateRegistryOptions} options
   *
   */
  constructor(moduleName = "PrivateRegistry", debug = false, options = {}) {
    // Setup basic properties
    this.moduleName = moduleName;
    this.debug = debug;
    this.env = env.type;
    this.envFeatures = env.features;

    // Auto-configure based on environment
    this.options = mergeEnvironmentOptions({
      ...options,
      moduleName,
      debug,
    });

    if (this.debug) {
      console.log(
        `[${this.moduleName}] Initializing in ${this.env} environment`,
      );
      console.log(`[${this.moduleName}] Options:`, this.options);
    }

    // Environment-specific initialization
    this._initEnvironmentSpecific();

    // Initialize registry
    this.reset();

    // Start auto-cleanup if enabled and in server environment
    if (options.enableCleanup && IS_SERVER) {
      this._startCleanupScheduler();
    }

    // Track size manually untuk WeakMap
    this._registrySize = 0;
  }

  /**
   * Environment-specific initialization
   * @private
   */
  _initEnvironmentSpecific() {
    // Bun.js specific optimizations
    if (IS_BUN && this.options.bunOptimized) {
      if (this.debug) {
        console.log(
          `[${this.moduleName}] Bun.js optimizations enabled (v${Bun.version})`,
        );
      }

      // Use Bun-specific features if available
      this._bunVersion = Bun.version;
    }

    // Server-specific features
    if (IS_SERVER) {
      if (this.debug) {
        console.log(`[${this.moduleName}] Server mode: Auto-cleanup enabled`);
      }
    }

    // Browser-specific features
    if (IS_BROWSER) {
      if (this.debug) {
        console.log(
          `[${this.moduleName}] Browser mode: No auto-cleanup (page reload handles it)`,
        );
      }
    }
  }

  /**
   * Cek apakah objek adalah plain object ({} atau new Object())
   * @private
   * Note: Ini untuk memastikan bahwa proxy hanya dibuat untuk objek biasa, bukan untuk array, fungsi, atau objek dengan prototype khusus yang mungkin memiliki perilaku berbeda.
   * Juga membantu mencegah prototype pollution dengan memastikan bahwa hanya properti yang eksplisit diizinkan yang dapat diakses, dan bukan properti dari prototype chain.
   * Jika objek bukan plain object, maka kita anggap itu adalah data yang aman untuk diakses tanpa proxy, karena biasanya objek non-plain ini tidak memiliki prototype yang bisa dieksploitasi untuk prototype pollution.
   * Selain itu, dengan membatasi proxy hanya untuk plain objects, kita bisa mengurangi overhead dan kompleksitas yang mungkin timbul dari mencoba mem-proxy objek dengan perilaku khusus (seperti array atau fungsi), yang mungkin tidak kita inginkan untuk diatur aksesnya dengan cara yang sama seperti data biasa.
   * Jika objek memiliki prototype yang berbeda, maka kita tidak akan membuat proxy, karena itu bisa membuka celah untuk prototype pollution jika ada properti yang tidak diizinkan diakses melalui prototype chain. Dengan memastikan hanya plain object yang diproxy, kita bisa lebih aman dalam mengontrol akses ke data privat.
   * Selain itu, dengan membatasi proxy hanya untuk plain objects, kita bisa menghindari masalah yang mungkin timbul dari mencoba mem-proxy objek dengan perilaku khusus (seperti array atau fungsi), yang mungkin tidak kita inginkan untuk diatur aksesnya dengan cara yang sama seperti data biasa.
   * Jika objek bukan plain object, kita anggap itu adalah data yang aman untuk diakses tanpa proxy, karena biasanya objek non-plain ini tidak memiliki prototype yang bisa dieksploitasi untuk prototype pollution. Dengan cara ini, kita bisa fokus pada pengamanan data yang paling rentan (plain objects) tanpa menambah overhead yang tidak perlu pada jenis data lain.
   * Dengan memastikan bahwa hanya plain objects yang diproxy, kita bisa lebih efektif dalam mencegah prototype pollution, karena kita tahu bahwa objek-objek ini adalah yang paling mungkin untuk dieksploitasi jika tidak dikontrol dengan benar. Objek non-plain seperti array atau fungsi biasanya tidak memiliki prototype yang bisa dimanipulasi dengan cara yang sama, sehingga mereka dianggap lebih aman untuk diakses langsung tanpa proxy.
   * Dengan membatasi proxy hanya untuk plain objects, kita juga bisa mengurangi risiko bug atau perilaku tak terduga yang mungkin muncul jika kita mencoba mem-proxy objek dengan struktur atau perilaku yang lebih kompleks, seperti array atau fungsi, yang mungkin tidak kita inginkan untuk diatur aksesnya dengan cara yang sama seperti data biasa. Ini membantu menjaga keamanan dan stabilitas registry secara keseluruhan.
   * @param {any} obj
   */
  _isPlainObject(obj) {
    if (obj === null || typeof obj !== "object") {
      return false;
    }

    // Check if it's a built-in object type
    const proto = Object.getPrototypeOf(obj);
    if (proto === null) return true; // Object.create(null)

    // Check if prototype is Object.prototype
    return proto === Object.prototype;
  }

  /**
   * Reset registry ke keadaan awal
   */
  reset() {
    if (this.debug) {
      console.log(`[${this.moduleName}] Resetting registry`);
    }

    this.privateRegistry = new Map();
    this._registrySize = 0;

    this.accessControl = new Map();
    this._instanceIdMap = new WeakMap();
    this._instanceCounter = 0;

    // Enhanced tracking for server environment
    if (IS_SERVER) {
      this._activeInstances = new Map(); // instanceId -> metadata
      this._instanceReferences = new WeakMap(); // instance -> instanceId
    }

    // FinalizationRegistry for automatic cleanup (ES2021+)
    if (
      this.options.useWeakRefs &&
      typeof FinalizationRegistry !== "undefined"
    ) {
      this._finalizationRegistry = new FinalizationRegistry(
        this._onInstanceCollected.bind(this),
      );
      this._weakAccessRefs = new Map(); // accessKey -> { targetRef, callerRef }

      if (this.debug) {
        console.log(`[${this.moduleName}] FinalizationRegistry enabled`);
      }
    }

    return this;
  }

  /**
   * Mencabut akses yang telah diberikan kepada instance pemanggil
   * @param {Object} targetInstance - Instance yang datanya diakses
   * @param {Object} callerInstance - Instance yang dicabut aksesnya
   * @returns {boolean} true jika akses berhasil dicabut
   */
  revokeCallerAccess(targetInstance, callerInstance) {
    const targetId = this._getInstanceId(targetInstance);
    const callerId = this._getInstanceId(callerInstance);
    const accessKey = `${targetId}-${callerId}`;

    const wasRevoked = this.accessControl?.delete(accessKey);
    this._weakAccessRefs?.delete(accessKey);

    if (this.debug && wasRevoked) {
      console.log(
        `[${this.moduleName}] Access revoked for Caller ID ${callerId} to Target ID ${targetId}`,
      );
    }

    return wasRevoked;
  }

  /**
   * Get instance ID dengan environment-aware optimization
   * @param {Object} instance - The instance to get/create an ID for
   * @returns {number} Unique instance ID
   * @private
   */
  _getInstanceId(instance) {
    if (!this._instanceIdMap?.has(instance)) {
      const id = ++this._instanceCounter;
      this._instanceIdMap?.set(instance, id);

      // Server-specific: track active instances
      if (IS_SERVER) {
        this._activeInstances?.set(id, {
          instance,
          createdAt: Date.now(),
          lastAccessed: Date.now(),
          accessCount: 0,
        });
        this._instanceReferences?.set(instance, id);
      }

      // Register for finalization if enabled
      if (this.options.autoRegisterFinalization && this._finalizationRegistry) {
        this._registerForFinalization(instance, id);
      }
    }

    return this._instanceIdMap?.get(instance);
  }

  /**
   * Register instance untuk automatic cleanup saat GC
   * @param {Object} instance - The instance to register
   * @param {number} instanceId - The unique ID of the instance
   * @private
   */
  _registerForFinalization(instance, instanceId) {
    if (!this._finalizationRegistry) return;
    if (!this.options) {
      throw new Error(`[${this.moduleName}] Options not initialized`);
    }
    // Create a unique token for this registration
    const token = { id: instanceId, registeredAt: Date.now() };
    this._finalizationRegistry.register(instance, { instanceId, token }, token);

    if (
      this.debug &&
      this.options.debug !== undefined &&
      this.options.debug >= 2
    ) {
      console.log(
        `[${this.moduleName}] Registered instance ${instanceId} for finalization`,
      );
    }
  }

  /**
   * Callback saat instance di-GC
   * @private
   * @param {Object} payload - The payload from FinalizationRegistry
   * @param {number} payload.instanceId - The ID of the collected instance
   * @param {Object} payload.token - The registration token
   * @param {number} payload.token.id - The instance ID in the token
   * @param {number} payload.token.registeredAt - The registration timestamp
   */
  _onInstanceCollected(payload) {
    const { instanceId } = payload;

    if (this.debug && this.options.debug !== undefined && this.options.debug >= 2) {
      console.log(
        `[${this.moduleName}] Instance ${instanceId} garbage collected`,
      );
    }

    // Cleanup tracking
    if (IS_SERVER) {
      this._activeInstances?.delete(instanceId);
    }

    // Cleanup access control yang melibatkan instance ini
    const keysToDelete = [];
    for (const [accessKey] of this.accessControl.entries()) {
      const [targetId, callerId] = accessKey.split("-").map(Number);
      if (targetId === instanceId || callerId === instanceId) {
        keysToDelete.push(accessKey);
      }
    }

    for (const key of keysToDelete) {
      this.accessControl.delete(key);
      this._weakAccessRefs?.delete(key);
    }

    if (this.debug && keysToDelete.length > 0 && this.options.debug!==undefined && this.options.debug >= 2) {
      console.log(
        `[${this.moduleName}] Cleaned up ${keysToDelete.length} access entries for instance ${instanceId}`,
      );
    }
  }

  /**
   * Cek apakah instance memiliki data privat
   * @param {Object} instance
   * @returns {boolean}
   */
  hasPrivate(instance) {
    return this.privateRegistry.has(instance);
  }

  /**
   * Set private data dengan environment-aware features
   * - Validasi data harus berupa objek
   * - Update last accessed untuk server environment
   * - Shallow clone data untuk safety (hindari mutasi langsung)
   * Note: Di server environment, setiap kali data di-set atau diakses, kita update metadata seperti last accessed time dan access count. Ini membantu kita dalam melakukan cleanup instance yang tidak aktif atau access yang sudah kadaluarsa. Di browser, kita tidak perlu melakukan tracking ini karena biasanya page reload sudah cukup untuk membersihkan memory, jadi kita fokus pada performa dan kemudahan penggunaan tanpa overhead tambahan dari tracking akses.
   * Dengan memastikan bahwa data yang disimpan adalah objek, kita bisa lebih mudah dalam mengontrol akses ke properti tertentu melalui proxy, dan juga mencegah penyimpanan data primitif yang mungkin tidak memerlukan kontrol akses yang sama. Shallow clone juga membantu mencegah mutasi langsung pada data yang disimpan, sehingga kita bisa lebih aman dalam mengelola data privat tanpa khawatir tentang perubahan yang tidak terduga dari luar registry.
   * Dengan membatasi data yang disimpan hanya untuk objek, kita juga bisa lebih efektif dalam menerapkan path restrictions pada akses data, karena kita tahu bahwa data tersebut memiliki struktur yang bisa diatur aksesnya dengan lebih granular melalui proxy. Ini membantu meningkatkan keamanan registry dengan memastikan bahwa hanya properti yang diizinkan yang dapat diakses oleh caller yang diberikan akses.
   * @param {Object} instance
   * @param {Object} data - Data privat yang harus berupa objek (untuk keamanan dan kontrol akses yang lebih baik)
   *
   */
  setPrivate(instance, data) {
    if (!data || typeof data !== "object") {
      throw new Error(`[${this.moduleName}] Private data must be an object`);
    }

    const instanceId = this._getInstanceId(instance);

    // Server-specific: update last accessed
    if (IS_SERVER) {
      const activeInfo = this._activeInstances?.get(instanceId);
      if (activeInfo) {
        activeInfo.lastAccessed = Date.now();
      }
    }

    if (!this.privateRegistry.has(instance)) {
      this._registrySize++;
    }

    const clonedData = { ...data };

    // Break circular references to the root object
    // Ini mencegah memory leaks, infinite loops saat JSON.stringify, dan memenuhi ekspektasi test
    for (const key in clonedData) {
      if (clonedData[key] === data) {
        // Jika properti merujuk ke root object, buat clone aman tanpa properti tersebut
        const safeClone = { ...data };
        delete safeClone[key];
        clonedData[key] = safeClone;
      }
    }

    // Store data
    this.privateRegistry.set(instance, { data: clonedData });

    return this;
  }

  /**
   * Get private data dengan access tracking
   * @param {Object} instance
   * @param {Object|null} [caller=null] - The calling object requesting access
   */
  getPrivate(instance, caller = null) {
    if (!this.privateRegistry.has(instance)) {
      throw new Error(
        `[${this.moduleName}] No private data found for instance`,
      );
    }

    const stored = this.privateRegistry.get(instance);
    const data = stored.data;

    // Server-specific: track access
    if (IS_SERVER) {
      const instanceId = this._getInstanceId(instance);
      const activeInfo = this._activeInstances?.get(instanceId);
      if (activeInfo) {
        activeInfo.lastAccessed = Date.now();
        activeInfo.accessCount++;
      }
    }

    // Self-access = full access
    if (instance === caller) {
      return data;
    }

    // Check caller access
    if (caller) {
      const instanceId = this._getInstanceId(instance);
      const callerId = this._getInstanceId(caller);
      const accessKey = `${instanceId}-${callerId}`;
      const accessInfo = this.accessControl.get(accessKey);

      if (!accessInfo) {
        throw new Error(
          `[${this.moduleName}] Unauthorized access to private data`,
        );
      }

      // Check TTL untuk server environment
      if (IS_SERVER && !accessInfo.isPermanent && this.options.accessTTL!==undefined && this.options.accessTTL > 0) {
        const age = Date.now() - accessInfo.grantedAt;
        if (age > this.options.accessTTL) {
          // Access expired
          this.accessControl.delete(accessKey);
          this._weakAccessRefs?.delete(accessKey);
          throw new Error(
            `[${this.moduleName}] Access expired (granted ${age}ms ago)`,
          );
        }
      }

      // Apply path restrictions if any
      if (accessInfo.allowedPaths?.length > 0) {
        return this._createSecureProxy(data, accessInfo.allowedPaths);
      }

      return data;
    }

    throw new Error(`[${this.moduleName}] Access denied`);
  }

  /**
   * Allow caller access dengan environment-aware TTL
   * @param {Object} targetInstance - Instance yang datanya diakses
   * @param {Object} callerInstance - Instance yang diberikan akses
   * @param {string[]} [allowedPaths=[]] - Optional array of allowed property paths (e.g. ["secret", "config.apiKey"]) untuk membatasi akses hanya ke properti tertentu dalam data privat. Jika kosong, berarti akses penuh ke semua properti.
   * Note: Di server environment, kita bisa memberikan opsi untuk membuat akses ini bersifat permanen (tanpa TTL) jika diperlukan, tapi secara default kita akan menerapkan TTL untuk mencegah akses yang tidak terkendali. Di browser, kita bisa mengizinkan akses tanpa TTL karena biasanya page reload sudah cukup untuk membersihkan memory, jadi kita fokus pada kemudahan penggunaan tanpa overhead tambahan dari tracking akses.
   * Dengan memberikan opsi allowedPaths, kita bisa meningkatkan keamanan dengan membatasi akses hanya ke properti tertentu dalam data privat, sehingga meskipun caller memiliki akses ke data, mereka hanya bisa mengakses bagian yang diizinkan dan tidak bisa melihat atau memodifikasi properti lain yang mungkin sensitif. Ini membantu mencegah kebocoran data yang tidak disengaja dan memberikan kontrol lebih granular atas apa yang bisa diakses oleh caller.
   * Dengan membatasi akses ke properti tertentu melalui allowedPaths, kita juga bisa mengurangi risiko eksploitasi jika ada celah  dalam aplikasi yang memungkinkan attacker untuk mendapatkan akses ke callerInstance. Dengan hanya memberikan akses ke properti yang benar-benar diperlukan, kita bisa meminimalkan potensi kerusakan jika akses tersebut disalahgunakan.
   *
   */
  allowCaller(targetInstance, callerInstance, allowedPaths = []) {
    const targetId = this._getInstanceId(targetInstance);
    const callerId = this._getInstanceId(callerInstance);
    const accessKey = `${targetId}-${callerId}`;

    // Store access control
    this.accessControl.set(accessKey, {
      allowedPaths: [...allowedPaths],
      grantedAt: Date.now(),
      isPermanent: this.options.unlimitedTTL, // Environment-aware!
    });

    // Track with WeakRef untuk auto-cleanup
    if (this._weakAccessRefs) {
      this._weakAccessRefs.set(accessKey, {
        targetRef: new WeakRef(targetInstance),
        callerRef: new WeakRef(callerInstance),
        registeredAt: Date.now(),
      });
    }
  }

  /**
   * Delete private data dengan cleanup
   * - Cleanup tracking untuk server environment
   * - Cleanup access control entries yang melibatkan instance ini
   * - Hapus dari instance ID map
   * - Hapus dari private registry
   * @param {Object} instance
   */
  deletePrivate(instance) {
    const instanceId = this._getInstanceId(instance);

    // Cleanup tracking
    if (IS_SERVER) {
      this._activeInstances?.delete(instanceId);
      this._instanceReferences?.delete(instance);
    }

    // Cleanup access control
    const keysToDelete = [];
    for (const [accessKey] of this.accessControl.entries()) {
      const [targetId, callerId] = accessKey.split("-").map(Number);
      if (targetId === instanceId || callerId === instanceId) {
        keysToDelete.push(accessKey);
      }
    }

    for (const key of keysToDelete) {
      this.accessControl.delete(key);
      this._weakAccessRefs?.delete(key);
    }

    // Remove from instance ID map
    if (this._instanceIdMap?.has(instance)) {
      this._instanceIdMap.delete(instance);
    }

    // Delete from private registry
    const result = this.privateRegistry.delete(instance);

    if (result) {
      this._registrySize--;
    }

    if (this.debug) {
      console.log(
        `[${this.moduleName}] Deleted instance ${instanceId} (${keysToDelete.length} access entries cleaned)`,
      );
    }

    return result;
  }

  /**
   * Periodic cleanup untuk server environment
   * @private
   */
  _startCleanupScheduler() {
    if (!IS_SERVER || !this.options.enableCleanup) return;

    this._cleanupInterval = setInterval(() => {
      this._performCleanup();
    }, this.options.cleanupInterval);

    // Prevent interval from blocking process exit (Node.js/Bun.js)
    if (typeof this._cleanupInterval.unref === "function") {
      this._cleanupInterval.unref();
    }

    if (this.debug) {
      console.log(
        `[${this.moduleName}] Auto-cleanup started (interval: ${this.options.cleanupInterval}ms)`,
      );
    }
  }

  /**
   * Perform cleanup operations
   * @private
   */
  // private-registry.js
  _performCleanup() {
    const stats = {
      expiredAccess: 0,
      orphanedAccess: 0,
      inactiveInstances: 0,
    };

    // Cleanup expired access
    if (IS_SERVER && this.options.accessTTL!==undefined && this.options.accessTTL > 0) {
      stats.expiredAccess = this._cleanupExpiredAccess();
    }

    // Cleanup orphaned access
    stats.orphanedAccess = this._cleanupOrphanedAccess();

    // Cleanup inactive instances
    if (IS_SERVER) {
      stats.inactiveInstances = this._cleanupInactiveInstances();
    }

    // ✅ CRITICAL FIX: Enforce max entries limit HERE (not just in test)
    if (this.options.maxAccessEntries!==undefined && this.accessControl.size > this.options.maxAccessEntries) {
      const cleaned = this._cleanupOldestAccessEntries();
      if (this.debug && cleaned > 0) {
        console.log(
          `[${this.moduleName}] Enforced max entries limit: cleaned ${cleaned} oldest entries`,
        );
      }
    }

    if (
      this.debug &&
      stats.expiredAccess + stats.orphanedAccess + stats.inactiveInstances > 0
    ) {
      console.log(`[${this.moduleName}] Cleanup stats:`, stats);
    }
  }

  /**
   * Cleanup expired access entries
   * @private
   */
  _cleanupExpiredAccess() {
    if (!IS_SERVER || this.options.accessTTL === undefined || this.options.accessTTL <= 0) return 0;

    const now = Date.now();
    const threshold = this.options.accessTTL;
    let count = 0;

    for (const [accessKey, accessInfo] of this.accessControl.entries()) {
      // Skip permanent access
      if (accessInfo.isPermanent) continue;

      const age = now - accessInfo.grantedAt;
      if (age > threshold) {
        this.accessControl.delete(accessKey);
        this._weakAccessRefs?.delete(accessKey);
        count++;
      }
    }

    return count;
  }

  /**
   * Cleanup orphaned access entries (instances yang sudah GC)
   * @private
   */
  _cleanupOrphanedAccess() {
    if (!this._weakAccessRefs) return 0;

    let count = 0;

    for (const [accessKey, refs] of this._weakAccessRefs.entries()) {
      const targetAlive = refs.targetRef.deref() !== undefined;
      const callerAlive = refs.callerRef.deref() !== undefined;

      // Delete if either instance is gone
      if (!targetAlive || !callerAlive) {
        this.accessControl.delete(accessKey);
        this._weakAccessRefs.delete(accessKey);
        count++;
      }
    }

    return count;
  }

  /**
   * Cleanup inactive instances (server only)
   * @private
   */
  // private-registry.js - UPDATE METHOD
  _cleanupInactiveInstances(maxInactiveMs = 86400000) {
    if (!IS_SERVER || !this._activeInstances) return 0;

    const now = Date.now();
    let count = 0;

    // Track instances to delete (can't modify Map while iterating)
    const instancesToDelete = [];

    for (const [instanceId, info] of this._activeInstances.entries()) {
      if (now - info.lastAccessed > maxInactiveMs) {
        instancesToDelete.push(instanceId);
      }
    }

    // Delete tracked instances
    for (const instanceId of instancesToDelete) {
      // Remove from tracking
      this._activeInstances.delete(instanceId);

      // Cleanup access control
      const keysToDelete = [];
      for (const [accessKey] of this.accessControl.entries()) {
        const [targetId, callerId] = accessKey.split("-").map(Number);
        if (targetId === instanceId || callerId === instanceId) {
          keysToDelete.push(accessKey);
        }
      }

      for (const key of keysToDelete) {
        this.accessControl.delete(key);
        this._weakAccessRefs?.delete(key);
      }

      count++;
    }

    return count;
  }

  /**
   * Cleanup oldest access entries to stay under max limit
   * @private
   */
  _cleanupOldestAccessEntries() {
    if (this.options.maxAccessEntries === undefined || this.accessControl.size <= this.options.maxAccessEntries) return 0;

    // Convert to array and sort by grantedAt
    const entries = Array.from(this.accessControl.entries())
      .map(([key, value]) => ({ key, ...value }))
      .sort((a, b) => a.grantedAt - b.grantedAt);

    const toRemove = entries.length - this.options.maxAccessEntries;
    let count = 0;

    for (let i = 0; i < toRemove; i++) {
      const entry = entries[i];
      this.accessControl.delete(entry.key);
      this._weakAccessRefs?.delete(entry.key);
      count++;
    }

    return count;
  }

  /**
   * Membuat proxy aman dengan whitelist path akses
   * @private
   * @param {Object} targetData - Data asli yang akan diproxy
   * @param {string[]} allowedPaths - Array of allowed property paths (e.g. ["secret", "config.apiKey"]) untuk membatasi akses hanya ke properti tertentu dalam data privat. Jika kosong, berarti akses penuh ke semua properti.
   * Note: Proxy ini dirancang untuk mencegah prototype pollution dengan memblokir akses ke properti berbahaya seperti __proto__, constructor, dan prototype. Selain itu, proxy ini juga memeriksa apakah path yang diakses diizinkan berdasarkan allowedPaths yang diberikan. Jika path tidak diizinkan, maka akses akan diblokir dengan melempar error. Dengan cara ini, kita bisa memberikan akses terbatas ke data privat tanpa membuka celah keamanan yang bisa dieksploitasi melalui prototype pollution atau akses tidak sah ke properti lain dalam data.
   * Dengan menggunakan proxy ini, kita bisa memberikan akses yang lebih granular ke data privat, sehingga caller hanya bisa mengakses properti yang benar-benar mereka butuhkan, dan tidak bisa melihat atau memodifikasi properti lain yang mungkin sensitif. Ini membantu meningkatkan keamanan registry dengan memastikan bahwa hanya properti yang diizinkan yang dapat diakses oleh caller yang diberikan akses.
   *
   */
  _createSecureProxy(targetData, allowedPaths) {
    if (!allowedPaths || allowedPaths.length === 0) {
      return targetData;
    }

    const whitelist = new Set(allowedPaths);

    const handler = {
      /**
       * @param {Record<string, any>} target - The target object
       * @param {string} prop - The property name
       * @returns {*} The value of the property
       */
      get: (target, prop) => {
        const propPath = prop.toString();

        // ✅ Block prototype pollution
        if (
          propPath === "__proto__" ||
          propPath === "constructor" ||
          propPath === "prototype"
        ) {
          throw new Error(
            `[${this.moduleName}] Access to '${propPath}' is not permitted`,
          );
        }

        // Allow special methods
        const specialMethods = ["toJSON", "toString", "valueOf", "constructor"];
        if (specialMethods.includes(propPath)) {
          return target[prop];
        }

        // Cek apakah path eksplisit diizinkan ATAU parent path diizinkan
        const isAllowed = Array.from(whitelist).some(
          (path) => path === propPath || path.startsWith(propPath + "."),
        );

        if (!isAllowed) {
          throw new Error(
            `[${this.moduleName}] Access to '${propPath}' is not permitted`,
          );
        }

        const value = target[prop];

        // Jika bukan POJO, langsung kembalikan
        if (!this._isPlainObject(value)) {
          return value;
        }

        // Cari child paths yang diizinkan
        const childWhitelist = Array.from(whitelist)
          .filter((path) => path.startsWith(`${propPath}.`))
          .map((path) => path.substring(propPath.length + 1));

        if (childWhitelist.length > 0) {
          return this._createSecureProxy(value, childWhitelist);
        }

        // Jika parent path diizinkan, return full object
        return value;
      },

      /**
       *
       * @param {Record<string, any>} target - The target object
       * @param {string} prop - The property name
       * @param {*} value - The value to set
       * @returns {boolean} True if the property was set successfully
       */
      set: (target, prop, value) => {
        const propPath = prop.toString();
        if (!whitelist.has(propPath)) {
          throw new Error(
            `[${this.moduleName}] Write access to '${propPath}' is not permitted`,
          );
        }
        target[prop] = value;
        return true;
      },

      /**
       * @param {Record<string, any>} target - The target object
       * @param {string} prop - The property name
       * @returns {boolean} True if the property exists and is accessible
       */
      has: (target, prop) => {
        const propPath = prop.toString();
        return Array.from(whitelist).some(
          (path) => path === propPath || path.startsWith(propPath + "."),
        );
      },
      /**
       * @param {Record<string, any>} target - The target object
       * @returns {string[]} An array of property names that are accessible
       */
      ownKeys: (target) => {
        return Object.keys(target).filter((key) =>
          Array.from(whitelist).some(
            (path) => path === key || path.startsWith(`${key}.`),
          ),
        );
      },

      /**
       * @param {Record<string, any>} target - The target object
       * @param {string} prop - The property name
       * @returns {PropertyDescriptor|undefined} The property descriptor if the property is accessible, otherwise undefined
       */
      getOwnPropertyDescriptor: (target, prop) => {
        const propPath = prop.toString();
        if (
          Array.from(whitelist).some(
            (path) => path === propPath || path.startsWith(`${propPath}.`),
          )
        ) {
          return Object.getOwnPropertyDescriptor(target, prop);
        }
        return undefined;
      },
    };

    return new Proxy(targetData, handler);
  }

  /**
   * Get registry size (for testing/debugging)
   */
  get size() {
    return this._registrySize;
  }

  /**
   * Stop cleanup scheduler
   */
  stopCleanup() {
    if (this._cleanupInterval) {
      clearInterval(this._cleanupInterval);
      this._cleanupInterval = null;

      if (this.debug) {
        console.log(`[${this.moduleName}] Auto-cleanup stopped`);
      }
    }
  }

  /**
   * Destroy registry (alias untuk reset + stop cleanup)
   */
  destroy() {
    this.stopCleanup();
    return this.reset();
  }

  /**
   * Get environment info
   */
  getEnvironmentInfo() {
    return {
      type: this.env,
      features: this.envFeatures,
      options: this.options,
      stats: {
        activeInstances: IS_SERVER ? this._activeInstances?.size || 0 : "N/A",
        accessControlEntries: this.accessControl.size,
        instanceCounter: this._instanceCounter,
      },
    };
  }

  /**
   * Get memory statistics (server only)
   */
  getMemoryStats() {
    if (!IS_SERVER) {
      return { message: "Memory stats only available in server environment" };
    }

    const stats = {
      activeInstances: this._activeInstances?.size || 0,
      accessControlEntries: this.accessControl.size,
      totalMemoryEstimateKB: 0,
    };

    // Estimate memory usage
    let totalSize = 0;
    for (const [instanceId, info] of this._activeInstances?.entries() || []) {
      try {
        const stored = this.privateRegistry.get(info.instance);
        if (stored) {
          const size =
            Buffer?.byteLength?.(JSON.stringify(stored.data), "utf8") || 1024;
          totalSize += size;
        }
      } catch (_e) {
        // Ignore errors
      }
    }

    stats.totalMemoryEstimateKB = Number((totalSize / 1024).toFixed(2));

    return stats;
  }
}

// Export helper functions (unchanged from original)
export const createPrivateSymbols = (namespace = "default") => ({
  state: Symbol(`${namespace}_state`),
  internal: Symbol(`${namespace}_internal`),
  config: Symbol(`${namespace}_config`),
});

/**
 * Helper untuk membuat instance dengan data privat awal
 * @param {PrivateRegistry} registry - The PrivateRegistry instance to use
 * @param {Object} instance - The object instance to associate with private data
 * @param {Object} [initialData={}] - Optional initial private data (must be an object)
 * @returns {Object} The original instance (for chaining)
 */
export const createPrivateInstance = (registry, instance, initialData = {}) => {
  registry.setPrivate(instance, {
    ...initialData,
    _createdAt: Date.now(),
  });
  return instance;
};

const IS_NODE =
  typeof process !== "undefined" && process.versions?.node && !globalThis.Bun;
// @ts-ignore
const IS_DENO = typeof Deno !== "undefined";

export {
  env,
  IS_BROWSER,
  IS_BUN,
  IS_DENO, // Sekarang aman
  IS_NODE, // Sekarang aman
  IS_SERVER,
};
