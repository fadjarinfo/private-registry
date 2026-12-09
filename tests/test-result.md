bun test ./tests/private-registry.test.js
bun test v1.4.4 (38afee6c8)

tests\private-registry.test.js:
✅ PrivateRegistry v4.0 Test Suite Loaded
   Environment: bun
   Browser: false
   Server: true
   Bun.js: true
✓ PrivateRegistry - Basic Functionality > should create registry instance [0.74ms]
✓ PrivateRegistry - Basic Functionality > should detect environment correctly [0.48ms]
✓ PrivateRegistry - Basic Functionality > should store and retrieve private data [1.06ms]
✓ PrivateRegistry - Basic Functionality > should allow instance to mutate its own private data [0.24ms]
✓ PrivateRegistry - Basic Functionality > should throw error for non-object data [0.49ms]
✓ PrivateRegistry - Basic Functionality > should handle multiple instances independently [0.27ms]
✓ PrivateRegistry - Basic Functionality > should delete private data completely [0.54ms]
✓ PrivateRegistry - Basic Functionality > should reset registry and clear all data [0.22ms]
✓ PrivateRegistry - Basic Functionality > should handle nested objects correctly [0.22ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should deny access without explicit permission [0.47ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should deny access when caller is null (except self) [0.27ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should enforce path-based restrictions [2.09ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing parent paths when child is allowed [2.46ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing child paths when only parent is allowed [0.57ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent property enumeration on restricted data [0.74ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent hasOwnProperty on restricted properties [0.41ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent Object.getOwnPropertyNames on restricted data [0.36ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent in operator on restricted properties [0.54ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent Reflect.ownKeys on restricted data [0.27ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent writing to restricted properties [0.45ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent prototype pollution via Proxy [0.36ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing Symbol properties [0.49ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent JSON.stringify from exposing restricted data [0.60ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent spread operator from copying restricted data [0.40ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent Object.assign from copying restricted data [0.36ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing via for...in loop [0.33ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing non-enumerable properties [0.29ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing via Object.entries/values [0.37ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing via destructuring [0.55ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing via Proxy traps bypass [0.63ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing via Function.prototype.call/bind [0.26ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing via with statement (if supported) [0.31ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing via eval (context isolation) [0.34ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: multiple callers should have isolated access [1.08ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: revoking access should immediately deny further access [0.77ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing after instance deletion [0.73ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing via closure capture [0.40ms]
✓ PrivateRegistry - Security & Access Control > SECURITY: should prevent accessing via async/await context [0.46ms]
✓ PrivateRegistry - Memory Management > should cleanup expired access control entries [2502.11ms]
✓ PrivateRegistry - Memory Management > should cleanup orphaned access when instance is GC'd (WeakRef) [101.28ms]
✓ PrivateRegistry - Memory Management > should track active instances in server mode [0.35ms]
✓ PrivateRegistry - Memory Management > should update access tracking on getPrivate [0.27ms]
✓ PrivateRegistry - Memory Management > should cleanup inactive instances (server mode) [0.35ms]
✓ PrivateRegistry - Memory Management > should respect maxAccessEntries limit [3.28ms]
✓ PrivateRegistry - Memory Management > should cleanup on destroy [0.26ms]
✓ PrivateRegistry - Memory Management > should stop cleanup scheduler on destroy [0.12ms]
✓ PrivateRegistry - Memory Management > should not leak memory with many instances [104.23ms]
✓ PrivateRegistry - Environment Specific > should have different defaults in browser vs server [0.13ms]
✓ PrivateRegistry - Environment Specific > should detect Bun.js correctly [0.11ms]
✓ PrivateRegistry - Environment Specific > should have environment info available [0.34ms]
✓ PrivateRegistry - Environment Specific > should have memory stats in server mode [1.30ms]
✓ PrivateRegistry - Helper Functions > createPrivateSymbols should create namespaced symbols [0.59ms]
✓ PrivateRegistry - Helper Functions > createPrivateSymbols should use default namespace [0.25ms]
✓ PrivateRegistry - Helper Functions > createPrivateInstance should initialize instance with private data [1.08ms]
✓ PrivateRegistry - Helper Functions > createPrivateInstance should return the instance [0.40ms]
✓ PrivateRegistry - Edge Cases > should handle same instance as both target and caller [0.36ms]
✓ PrivateRegistry - Edge Cases > should safely break circular references (security feature) [0.35ms]
✓ PrivateRegistry - Edge Cases > should handle special values (null, undefined, NaN, Infinity) [0.26ms]
✓ PrivateRegistry - Edge Cases > should handle Date objects [0.22ms]
✓ PrivateRegistry - Edge Cases > should handle RegExp objects [0.26ms]
✓ PrivateRegistry - Edge Cases > should handle Array objects [0.26ms]
✓ PrivateRegistry - Edge Cases > should handle Function objects (but not execute them) [0.22ms]
Skipping DOM test - browser only
✓ PrivateRegistry - Edge Cases > should handle DOM elements (browser only) [0.25ms]
✓ PrivateRegistry - Edge Cases > should handle Error objects [0.24ms]
✓ PrivateRegistry - Edge Cases > should handle Map and Set objects [0.24ms]
✓ PrivateRegistry - Edge Cases > should handle Promise objects [0.37ms]
✓ PrivateRegistry - Edge Cases > should throw meaningful error messages [0.67ms]
✓ PrivateRegistry - Edge Cases > should handle concurrent access from multiple callers [0.78ms]
✓ PrivateRegistry - Edge Cases > should handle rapid create/delete cycles [1.61ms]
setPrivate 1000x: 2.47ms
✓ PrivateRegistry - Performance > should have acceptable setPrivate performance [3.11ms]
getPrivate 1000x: 0.42ms
✓ PrivateRegistry - Performance > should have acceptable getPrivate performance [4.26ms]
allowCaller 100x: 14.50ms
✓ PrivateRegistry - Performance > should have acceptable allowCaller performance [15.46ms]
Before increment: 0
After increment: 1
Stats after failed attempt: {
  createdAt: 2026-12-09T11:30:49.993Z,
  lastLogin: 2026-12-09T11:30:49.993Z,
  failedAttempts: 1,
}
✓ PrivateRegistry - Integration Tests > should work with real-world use case: User Authentication [1.43ms]
✓ PrivateRegistry - Integration Tests > should work with real-world use case: Database Connection Pool [1.13ms]

 74 pass
 0 fail
 393 expect() calls
Ran 74 tests across 1 file. [2.86s]
