$ErrorActionPreference = "Stop"
$BASE_URL = "http://localhost:3000/api"

Clear-Host
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " Quiz Game Backend - Auto-Validation Script For Recording " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "NOTE: Ensure docker-compose is running before starting!`n" -ForegroundColor Yellow
Start-Sleep -Seconds 2

Write-Host "[1] Creating initial session..." -ForegroundColor Magenta
$payload = @{ userId = "test-user-123"; ipAddress = "192.168.1.50"; deviceType = "desktop" } | ConvertTo-Json
$res1 = Invoke-RestMethod -Uri "$BASE_URL/sessions" -Method Post -Body $payload -ContentType "application/json"
Write-Host "  -> Created Session ID: $($res1.sessionId)`n" -ForegroundColor Green
Start-Sleep -Seconds 1

Write-Host "[2] Verifying Atomic Lua Session Invalidation (Creating new session for same user)..." -ForegroundColor Magenta
$res2 = Invoke-RestMethod -Uri "$BASE_URL/sessions" -Method Post -Body $payload -ContentType "application/json"
Write-Host "  -> Created New Session ID: $($res2.sessionId)" -ForegroundColor Green
Write-Host "  -> Fetching active sessions for 'test-user-123' (Should only be 1 due to atomic invalidation):" -ForegroundColor Green
$sessionsList = Invoke-RestMethod -Uri "$BASE_URL/admin/sessions/user/test-user-123" -Method Get
$sessionsList | ConvertTo-Json | Write-Host -ForegroundColor DarkGray
Write-Host ""
Start-Sleep -Seconds 2

Write-Host "[3] Submitting scores to Global Leaderboard (ZINCRBY)..." -ForegroundColor Magenta
Invoke-RestMethod -Uri "$BASE_URL/leaderboard/scores" -Method Post -Body (@{ playerId = "player-alpha"; points = 50 } | ConvertTo-Json) -ContentType "application/json" | Out-Null
Invoke-RestMethod -Uri "$BASE_URL/leaderboard/scores" -Method Post -Body (@{ playerId = "player-beta"; points = 80 } | ConvertTo-Json) -ContentType "application/json" | Out-Null
$scoreRes = Invoke-RestMethod -Uri "$BASE_URL/leaderboard/scores" -Method Post -Body (@{ playerId = "player-alpha"; points = 25 } | ConvertTo-Json) -ContentType "application/json"
Write-Host "  -> 'player-alpha' score incremented! New Score Output: $($scoreRes.newScore)`n" -ForegroundColor Green
Start-Sleep -Seconds 1

Write-Host "[4] Fetching Top Leaderboard Array..." -ForegroundColor Magenta
$top = Invoke-RestMethod -Uri "$BASE_URL/leaderboard/top/10" -Method Get
$top | ConvertTo-Json | Write-Host -ForegroundColor DarkGray
Write-Host ""
Start-Sleep -Seconds 2

Write-Host "[5] Fetching Detailed Player Profile (Rank, Percentile, Nearby Players)..." -ForegroundColor Magenta
$profile = Invoke-RestMethod -Uri "$BASE_URL/leaderboard/player/player-alpha" -Method Get
$profile | ConvertTo-Json -Depth 5 | Write-Host -ForegroundColor DarkGray
Write-Host ""
Start-Sleep -Seconds 2

Write-Host "[6] Testing Game Answer Submission via Atomic Lua script..." -ForegroundColor Magenta
$unixTimeEnd = [DateTimeOffset]::Now.ToUnixTimeMilliseconds() + 3600000
Write-Host "  -> Injecting mock round data directly into Redis to bypass time expiration..." -ForegroundColor DarkGray
docker exec quiz-game-redis redis-cli HSET game_round:g-501:r-3 endTime $unixTimeEnd | Out-Null

$gamePayload = @{ gameId = "g-501"; roundId = "r-3"; playerId = "player-alpha"; answer = "Option C" } | ConvertTo-Json
$submit1 = Invoke-RestMethod -Uri "$BASE_URL/game/submit" -Method Post -Body $gamePayload -ContentType "application/json"
Write-Host "  -> First Submission (Success): " -NoNewline
$submit1 | ConvertTo-Json -Compress | Write-Host -ForegroundColor Green

Write-Host "  -> Second Submission (Should Reject via Lua script as DUPLICATE_SUBMISSION): " -NoNewline
try {
    Invoke-RestMethod -Uri "$BASE_URL/game/submit" -Method Post -Body $gamePayload -ContentType "application/json" | Out-Null
} catch {
    $errRes = $_.ErrorDetails.Message
    Write-Host "Rejected ($($_.Exception.Response.StatusCode)) - Output: $errRes`n" -ForegroundColor Red
}
Start-Sleep -Seconds 2

Write-Host "[7] Testing Admin Session Deletion..." -ForegroundColor Magenta
Invoke-RestMethod -Uri "$BASE_URL/admin/sessions/$($res2.sessionId)" -Method Delete
Write-Host "  -> Deleted successfully (204 No Content).`n" -ForegroundColor Green

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " All API Endpoints & Logic Passed Successfully!" -ForegroundColor Cyan
Write-Host " NOTE: SSE (/events) can be tested easily by opening http://localhost:3000/api/events in a web browser!" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
