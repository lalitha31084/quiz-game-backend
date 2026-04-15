local user_sessions_key = KEYS[1]
local new_session_key = KEYS[2]

local userId = ARGV[1]
local sessionId = ARGV[2]
local createdAt = ARGV[3]
local ipAddress = ARGV[4]
local deviceType = ARGV[5]

local old_sessions = redis.call('SMEMBERS', user_sessions_key)
for i, old_id in ipairs(old_sessions) do
  redis.call('DEL', 'session:' .. old_id)
end

redis.call('DEL', user_sessions_key)
redis.call('SADD', user_sessions_key, sessionId)

redis.call('HSET', new_session_key, 'userId', userId, 'createdAt', createdAt, 'lastActive', createdAt, 'ipAddress', ipAddress, 'deviceType', deviceType)
redis.call('EXPIRE', new_session_key, 1800)

return sessionId
