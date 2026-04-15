# MEMORY_ANALYSIS

## Hash (session) vs Sorted Set (leaderboard) Memory Usage
- **Hash (`session:abc-123`)**: Small Hashes are typically encoded as a `listpack` (or `ziplist` in older versions). This provides enormous memory efficiency because keys and values are stored close together in continuous memory. For a session containing typical fields (userId, createdAt, lastActive, ipAddress, deviceType), `MEMORY USAGE session:xyz` is roughly ~150-200 bytes.
- **Sorted Set (`leaderboard:global`)**: A large Sorted Set (100k+ players) cannot use the small-collection encoding and requires a `skiplist` along with a hash table mapping members to scores. This allows O(log N) updates and ranges, but at a memory cost: typically >100 bytes per element. For 100k players, it takes around 10-15 MB.

## Skiplist vs Ziplist (Listpack)
Redis configuration `zset-max-ziplist-entries` (now `zset-max-listpack-entries` in Redis 7) controls when to convert from efficient listpack to skiplist.

**Before (Listpack/Ziplist):**
- Configured: `zset-max-ziplist-entries 128`
- Size: Small (< 128 members)
- Output of `OBJECT ENCODING leaderboard:global`: `listpack` (or `ziplist`)
- Memory efficiency is high, but update/search performance is O(N).

**After (Skiplist):**
- Size: Large (e.g., 100k members) or by setting `zset-max-ziplist-entries 0` to force.
- Output of `OBJECT ENCODING leaderboard:global`: `skiplist`
- Memory usage is higher (due to pointer structures and hash tables) but operations are O(log N).
