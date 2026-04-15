local round_key = KEYS[1]
local submissions_key = KEYS[2]
local leaderboard_key = KEYS[3]

local current_time = tonumber(ARGV[1])
local player_id = ARGV[2]
local answer = ARGV[3]

local end_time = redis.call('HGET', round_key, 'endTime')
if not end_time or current_time > tonumber(end_time) then
  return 'ROUND_EXPIRED'
end

if redis.call('SISMEMBER', submissions_key, player_id) == 1 then
  return 'DUPLICATE_SUBMISSION'
end

redis.call('SADD', submissions_key, player_id)
local new_score = redis.call('ZINCRBY', leaderboard_key, 10, player_id)
redis.call('ZINCRBY', 'leaderboard:global', 10, player_id)

return tostring(new_score)
