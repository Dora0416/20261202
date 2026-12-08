const express = require("express"); // 載入 Express 網頁伺服器
const http = require("http"); // 載入 Node.js 內建 HTTP 伺服器
const path = require("path"); // 載入 Node.js 內建路徑處理工具
const fs = require("fs"); // 載入 Node.js 內建檔案系統工具
const { timingSafeEqual } = require("crypto"); // 載入固定時間密碼比較工具
const { Server } = require("socket.io"); // 載入 Socket.IO 即時通訊伺服器
const app = express(); // 建立 Express 應用程式
const server = http.createServer(app); // 建立供 Express 與 Socket.IO 共用的 HTTP 伺服器
const publicDirectory = path.join(__dirname, "public"); // 設定 public 靜態網頁資料夾
const teacherKey = process.env.TEACHER_KEY || ""; // 讀取老師重設密碼環境變數
const port = Number(process.env.PORT || "3000"); // 讀取伺服器埠號並預設為 3000
const maxPlayers = 500; // 限制同時在線玩家數量
const totalQuestions = 5; // 設定目前五個集章點的總題數
const mapBounds = { minX: -11.5, maxX: 11.5, minZ: -3.5, maxZ: 3.5 }; // 設定場景座標範圍
const players = new Map(); // 在記憶體保存目前在線玩家
const leaderboard = []; // 在記憶體保存本局完成排行榜
let nextFinishOrder = 1; // 保存下一個完成順序編號
let roundStartedAt = Date.now(); // 以伺服器時間記錄本局開始時間
const allowedOrigins = (process.env.ALLOW_ORIGIN || "https://dora0416.github.io").split(",").map((origin) => origin.trim()).filter(Boolean).map((origin) => new URL(origin).origin); // 預設允許專案 GitHub Pages，並正規化環境變數中的來源網址
const allowedOriginSet = new Set(allowedOrigins); // 建立允許跨網域來源的快速查找集合
const io = new Server(server, { maxHttpBufferSize: 16 * 1024, cors: { origin: allowedOrigins }, allowRequest: (request, callback) => { // 建立限制來源與封包大小的 Socket.IO 伺服器
  const requestOrigin = request.headers.origin; // 讀取瀏覽器傳來的來源網址
  if (!requestOrigin) return callback(null, true); // 允許沒有瀏覽器來源標頭的原生客戶端
  let normalizedOrigin; // 保存正規化後的連線來源
  let normalizedRequestOrigin; // 保存伺服器自身的來源網址
  try { normalizedOrigin = new URL(requestOrigin).origin; } catch (error) { return callback(null, false); } // 拒絕格式錯誤的來源網址
  try { const forwardedProtocol = request.headers["x-forwarded-proto"]; const protocol = String(forwardedProtocol || (request.socket.encrypted ? "https" : "http")).split(",")[0].trim(); normalizedRequestOrigin = new URL(protocol + "://" + request.headers.host).origin; } catch (error) { return callback(null, false); } // 依連線標頭推算伺服器自身來源
  callback(null, normalizedOrigin === normalizedRequestOrigin || allowedOriginSet.has(normalizedOrigin)); // 僅允許同源或設定中的跨網域來源
} }); // 結束 Socket.IO 伺服器設定
app.use(express.static(publicDirectory)); // 優先提供 public 資料夾中的網頁與靜態檔案
app.get("/", (request, response) => { // 提供網站首頁
  const publicIndex = path.join(publicDirectory, "index.html"); // 組合 public 首頁完整路徑
  response.sendFile(fs.existsSync(publicIndex) ? publicIndex : path.join(__dirname, "index.html")); // 缺少 public 首頁時沿用專案既有首頁
}); // 結束首頁路由
app.get(["/scene.js", "/sketch.js", "/style.css"], (request, response, next) => { // 在 public 尚未放入前端檔案時相容專案根目錄資源
  response.sendFile(path.join(__dirname, path.basename(request.path)), (error) => { if (error) next(error); }); // 僅提供目前網站使用的白名單檔案
}); // 結束既有前端檔案相容路由
app.use("/libraries", express.static(path.join(__dirname, "libraries"))); // 提供專案原有的本機前端函式庫
function isRecord(value) { // 確認收到的是一般 JSON 物件
  return value !== null && typeof value === "object" && !Array.isArray(value); // 排除空值與陣列
} // 結束物件格式檢查
function getSafeAppearance(value) { // 驗證並整理玩家角色外觀
  const appearance = value === undefined ? { shirtColor: "#5579c4", hairColor: "#59423a", hat: false, backpack: false, pet: false } : value; // 提供未指定外觀時的預設值
  if (!isRecord(appearance) || !/^#[0-9a-f]{6}$/i.test(appearance.shirtColor) || !/^#[0-9a-f]{6}$/i.test(appearance.hairColor)) return null; // 驗證外觀物件與色碼格式
  if (typeof appearance.hat !== "boolean" || typeof appearance.backpack !== "boolean" || typeof appearance.pet !== "boolean") return null; // 驗證帽子、背包與寵物設定
  return { shirtColor: appearance.shirtColor, hairColor: appearance.hairColor, hat: appearance.hat, backpack: appearance.backpack, pet: appearance.pet }; // 僅回傳伺服器允許的外觀欄位
} // 結束玩家外觀驗證
function isWalkablePosition(x, z) { // 確認玩家座標在平台或橋面範圍內
  const platformCenters = [-8, 0, 8]; // 定義三座平台的水平中心
  const onPlatform = platformCenters.some((center) => Math.abs(x - center) <= 3.27 && Math.abs(z) <= 3.27); // 檢查玩家是否在平台內
  const onBridge = (Math.abs(x + 4) <= 0.82 || Math.abs(x - 4) <= 0.82) && Math.abs(z) <= 0.82; // 檢查玩家是否在連接橋面內
  return onPlatform || onBridge; // 只接受平台或橋上的位置
} // 結束可行走範圍檢查
function getPlayerSnapshot(player) { // 建立可傳給其他玩家的公開資料
  return { id: player.id, nickname: player.nickname, characterId: player.characterId, appearance: player.appearance, x: player.x, z: player.z, facing: player.facing, correct: player.correct, firstTryCorrect: player.firstTryCorrect, finished: player.finished }; // 回傳不包含伺服器內部計時的玩家狀態
} // 結束玩家公開資料整理
function sendPlayerError(socket, message) { // 回報玩家事件資料驗證失敗
  socket.emit("server:error", { message: message }); // 傳送可理解的輸入錯誤訊息
} // 結束輸入錯誤回報
function matchesTeacherKey(candidate) { // 使用固定時間比較老師密碼
  if (!teacherKey || typeof candidate !== "string") return false; // 未設定密碼或格式錯誤時拒絕重設
  const supplied = Buffer.from(candidate); // 將收到的密碼轉成位元組
  const expected = Buffer.from(teacherKey); // 將環境變數密碼轉成位元組
  return supplied.length === expected.length && timingSafeEqual(supplied, expected); // 長度相同時以固定時間比較密碼
} // 結束老師密碼比對
io.on("connection", (socket) => { // 接受新的 Socket.IO 玩家連線
  socket.emit("rank", leaderboard.slice()); // 讓新連線立即取得目前排行榜
  socket.on("join", (payload) => { // 處理加入遊戲事件
    if (!isRecord(payload)) return sendPlayerError(socket, "加入資料格式錯誤。"); // 檢查加入資料必須是物件
    if (players.size >= maxPlayers && !players.has(socket.id)) return sendPlayerError(socket, "目前遊戲人數已滿。"); // 限制同時在線玩家數量
    if (typeof payload.nickname !== "string") return sendPlayerError(socket, "暱稱必須是文字。"); // 檢查暱稱資料型態
    const nickname = payload.nickname.normalize("NFC").trim(); // 正規化並移除暱稱前後空白
    if (!nickname || Array.from(nickname).length > 12) return sendPlayerError(socket, "暱稱不可空白且最多 12 個字。"); // 驗證暱稱長度
    if (!Number.isInteger(payload.characterId) || payload.characterId < 0 || payload.characterId > 99) return sendPlayerError(socket, "角色編號必須是 0 到 99 的整數。"); // 驗證角色編號範圍
    const appearance = getSafeAppearance(payload.appearance); // 驗證選擇的角色外觀
    if (!appearance) return sendPlayerError(socket, "角色外觀資料格式錯誤。"); // 拒絕不完整或非法的外觀資料
    let player = players.get(socket.id); // 查找同一連線是否已加入
    if (player) { // 重複加入時更新名稱與角色
      player.nickname = nickname; // 更新玩家暱稱
      player.characterId = payload.characterId; // 更新玩家角色編號
      player.appearance = appearance; // 更新玩家外觀設定
    } else { // 首次加入時建立玩家狀態
      const now = Date.now(); // 以伺服器時間建立玩家計時起點
      player = { id: socket.id, nickname: nickname, characterId: payload.characterId, appearance: appearance, x: 0, z: 0, facing: 0, correct: 0, firstTryCorrect: 0, finished: false, startedAt: now }; // 建立玩家在記憶體中的狀態
      players.set(socket.id, player); // 將玩家加入在線清單
    } // 結束新增或更新玩家
    socket.emit("joined", { id: player.id, nickname: player.nickname, characterId: player.characterId, roundStartedAt: roundStartedAt }); // 回覆加入成功與本局開始時間
  }); // 結束加入事件
  socket.on("move", (payload) => { // 處理玩家位置更新事件
    const player = players.get(socket.id); // 取得目前連線對應的玩家
    if (!player) return sendPlayerError(socket, "請先加入遊戲再移動。"); // 拒絕尚未加入的移動事件
    if (!isRecord(payload) || !Number.isFinite(payload.x) || !Number.isFinite(payload.z) || !Number.isFinite(payload.facing)) return sendPlayerError(socket, "位置資料必須是有效數字。"); // 驗證座標與面向格式
    if (payload.x < mapBounds.minX || payload.x > mapBounds.maxX || payload.z < mapBounds.minZ || payload.z > mapBounds.maxZ || !isWalkablePosition(payload.x, payload.z)) return sendPlayerError(socket, "位置必須在平台或橋面的範圍內。"); // 驗證座標範圍與可行走區域
    if (payload.facing < -Math.PI || payload.facing > Math.PI) return sendPlayerError(socket, "面向角度必須介於 -π 到 π 弧度。"); // 驗證面向角度範圍
    player.x = payload.x; // 更新玩家水平位置
    player.z = payload.z; // 更新玩家深度位置
    player.facing = payload.facing; // 更新玩家面向角度
  }); // 結束位置更新事件
  socket.on("progress", (payload) => { // 處理玩家答題進度更新事件
    const player = players.get(socket.id); // 取得目前連線對應的玩家
    if (!player) return sendPlayerError(socket, "請先加入遊戲再更新進度。"); // 拒絕尚未加入的進度事件
    if (!isRecord(payload) || !Number.isInteger(payload.correct) || !Number.isInteger(payload.firstTryCorrect)) return sendPlayerError(socket, "進度必須是整數。"); // 驗證進度欄位型態
    if (payload.correct < 0 || payload.correct > totalQuestions || payload.firstTryCorrect < 0 || payload.firstTryCorrect > payload.correct) return sendPlayerError(socket, "答對題數需為 0 到 " + totalQuestions + "，首次答對數不可超過答對題數。"); // 驗證答題進度數值範圍
    if (payload.correct < player.correct || payload.firstTryCorrect < player.firstTryCorrect) return sendPlayerError(socket, "答題進度不可倒退。"); // 防止客戶端回報較低進度
    if (player.finished && (payload.correct !== player.correct || payload.firstTryCorrect !== player.firstTryCorrect)) return sendPlayerError(socket, "本局已完成，進度不可再修改。"); // 完成後鎖定玩家進度
    player.correct = payload.correct; // 更新已答對題數
    player.firstTryCorrect = payload.firstTryCorrect; // 更新第一次就答對題數
    if (player.correct === totalQuestions && !player.finished) { // 全部題目答對時登記本局完成結果
      const completedAt = Date.now(); // 以伺服器時間記錄完成時間
      player.finished = true; // 標記玩家已完成本局
      const result = { id: player.id, nickname: player.nickname, characterId: player.characterId, order: nextFinishOrder, correct: player.correct, firstTryCorrect: player.firstTryCorrect, elapsedMs: Math.max(0, completedAt - player.startedAt), completedAt: completedAt }; // 建立伺服器計算的完成順序與用時
      nextFinishOrder += 1; // 保留下一個完成順序編號
      leaderboard.push(result); // 將完成結果加入記憶體排行榜
      io.emit("rank", leaderboard.slice()); // 排行榜變動時廣播最新排名
    } // 結束完成結果登記
  }); // 結束進度事件
  socket.on("reset", (payload) => { // 處理老師開新一局的重設事件
    if (!isRecord(payload) || !matchesTeacherKey(payload.password)) return sendPlayerError(socket, "重設密碼錯誤或伺服器尚未設定老師密碼。"); // 驗證老師重設密碼
    const now = Date.now(); // 以伺服器時間建立新一局起點
    const hadRanks = leaderboard.length > 0; // 記錄排行榜是否需要更新廣播
    leaderboard.length = 0; // 清空本局排行榜
    nextFinishOrder = 1; // 重設完成順序
    roundStartedAt = now; // 更新本局開始時間
    players.forEach((player) => { player.correct = 0; player.firstTryCorrect = 0; player.finished = false; player.startedAt = now; }); // 清除在線玩家進度並重新計時
    if (hadRanks) io.emit("rank", []); // 排行榜原有資料時廣播清空結果
    io.emit("round:reset", { roundStartedAt: roundStartedAt }); // 通知所有玩家新的一局已開始
  }); // 結束老師重設事件
  socket.on("disconnect", () => { // 處理玩家離線事件
    players.delete(socket.id); // 移除離線玩家的即時狀態
  }); // 結束離線事件
}); // 結束 Socket.IO 連線事件
setInterval(() => { // 每 0.1 秒廣播所有在線玩家狀態
  const snapshot = Array.from(players.values(), getPlayerSnapshot); // 整理所有玩家的公開位置與進度
  io.emit("players", snapshot); // 將玩家狀態送給所有連線
}, 100); // 設定每 100 毫秒更新一次
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT 必須是 1 到 65535 的整數。"); // 拒絕無效的伺服器埠號
server.listen(port, () => { console.log("多人遊戲伺服器已啟動：http://localhost:" + port); }); // 啟動伺服器並輸出本機網址
