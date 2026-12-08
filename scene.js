let scene; // 保存 Three.js 場景
let camera; // 保存透視攝影機
let renderer; // 保存 Three.js 畫面繪製器
let p5Instance; // 保存 p5.js 實例主迴圈
let cameraFocus; // 保存平滑跟隨玩家的攝影機焦點
let viewSize = 33; // 保存滾輪控制的攝影機距離
let cameraYaw = 0.58; // 保存攝影機水平環繞角度
let cameraElevation = 42; // 保存攝影機俯視仰角
let pointerStartX = 0; // 保存左鍵拖曳的前一個水平座標
let pointerStartY = 0; // 保存左鍵拖曳的前一個垂直座標
let pointerIsDown = false; // 記錄左鍵是否正按住
let pointerDragged = false; // 記錄左鍵操作是否已成為攝影機拖曳
let movers = []; // 保存沿路線移動的行人與騎士
let player; // 保存可自訂與操作的玩家角色
let playerSettings = {}; // 保存玩家外觀設定
let playerPath = []; // 保存玩家前往目標的行走路徑
let playerDestination = null; // 保存玩家目前的目的地
let selectedStamp = -1; // 保存目前選取的集章點索引
let activeQuizStamp = -1; // 保存目前顯示考題的集章點索引
let stampMarkers = []; // 保存五個集章點的圓圈模型
let quizAnswerHitBoxes = []; // 保存本影格四個考題選項的點擊範圍
let collisionObstacles = []; // 保存樹木、長椅與路燈碰撞區
let keyboardMovement = { up: false, down: false, left: false, right: false }; // 保存方向鍵持續移動狀態
let clickRaycaster; // 保存用於點擊地面的射線
let groundPlane; // 保存用於滑鼠地點選取的水平平面
let clockSeconds = 0; // 累計場景動畫時間
const SERVER_URL = 'https://cfchen58.synology.me:3443'; // 設定老師提供的全班共用多人伺服器
const PLAYER_CHARACTER_ID = 0; // 設定目前玩家角色編號
let remotePlayers = new Map(); // 保存其他玩家的 3D 角色模型
let remotePlayerProfiles = new Map(); // 保存其他玩家透過自訂訊息分享的外觀
let latestPlayerSnapshot = []; // 保存最新收到的多人玩家清單
let multiplayerRank = []; // 保存伺服器傳來的完成人數排行榜
let lastMPName = ""; // 保存上次加入老師伺服器的玩家暱稱
const platformCenters = [-8, 0, 8]; // 定義三座平台的水平中心位置
const platformSize = 7; // 定義每座正方平台的邊長
const deckHeight = 0.52; // 定義平台路面高度
const playerRadius = 0.23; // 定義玩家在平台上的碰撞半徑
const stampData = [ // 定義五個景點集章內容
  { number: 1, name: "風鈴入口", description: "從風鈴入口出發，聽水面與微風一起迎接旅程。", question: "8 + 7 等於多少？", options: ["13", "14", "15", "16"], answer: 2, position: [-9.7, 0.45], collected: false, answerState: "pending", attempts: 0, firstTryCorrect: false }, // 設定入口數學題與首次作答狀態
  { number: 2, name: "樹影步道", description: "在樹影步道稍作停留，感受枝葉交錯的涼爽。", question: "18 - 9 等於多少？", options: ["7", "8", "9", "10"], answer: 2, position: [-6.0, -0.75], collected: false, answerState: "pending", attempts: 0, firstTryCorrect: false }, // 設定樹蔭數學題與首次作答狀態
  { number: 3, name: "紫藤花圃", description: "紫色花圃為漂浮花園添上一抹安靜的色彩。", question: "6 × 4 等於多少？", options: ["20", "22", "24", "26"], answer: 2, position: [-2.2, 0.85], collected: false, answerState: "pending", attempts: 0, firstTryCorrect: false }, // 設定花圃數學題與首次作答狀態
  { number: 4, name: "粉花平台", description: "粉色花朵旁是散步歇腳、欣賞水光的好地方。", question: "32 ÷ 4 等於多少？", options: ["6", "7", "8", "9"], answer: 2, position: [1.35, 1.35], collected: false, answerState: "pending", attempts: 0, firstTryCorrect: false }, // 設定粉花數學題與首次作答狀態
  { number: 5, name: "夕陽觀景台", description: "來到觀景台，為這趟水上散步留下美好回憶。", question: "(5 + 3) × 2 等於多少？", options: ["14", "16", "18", "20"], answer: 1, position: [9.35, -0.65], collected: false, answerState: "pending", attempts: 0, firstTryCorrect: false } // 設定觀景台數學題與首次作答狀態
]; // 結束集章內容定義
function initializeScene(p) { // 建立 Three.js 場景並連結 p5.js 實例
  p5Instance = p; // 保存 p5.js 實例供畫布與 HUD 使用
  cameraFocus = new THREE.Vector3(0, 0.55, 0); // 將攝影機初始焦點放在中央平台
  collisionObstacles = []; // 重設場景碰撞障礙清單
  scene = new THREE.Scene(); // 建立 3D 場景容器
  scene.background = new THREE.Color("#d9f3fb"); // 設定淡藍色天空背景
  camera = new THREE.PerspectiveCamera(42, p.width / p.height, 0.1, 180); // 建立透視攝影機
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); // 建立抗鋸齒 WebGL 繪製器
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // 限制像素比例以平衡畫質與效能
  renderer.setSize(p.width, p.height); // 讓 3D 畫布符合 p5 畫布尺寸
  renderer.shadowMap.enabled = true; // 開啟柔和陰影
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 使用柔化的陰影取樣方式
  renderer.outputColorSpace = THREE.SRGBColorSpace; // 使用正確的螢幕色彩空間
  renderer.domElement.style.position = "fixed"; // 固定 3D 畫布的位置
  renderer.domElement.style.inset = "0"; // 讓 3D 畫布延伸至視窗四邊
  renderer.domElement.style.zIndex = "0"; // 將 3D 畫布置於介面圖層下方
  renderer.domElement.style.touchAction = "none"; // 防止觸控拖曳觸發瀏覽器頁面移動
  document.body.appendChild(renderer.domElement); // 將 3D 畫布加入網頁
  clickRaycaster = new THREE.Raycaster(); // 建立地面點擊偵測射線
  groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.69); // 建立對準平台表面的點擊平面
  addLighting(); // 加入環境光與投射陰影的主光源
  createWater(); // 建立環繞平台的淡藍色水面
  platformCenters.forEach((centerX, index) => createPlatform(centerX, index)); // 建立三座方形浮台
  createBridge(-4, 0); // 建立左側平台與中央平台之間的橋
  createBridge(4, 1); // 建立中央平台與右側平台之間的橋
  createDecorations(); // 在平台上建立樹木、長椅與路燈
  createStampSpots(); // 建立五個橘色集章圓圈
  createTravelers(); // 建立沿指定點移動的行人與騎士
  createPlayer(); // 建立可自訂並操作的玩家角色
  attachPlayerControls(); // 連結角色設定面板的輸入控制
  attachCameraControls(); // 啟用滾輪縮放、滑鼠俯仰與左鍵旋轉
  connectMultiplayer(); // 連線至 Synology 多人遊戲伺服器
  updateCamera(); // 設定攝影機的初始位置
} // 結束場景初始化
function createStampSpots() { // 在三座平台上建立五個集章地標
  stampData.forEach((stamp, index) => { // 逐一建立集章圓圈
    const circle = new THREE.Mesh(new THREE.CircleGeometry(0.68, 36), new THREE.MeshBasicMaterial({ color: "#f29b38", depthWrite: false })); // 建立答對後顯示的實心橘色集章圓面
    circle.visible = false; // 答對前只顯示橘色外圈
    circle.rotation.x = -Math.PI / 2; // 將圓面轉為水平朝上
    circle.position.set(stamp.position[0], 0.735, stamp.position[1]); // 將圓圈放在平台表面
    circle.userData.stampIndex = index; // 保存圓圈對應的集章索引
    scene.add(circle); // 將集章圓面加入場景
    const outline = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.72, 36), new THREE.MeshBasicMaterial({ color: "#ffad46", transparent: true, opacity: 0.94, side: THREE.DoubleSide, depthWrite: false })); // 建立亮橘色集章外框
    outline.rotation.x = -Math.PI / 2; // 將外框轉為水平朝上
    outline.position.set(stamp.position[0], 0.739, stamp.position[1]); // 將外框放在橘色圓面上方
    scene.add(outline); // 將集章外框加入場景
    stampMarkers.push({ circle: circle, outline: outline }); // 保存圓圈以便蓋章後變色
  }); // 結束五個集章圓圈建立
} // 結束集章圓圈建立
function readPlayerSettings() { // 從設定面板讀取玩家角色外觀
  return { nickname: document.getElementById("player-nickname").value.trim() || "小旅人", shirtColor: document.getElementById("shirt-color").value, hairColor: document.getElementById("hair-color").value, hat: document.getElementById("wear-hat").checked, backpack: document.getElementById("carry-backpack").checked, pet: document.getElementById("bring-pet").checked }; // 回傳所有玩家設定值
} // 結束玩家設定讀取
function createPlayer() { // 建立玩家並放在中央平台
  playerSettings = readPlayerSettings(); // 讀取面板中的初始設定
  player = makeHumanoid(playerSettings); // 依照玩家外觀設定建立角色
  player.position.set(0, 0.68, 0); // 將玩家放在中央平台步道
  player.userData.isPlayer = true; // 標記模型為可操作玩家
  scene.add(player); // 將玩家加入場景
} // 結束玩家建立
function attachPlayerControls() { // 將角色設定面板連結至玩家模型
  const nicknameInput = document.getElementById("player-nickname"); // 取得玩家暱稱輸入框
  nicknameInput.addEventListener("input", () => { // 監聽玩家暱稱輸入
    playerSettings.nickname = nicknameInput.value.trim() || "小旅人"; // 即時更新玩家暱稱
  }); // 結束暱稱輸入監聽
  nicknameInput.addEventListener("change", syncPlayerJoin); // 暱稱編輯完成時同步到伺服器
  ["shirt-color", "hair-color", "wear-hat", "carry-backpack", "bring-pet"].forEach((inputId) => { // 逐一監聽外觀設定欄位
    const input = document.getElementById(inputId); // 取得目前的外觀設定欄位
    const eventName = input.type === "checkbox" ? "change" : "input"; // 依控制項類型選擇事件
    input.addEventListener(eventName, () => { // 監聽顏色或配件設定變更
      playerSettings = readPlayerSettings(); // 更新完整玩家設定值
      rebuildPlayer(); // 依新外觀重新建立玩家模型
      syncPlayerJoin(); // 將最新外觀同步給其他玩家
    }); // 結束外觀變更監聽
  }); // 結束外觀欄位監聽
} // 結束玩家設定連結
function rebuildPlayer() { // 更換外觀時保留玩家位置與移動狀態
  const previousPosition = player.position.clone(); // 保存玩家目前的位置
  player.traverse((part) => { // 逐一釋放舊角色的圖形資源
    if (!part.isMesh) return; // 略過非模型節點
    part.geometry.dispose(); // 釋放舊角色幾何資源
    if (Array.isArray(part.material)) part.material.forEach((material) => material.dispose()); // 釋放多材質模型資源
    else part.material.dispose(); // 釋放單一材質模型資源
  }); // 結束舊角色資源釋放
  scene.remove(player); // 從場景移除舊的玩家模型
  player = makeHumanoid(playerSettings); // 依目前設定建立新的玩家模型
  player.position.copy(previousPosition); // 將新玩家放回原位置
  player.userData.isPlayer = true; // 保留玩家模型標記
  scene.add(player); // 將新玩家模型加入場景
  syncPlayerJoin(); // 將新玩家外觀同步給多人伺服器
} // 結束玩家外觀更新
function getPlayerAppearance(settings) { // 擷取可安全傳送的玩家外觀欄位
  return { shirtColor: settings.shirtColor, hairColor: settings.hairColor, hat: settings.hat, backpack: settings.backpack, pet: settings.pet }; // 回傳顏色與配件設定
} // 結束玩家外觀資料整理
function setNetworkStatus(message, state) { // 更新角色面板中的多人連線狀態
  const status = document.getElementById("network-status"); // 取得多人連線狀態文字
  if (!status) return; // 頁面沒有狀態欄時略過更新
  status.textContent = message; // 以純文字顯示連線訊息
  status.classList.toggle("network-online", state === "online"); // 連線成功時套用綠色狀態樣式
  status.classList.toggle("network-error", state === "error"); // 連線失敗時套用紅色狀態樣式
} // 結束多人連線狀態更新
function connectMultiplayer() { // 使用老師提供的 MP 工具連線全班共用伺服器
  if (!window.MP) { // 確認老師提供的 MP 工具已載入
    setNetworkStatus("多人連線工具 mp.js 尚未載入", "error"); // 顯示 MP 工具載入問題
    return; // 工具未載入時停止多人連線初始化
  } // 結束 MP 工具檢查
  attachChatControls(); // 啟用多人聊天輸入介面
  window.MP.on("status", (state, message) => { // 接收 MP 工具提供的連線狀態
    setNetworkStatus(message || state, state === "online" ? "online" : state === "error" || state === "offline" ? "error" : "connecting"); // 依連線狀態更新畫面提示
    if (state === "offline") clearRemotePlayers(); // 斷線時移除其他玩家模型
  }); // 結束連線狀態事件
  window.MP.on("welcome", () => { // 收到伺服器加入確認時同步玩家資料
    syncPlayerJoin(); // 分享目前玩家外觀
    syncPlayerMove(); // 傳送玩家目前位置與面向
    syncPlayerProgress(); // 傳送目前答題進度
  }); // 結束加入確認事件
  window.MP.on("players", updateRemotePlayers); // 接收並更新同房間玩家清單
  window.MP.on("chat", appendChatMessage); // 接收伺服器聊天與系統訊息
  window.MP.on("rank", (rank) => { // 接收老師伺服器排行榜
    if (!Array.isArray(rank)) { // 檢查排行榜資料格式
      console.warn("多人伺服器傳回無效排行榜資料"); // 記錄格式錯誤以利除錯
      return; // 略過無效排行榜資料
    } // 結束排行榜格式檢查
    multiplayerRank = rank.map((entry) => ({ nickname: entry.name || entry.nickname || "玩家", elapsedMs: Number.isFinite(entry.elapsedMs) ? entry.elapsedMs : Number.isFinite(entry.timeMs) ? entry.timeMs : 0 })); // 整理排行榜顯示欄位
  }); // 結束排行榜事件
  window.MP.onMessage("profile", (appearance, senderId) => { // 接收其他玩家透過自訂訊息分享的外觀
    if (typeof senderId !== "string") return; // 忽略沒有玩家識別碼的外觀訊息
    remotePlayerProfiles.set(senderId, getRemoteAppearance(appearance)); // 保存遠端玩家外觀
    updateRemotePlayers(latestPlayerSnapshot); // 立即套用更新後的角色外觀
  }); // 結束自訂外觀訊息
  window.MP.onMessage("round-reset", resetLocalRound); // 接收老師伺服器的新局自訂通知
  lastMPName = playerSettings.nickname; // 記錄加入時的玩家暱稱
  window.MP.connect(SERVER_URL, { name: playerSettings.nickname, look: PLAYER_CHARACTER_ID, room: "" }); // 依老師 MP API 加入全班共用房間
} // 結束多人連線建立
function attachChatControls() { // 連結多人聊天輸入表單
  const form = document.getElementById("chat-form"); // 取得多人聊天表單
  const input = document.getElementById("chat-input"); // 取得多人聊天輸入欄
  if (!form || !input) return; // 頁面尚未加入聊天介面時略過
  form.addEventListener("submit", (event) => { // 監聽聊天表單送出事件
    event.preventDefault(); // 避免表單重新載入頁面
    const text = input.value.trim(); // 取得並清理聊天文字
    if (!text || !window.MP || !window.MP.joined) return; // 忽略空訊息或尚未連線的送出
    window.MP.chat(text); // 使用老師 MP API 傳送聊天訊息
    input.value = ""; // 清空已送出的聊天輸入框
  }); // 結束聊天表單事件
} // 結束聊天輸入連結
function appendChatMessage(message) { // 將伺服器聊天訊息安全加入聊天視窗
  const log = document.getElementById("chat-log"); // 取得多人聊天訊息區
  if (!log || !message || typeof message.text !== "string") return; // 略過無效聊天資料
  const line = document.createElement("div"); // 建立單行聊天訊息
  line.className = message.sys ? "chat-line chat-system" : "chat-line"; // 區分一般訊息與系統訊息
  const speaker = document.createElement("strong"); // 建立訊息發送者名稱
  speaker.textContent = message.sys ? "" : (message.name || "玩家") + "："; // 以純文字設定發送者避免 HTML 注入
  const content = document.createElement("span"); // 建立聊天文字內容
  content.textContent = message.text; // 以純文字呈現聊天內容
  line.append(speaker, content); // 將發送者與訊息加入聊天行
  log.appendChild(line); // 將聊天行加入訊息清單
  while (log.children.length > 40) log.firstElementChild.remove(); // 限制畫面只保留最新 40 則訊息
  log.scrollTop = log.scrollHeight; // 自動捲動至最新訊息
} // 結束聊天訊息顯示
function syncPlayerJoin() { // 將玩家暱稱與自訂外觀同步給同房間玩家
  if (!window.MP || !playerSettings.nickname) return; // MP 工具或暱稱尚未準備時略過同步
  if (window.MP.joined && playerSettings.nickname !== lastMPName) { // 暱稱變更時使用 MP 工具重新加入
    lastMPName = playerSettings.nickname; // 保存最新暱稱避免重複重新加入
    window.MP.rename(playerSettings.nickname); // 使用老師 MP API 更新玩家暱稱
    return; // 等待重新加入後再分享外觀
  } // 結束暱稱更新
  if (window.MP.joined) window.MP.send("profile", getPlayerAppearance(playerSettings)); // 使用 MP 自訂訊息分享角色外觀
} // 結束玩家外觀同步
function syncPlayerMove() { // 使用老師 MP API 同步玩家位置與面向
  if (!window.MP || !window.MP.joined || !player) return; // 尚未加入或玩家尚未建立時略過同步
  window.MP.move(player.position.x, player.position.z, player.rotation.y); // 依 MP API 傳送水平位置與面向
} // 結束玩家位置同步
function syncPlayerProgress() { // 使用老師 MP API 同步答對與首次答對題數
  if (!window.MP || !window.MP.joined) return; // 尚未加入多人房間時略過進度同步
  const correct = stampData.filter((stamp) => stamp.collected).length; // 計算目前答對題數
  const firstTryCorrect = stampData.filter((stamp) => stamp.collected && stamp.firstTryCorrect).length; // 計算第一次就答對題數
  window.MP.progress(correct, firstTryCorrect); // 依 MP API 傳送答題進度
} // 結束答題進度同步
function getRemoteAppearance(appearance) { // 驗證其他玩家公開的角色外觀
  const defaultAppearance = { shirtColor: "#5579c4", hairColor: "#59423a", hat: false, backpack: false, pet: false }; // 設定無效資料的安全預設外觀
  if (!appearance || typeof appearance !== "object" || !/^#[0-9a-f]{6}$/i.test(appearance.shirtColor) || !/^#[0-9a-f]{6}$/i.test(appearance.hairColor) || typeof appearance.hat !== "boolean" || typeof appearance.backpack !== "boolean" || typeof appearance.pet !== "boolean") return defaultAppearance; // 拒絕格式錯誤的角色外觀
  return { shirtColor: appearance.shirtColor, hairColor: appearance.hairColor, hat: appearance.hat, backpack: appearance.backpack, pet: appearance.pet }; // 僅保留允許的角色外觀欄位
} // 結束其他玩家外觀驗證
function removeRemotePlayer(id) { // 從場景移除離線玩家並釋放資源
  const remote = remotePlayers.get(id); // 取得要移除的遠端玩家
  if (!remote) return; // 玩家已不存在時略過
  scene.remove(remote.model); // 從 3D 場景移除玩家模型
  remote.model.traverse((part) => { // 逐一釋放遠端玩家圖形資源
    if (!part.isMesh) return; // 略過非模型節點
    part.geometry.dispose(); // 釋放玩家幾何資源
    if (Array.isArray(part.material)) part.material.forEach((material) => material.dispose()); // 釋放多材質模型資源
    else part.material.dispose(); // 釋放單一材質模型資源
  }); // 結束遠端玩家資源釋放
  remotePlayers.delete(id); // 從遠端玩家清單移除角色
} // 結束遠端玩家移除
function clearRemotePlayers() { // 清除所有遠端玩家模型
  Array.from(remotePlayers.keys()).forEach(removeRemotePlayer); // 逐一移除並釋放遠端角色資源
  remotePlayerProfiles.clear(); // 清除已離線玩家的外觀資料
} // 結束遠端玩家清除
function updateRemotePlayers(snapshot) { // 接收伺服器玩家快照並更新遠端角色目標
  if (!Array.isArray(snapshot)) { // 檢查伺服器玩家清單格式
    console.warn("多人伺服器傳回無效玩家資料"); // 記錄格式錯誤以利除錯
    return; // 略過無效玩家清單
  } // 結束玩家快照格式檢查
  latestPlayerSnapshot = snapshot; // 保存快照供外觀自訂訊息更新角色模型
  const onlineIds = new Set(); // 保存本次快照中仍在線的玩家編號
  snapshot.forEach((state) => { // 逐一更新每位在線玩家
    if (!state || typeof state.id !== "string" || state.me) return; // 略過無效資料與本機玩家
    if (typeof state.name !== "string" || !Number.isFinite(state.x) || !Number.isFinite(state.z) || !Number.isFinite(state.r) || !isWalkablePoint(state.x, state.z)) return; // 驗證 MP 玩家名稱、座標與面向
    onlineIds.add(state.id); // 標記遠端玩家仍在線
    const appearance = remotePlayerProfiles.get(state.id) || getRemoteAppearance(null); // 取得 MP 自訂訊息中的外觀或安全預設外觀
    let remote = remotePlayers.get(state.id); // 查找已建立的遠端角色
    if (remote && (remote.appearance.shirtColor !== appearance.shirtColor || remote.appearance.hairColor !== appearance.hairColor || remote.appearance.hat !== appearance.hat || remote.appearance.backpack !== appearance.backpack || remote.appearance.pet !== appearance.pet)) { // 外觀改變時重建遠端角色
      removeRemotePlayer(state.id); // 釋放舊外觀模型
      remote = null; // 重新建立角色模型
    } // 結束遠端角色外觀比對
    if (!remote) { // 尚未建立遠端角色時建立人物模型
      const model = makeHumanoid(appearance); // 依伺服器外觀建立遠端角色
      model.position.set(state.x, getWalkSurface(state.x, state.z) - 0.01, state.z); // 將角色放在伺服器位置
      model.rotation.y = state.r; // 設定角色初始面向
      scene.add(model); // 將遠端角色加入 3D 場景
      remote = { model: model, nickname: state.name, appearance: appearance, targetX: state.x, targetZ: state.z, targetFacing: state.r }; // 保存遠端角色同步狀態
      remotePlayers.set(state.id, remote); // 將遠端角色加入管理清單
    } // 結束遠端角色建立
    remote.nickname = state.name; // 同步遠端玩家暱稱
    remote.targetX = state.x; // 更新遠端角色水平位置目標
    remote.targetZ = state.z; // 更新遠端角色深度位置目標
    remote.targetFacing = state.r; // 更新遠端角色朝向目標
    remote.finished = state.done === true; // 記錄遠端玩家完成狀態
  }); // 結束遠端玩家快照更新
  Array.from(remotePlayers.keys()).forEach((id) => { if (!onlineIds.has(id)) { removeRemotePlayer(id); remotePlayerProfiles.delete(id); } }); // 移除本次快照中已離線的玩家
  setNetworkStatus("多人伺服器已連線｜" + snapshot.length + " 位玩家在線", "online"); // 顯示目前連線玩家數量
} // 結束遠端玩家快照處理
function updateRemoteActors(deltaSeconds) { // 平滑移動其他玩家並播放步行動畫
  const blend = 1 - Math.exp(-12 * deltaSeconds); // 計算遠端位置平滑插值比例
  remotePlayers.forEach((remote) => { // 逐一更新遠端角色模型
    const distance = Math.hypot(remote.targetX - remote.model.position.x, remote.targetZ - remote.model.position.z); // 計算角色到伺服器目標位置的距離
    remote.model.position.x = THREE.MathUtils.lerp(remote.model.position.x, remote.targetX, blend); // 平滑更新水平位置
    remote.model.position.z = THREE.MathUtils.lerp(remote.model.position.z, remote.targetZ, blend); // 平滑更新深度位置
    remote.model.position.y = getWalkSurface(remote.model.position.x, remote.model.position.z) - 0.01; // 讓角色貼合平台或橋面
    const facingDelta = Math.atan2(Math.sin(remote.targetFacing - remote.model.rotation.y), Math.cos(remote.targetFacing - remote.model.rotation.y)); // 計算跨越正負 π 的最短旋轉角
    remote.model.rotation.y += facingDelta * blend; // 平滑更新角色面向
    animateHumanoid(remote.model, clockSeconds * 8, distance > 0.025); // 依遠端位置變化播放步行動畫
  }); // 結束遠端角色動畫更新
} // 結束遠端角色平滑更新
function resetLocalRound() { // 收到伺服器重設時清空本機答題狀態
  stampData.forEach((stamp) => { stamp.collected = false; stamp.answerState = "pending"; stamp.attempts = 0; stamp.firstTryCorrect = false; }); // 重設五個集章點的答題狀態
  stampMarkers.forEach((marker) => { marker.circle.visible = false; }); // 隱藏已完成的實心橘色圓圈
  selectedStamp = -1; // 清除目前選取的景點
  activeQuizStamp = -1; // 收起目前考題
  playerPath = []; // 清除玩家自動行走路徑
  playerDestination = null; // 清除玩家目的地
  multiplayerRank = []; // 清除本機顯示的排行榜
  quizAnswerHitBoxes = []; // 清除舊一局答案按鈕範圍
  setNetworkStatus("新的一局已開始", "online"); // 顯示新一局提示
} // 結束本機新局重設
function addLighting() { // 設定明亮且柔和的場景光線
  const hemisphere = new THREE.HemisphereLight("#ffffff", "#7da6a0", 2.1); // 加入天空與地面反射光
  scene.add(hemisphere); // 將環境光加入場景
  const sunlight = new THREE.DirectionalLight("#fff5d8", 3.2); // 建立偏暖色的方向光
  sunlight.position.set(-11, 18, 12); // 設定主光源由左上前方照射
  sunlight.castShadow = true; // 讓主光源投射陰影
  sunlight.shadow.mapSize.set(2048, 2048); // 提高陰影貼圖解析度
  sunlight.shadow.camera.left = -24; // 設定陰影攝影機左界
  sunlight.shadow.camera.right = 24; // 設定陰影攝影機右界
  sunlight.shadow.camera.top = 24; // 設定陰影攝影機上界
  sunlight.shadow.camera.bottom = -24; // 設定陰影攝影機下界
  sunlight.shadow.bias = -0.00025; // 減少陰影表面的條紋瑕疵
  sunlight.shadow.radius = 5; // 柔化陰影邊緣
  scene.add(sunlight); // 將方向光加入場景
} // 結束光源設定
function createWater() { // 建立簡潔的淡藍色水面
  const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: "#8fd8e9", roughness: 0.34, metalness: 0.08 })); // 建立大型水面平面
  water.rotation.x = -Math.PI / 2; // 將平面轉為水平朝上
  water.position.y = -0.06; // 將水面放在平台下方
  water.receiveShadow = true; // 讓水面承接平台與景物陰影
  scene.add(water); // 將水面加入場景
  const shimmerMaterial = new THREE.MeshStandardMaterial({ color: "#c5f0f3", roughness: 0.45, transparent: true, opacity: 0.5 }); // 建立水面亮紋材質
  for (let i = 0; i < 16; i += 1) { // 以多條細長線裝飾水面
    const shimmer = new THREE.Mesh(new THREE.BoxGeometry(0.55 + (i % 3) * 0.2, 0.012, 0.035), shimmerMaterial); // 建立一段水面亮紋
    shimmer.position.set(-11 + (i * 1.47) % 22, -0.025, -5 + (i * 2.13) % 10); // 分散亮紋的位置
    scene.add(shimmer); // 將水面亮紋加入場景
  } // 結束水面亮紋建立
} // 結束水面建立
function makeMaterial(color, roughness) { // 建立一致風格的標準材質
  return new THREE.MeshStandardMaterial({ color: color, roughness: roughness === undefined ? 0.78 : roughness }); // 回傳指定顏色材質
} // 結束材質建立
function addBox(parent, width, height, depth, material, x, y, z) { // 建立並加入方塊模型
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material); // 建立指定尺寸的方塊
  mesh.position.set(x, y, z); // 設定方塊在父物件中的位置
  mesh.castShadow = true; // 讓方塊投射陰影
  mesh.receiveShadow = true; // 讓方塊表面承接陰影
  parent.add(mesh); // 將方塊加入父物件
  return mesh; // 回傳方塊以便調整
} // 結束方塊建立
function addCylinder(parent, radiusTop, radiusBottom, height, material, x, y, z, segments) { // 建立並加入圓柱模型
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments || 10), material); // 建立低多邊形圓柱
  mesh.position.set(x, y, z); // 設定圓柱在父物件中的位置
  mesh.castShadow = true; // 讓圓柱投射陰影
  mesh.receiveShadow = true; // 讓圓柱表面承接陰影
  parent.add(mesh); // 將圓柱加入父物件
  return mesh; // 回傳圓柱以便調整
} // 結束圓柱建立
function connectCylinder(parent, start, end, radius, material) { // 以圓柱連接兩個 3D 點
  const direction = new THREE.Vector3().subVectors(end, start); // 計算圓柱的方向向量
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 8), material); // 建立指定長度的連接圓柱
  mesh.position.copy(start).add(end).multiplyScalar(0.5); // 將圓柱放在兩點的中間
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()); // 將圓柱旋轉至兩點方向
  mesh.castShadow = true; // 讓連接圓柱投射陰影
  parent.add(mesh); // 將連接圓柱加入父物件
  return mesh; // 回傳連接圓柱
} // 結束圓柱連接
function createPlatform(centerX, index) { // 建立帶有警示斜紋的方形浮台
  const platform = new THREE.Group(); // 建立平台群組
  platform.position.x = centerX; // 設定平台的水平中心
  scene.add(platform); // 將平台群組加入場景
  addBox(platform, platformSize, 0.34, platformSize, makeMaterial("#ead6ad"), 0, 0.22, 0); // 建立平台厚實的側邊基座
  addBox(platform, platformSize - 0.12, 0.2, platformSize - 0.12, makeMaterial("#f0c66f"), 0, 0.48, 0); // 建立暖黃色平台邊框
  addBox(platform, platformSize - 0.34, 0.16, platformSize - 0.34, makeMaterial(index === 1 ? "#d9e7bd" : "#cfe7c2"), 0, 0.61, 0); // 建立平台上的淺綠步道
  addBox(platform, 1.7, 0.025, platformSize - 0.55, makeMaterial("#c3d6af"), 0, 0.705, 0); // 建立平台中央的淺色行走路徑
  createHazardStripes(platform); // 沿平台四側加入黃黑斜紋
  for (let mark = -2; mark <= 2; mark += 1) { // 建立步道上的短小裝飾標記
    addBox(platform, 0.055, 0.012, 0.36, makeMaterial("#fff6d8"), 0, 0.724, mark * 0.92); // 在路徑中央加入淺色標記
  } // 結束步道標記建立
} // 結束平台建立
function createHazardStripes(platform) { // 沿平台四側製作黃黑斜紋警示帶
  const blackMaterial = makeMaterial("#303b43"); // 建立警示帶黑色材質
  const yellowMaterial = makeMaterial("#ffd33d"); // 建立警示帶黃色材質
  for (let side = 0; side < 4; side += 1) { // 逐一處理平台四個側面
    const stripeSide = new THREE.Group(); // 建立單側警示帶群組
    const sideRotation = side * Math.PI / 2; // 計算警示帶面向的旋轉角度
    stripeSide.position.set(Math.sin(sideRotation) * (platformSize / 2 + 0.008), 0.22, Math.cos(sideRotation) * (platformSize / 2 + 0.008)); // 將警示帶放在對應的平台外緣
    stripeSide.rotation.y = sideRotation; // 將警示帶轉向不同側面
    platform.add(stripeSide); // 將警示帶群組加入平台
    addBox(stripeSide, platformSize, 0.29, 0.035, blackMaterial, 0, 0, 0); // 建立黑色底帶
    for (let i = 0; i < 16; i += 1) { // 沿側面排列黃色斜紋
      const stripe = addBox(stripeSide, 0.11, 0.38, 0.055, yellowMaterial, -3.27 + i * 0.435, 0, 0.025); // 建立一條黃色斜紋
      stripe.rotation.z = Math.PI / 5; // 將黃色標記旋轉成斜線
    } // 結束單側斜紋排列
  } // 結束四側警示帶建立
} // 結束警示斜紋建立
function createBridge(centerX, bridgeIndex) { // 建立兩座平台間的黃色欄杆橋
  const bridge = new THREE.Group(); // 建立橋梁群組
  bridge.position.set(centerX, 0, 0); // 設定橋梁的水平中心位置
  scene.add(bridge); // 將橋梁加入場景
  addBox(bridge, 1.55, 0.2, 2.5, makeMaterial("#d8c99e"), 0, 0.45, 0); // 建立橋面厚度
  addBox(bridge, 1.5, 0.08, 2.38, makeMaterial("#e9d7ae"), 0, 0.59, 0); // 建立橋面行走區
  addBox(bridge, 0.9, 0.025, 0.045, makeMaterial("#fff3cd"), 0, 0.645, 0); // 建立橋面中央標線
  const railMaterial = makeMaterial("#ffc83d"); // 建立欄杆黃色材質
  for (let side = -1; side <= 1; side += 2) { // 建立橋面左右兩側欄杆
    const railZ = side * 1.08; // 設定欄杆距離橋面中心的位置
    addBox(bridge, 1.62, 0.14, 0.14, railMaterial, 0, 1.29, railZ); // 建立一段黃色頂部扶手
    for (let post = -1; post <= 1; post += 1) { // 沿橋面排列三根欄杆支柱
      addBox(bridge, 0.12, 0.75, 0.12, railMaterial, post * 0.7, 0.88, railZ); // 建立黃色垂直支柱
    } // 結束單側支柱排列
    addBox(bridge, 1.44, 0.075, 0.075, railMaterial, 0, 0.93, railZ); // 建立欄杆中間橫桿
  } // 結束左右欄杆建立
  if (bridgeIndex === 0) { // 為左側橋面增加方向提示
    addBox(bridge, 0.09, 0.012, 0.45, makeMaterial("#f6b84a"), 0.17, 0.649, 0); // 加入左橋的路面提示色塊
  } // 結束左橋提示設定
} // 結束橋梁建立
function createTree(x, z, palette, scale) { // 以樹幹和五顆多面球建立低多邊形樹
  const tree = new THREE.Group(); // 建立樹木群組
  tree.position.set(x, deckHeight, z); // 將樹木放置於平台路面
  tree.scale.setScalar(scale || 1); // 套用指定樹木大小
  scene.add(tree); // 將樹木群組加入場景
  collisionObstacles.push({ type: "circle", x: x, z: z, radius: 0.58 * (scale || 1) }); // 設定樹冠與樹幹的圓形碰撞區
  addCylinder(tree, 0.16, 0.21, 1.05, makeMaterial("#936446"), 0, 0.54, 0, 7); // 建立棕色圓柱樹幹
  const leaves = palette || ["#5eaa70", "#68bd78", "#4b9963", "#78c783", "#5baa69"]; // 選擇綠色或繽紛葉球配色
  const positions = [[0, 1.66, 0], [-0.42, 1.38, 0.04], [0.4, 1.38, -0.02], [0, 1.34, 0.4], [0, 1.37, -0.4]]; // 設定五顆樹冠的位置
  const sizes = [0.5, 0.43, 0.44, 0.4, 0.41]; // 設定五顆樹冠不同的大小
  positions.forEach((position, index) => { // 逐一建立五顆低多邊形樹冠
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(sizes[index], 1), makeMaterial(leaves[index % leaves.length])); // 建立多面球形樹冠
    crown.position.set(position[0], position[1], position[2]); // 設定樹冠位置
    crown.rotation.set(index * 0.17, index * 0.63, index * 0.11); // 讓多面球朝向略有差異
    crown.castShadow = true; // 讓樹冠投射柔和陰影
    crown.receiveShadow = true; // 讓樹冠承接陰影
    tree.add(crown); // 將樹冠加入樹木群組
  }); // 結束五顆樹冠建立
} // 結束樹木建立
function createBench(x, z, rotation) { // 以方塊組合公園木製長椅
  const bench = new THREE.Group(); // 建立長椅群組
  bench.position.set(x, deckHeight, z); // 將長椅放在平台路面
  bench.rotation.y = rotation || 0; // 設定長椅朝向
  scene.add(bench); // 將長椅加入場景
  collisionObstacles.push({ type: "box", x: x, z: z, rotation: bench.rotation.y, halfX: 0.82, halfZ: 0.3 }); // 設定長椅的旋轉方形碰撞區
  const wood = makeMaterial("#bd8053"); // 建立暖棕色木材材質
  const darkWood = makeMaterial("#715044"); // 建立深棕色支架材質
  addBox(bench, 1.55, 0.14, 0.52, wood, 0, 0.53, 0); // 建立長椅座面
  addBox(bench, 1.55, 0.14, 0.12, wood, 0, 0.94, -0.2); // 建立長椅靠背
  addBox(bench, 1.48, 0.07, 0.12, wood, 0, 0.78, -0.2); // 建立靠背下方橫板
  for (let side = -1; side <= 1; side += 2) { // 建立長椅左右兩組椅腳
    addBox(bench, 0.12, 0.56, 0.13, darkWood, side * 0.56, 0.29, 0); // 建立長椅椅腳
    addBox(bench, 0.12, 0.8, 0.12, darkWood, side * 0.56, 0.55, -0.19); // 建立長椅靠背支撐
  } // 結束椅腳與靠背支撐建立
} // 結束長椅建立
function createLamp(x, z) { // 以圓柱與球體建立公園路燈
  const lamp = new THREE.Group(); // 建立路燈群組
  lamp.position.set(x, deckHeight, z); // 將路燈放在平台路面
  scene.add(lamp); // 將路燈加入場景
  collisionObstacles.push({ type: "circle", x: x, z: z, radius: 0.25 }); // 設定路燈燈柱的圓形碰撞區
  const postMaterial = makeMaterial("#536e77"); // 建立深青灰色燈柱材質
  addCylinder(lamp, 0.065, 0.09, 2.15, postMaterial, 0, 1.08, 0, 8); // 建立路燈圓柱燈桿
  addCylinder(lamp, 0.2, 0.16, 0.12, postMaterial, 0, 2.17, 0, 8); // 建立燈罩底座
  const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshStandardMaterial({ color: "#fff2b0", emissive: "#ffcf63", emissiveIntensity: 0.5, roughness: 0.35 })); // 建立柔和發光燈球
  bulb.position.set(0, 2.32, 0); // 將燈球放在燈桿頂端
  bulb.castShadow = true; // 讓燈球投射陰影
  lamp.add(bulb); // 將燈球加入路燈
} // 結束路燈建立
function createDecorations() { // 為三座平台安排不同景物
  createTree(-10.2, -2.35, null, 0.92); // 在左側平台種植綠色樹木
  createTree(-6.0, 2.25, null, 0.82); // 在左側平台另一角種植綠色樹木
  createTree(-1.7, -2.3, ["#895fb1", "#a477c8", "#76509b", "#bb8bd2", "#9164b2"], 0.9); // 在中央平台種植紫色多面球樹
  createTree(1.8, 2.25, ["#d97c9b", "#ed91ac", "#c7668d", "#f0a6b8", "#d77f9e"], 0.86); // 在中央平台種植粉紅多面球樹
  createTree(6.0, -2.3, null, 0.88); // 在右側平台種植綠色樹木
  createTree(10.2, 2.25, null, 0.95); // 在右側平台另一角種植綠色樹木
  createBench(-9.8, 1.05, -0.18); // 在左側平台設置長椅
  createBench(1.95, -0.95, Math.PI); // 在中央平台設置長椅
  createBench(9.8, 1.0, -0.18); // 在右側平台設置長椅
  createLamp(-5.4, -2.15); // 在左側平台步道旁設置路燈
  createLamp(0, 2.0); // 在中央平台步道旁設置路燈
  createLamp(5.4, -2.15); // 在右側平台步道旁設置路燈
} // 結束平台景物配置
function createCapsuleLimb(parent, radius, length, material, x, y, z) { // 建立可旋轉的膠囊肢體關節
  const joint = new THREE.Group(); // 建立肢體活動關節群組
  joint.position.set(x, y, z); // 設定肢體關節相對位置
  parent.add(joint); // 將關節加入角色骨架
  const cylinderLength = Math.max(length - radius * 2, 0.02); // 計算膠囊中段長度
  const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(radius, cylinderLength, 4, 8), material); // 建立圓潤的膠囊肢體
  capsule.position.y = -length / 2; // 將膠囊肢體向關節下方延伸
  capsule.castShadow = true; // 讓肢體投射陰影
  capsule.receiveShadow = true; // 讓肢體承接陰影
  joint.add(capsule); // 將膠囊肢體加入關節群組
  return joint; // 回傳可供動畫控制的關節
} // 結束膠囊肢體建立
function createPet() { // 建立會跟隨玩家的小狗
  const pet = new THREE.Group(); // 建立寵物群組
  const fur = makeMaterial("#c68d63"); // 建立小狗淺棕色毛皮
  const darkFur = makeMaterial("#785640"); // 建立小狗深棕色耳朵與腳掌
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.2, 4, 8), fur); // 建立小狗膠囊身體
  body.rotation.z = Math.PI / 2; // 將身體膠囊轉為水平
  body.position.set(-0.43, 0.23, -0.34); // 將小狗放在玩家身旁
  body.castShadow = true; // 讓小狗身體投射陰影
  pet.add(body); // 將小狗身體加入寵物
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 9), fur); // 建立小狗圓球頭部
  head.position.set(-0.67, 0.3, -0.34); // 將小狗頭部放在身體前方
  head.castShadow = true; // 讓小狗頭部投射陰影
  pet.add(head); // 將小狗頭部加入寵物
  for (let side = -1; side <= 1; side += 2) { // 建立左右兩側的小狗耳朵
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), darkFur); // 建立小狗圓球耳朵
    ear.position.set(-0.72, 0.42, -0.34 + side * 0.1); // 設定小狗耳朵位置
    pet.add(ear); // 將耳朵加入寵物
  } // 結束小狗耳朵建立
  const legs = []; // 保存小狗四隻可擺動的腿
  for (let side = -1; side <= 1; side += 2) { // 逐一建立小狗身體兩側的腿
    for (let along = -1; along <= 1; along += 2) { // 逐一建立小狗前後腿
      legs.push(createCapsuleLimb(pet, 0.045, 0.2, darkFur, -0.43 + along * 0.12, 0.11, -0.34 + side * 0.09)); // 建立小狗膠囊腿
    } // 結束前後腿建立
  } // 結束左右腿建立
  pet.userData.legs = legs; // 保存寵物腿關節供動畫使用
  pet.visible = true; // 顯示寵物模型
  return pet; // 回傳小狗寵物模型
} // 結束寵物建立
function makeHumanoid(settings) { // 以球形頭部與膠囊骨架建立人物角色
  const options = settings || {}; // 取得角色外觀設定
  const character = new THREE.Group(); // 建立人物根群組
  const skin = makeMaterial("#efbf99"); // 建立人物膚色材質
  const shirt = makeMaterial(options.shirtColor || "#4d91a3"); // 建立可自訂上衣材質
  const hair = makeMaterial(options.hairColor || "#59423a"); // 建立可自訂頭髮材質
  const trousers = makeMaterial("#46546b"); // 建立人物長褲材質
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.35, 6, 10), shirt); // 建立總高約為頭部直徑 1.5 倍的膠囊身體
  body.position.y = 1.02; // 將膠囊身體放在骨盆上方
  body.castShadow = true; // 讓人物身體投射陰影
  body.receiveShadow = true; // 讓人物身體承接陰影
  character.add(body); // 將膠囊身體加入人物
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 10), skin); // 建立球形人物頭部
  head.position.y = 1.49; // 將頭部放在膠囊身體上方
  head.castShadow = true; // 讓人物頭部投射陰影
  character.add(head); // 將球形頭部加入人物
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.235, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hair); // 建立球形頭頂髮型
  hairCap.position.y = 1.51; // 將頭髮放在頭部頂端
  hairCap.castShadow = true; // 讓頭髮投射陰影
  character.add(hairCap); // 將頭髮加入人物
  if (options.hat) { // 依設定決定是否戴帽子
    const hatMaterial = makeMaterial("#e9b957"); // 建立柔和黃色帽子材質
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.055, 12), hatMaterial); // 建立帽子圓形帽簷
    brim.position.y = 1.72; // 將帽簷放在頭髮上方
    character.add(brim); // 將帽簷加入人物
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.23, 10), hatMaterial); // 建立帽子圓柱帽冠
    crown.position.y = 1.85; // 將帽冠放在帽簷上
    character.add(crown); // 將帽冠加入人物
  } // 結束帽子設定
  if (options.backpack) { // 依設定決定是否背背包
    const backpack = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.2, 4, 8), makeMaterial("#df855d")); // 建立膠囊造型橘色背包
    backpack.position.set(0, 1.03, -0.25); // 將背包放在人物背後
    backpack.rotation.x = Math.PI / 2; // 將背包轉成貼合背部的方向
    backpack.castShadow = true; // 讓背包投射陰影
    character.add(backpack); // 將背包加入人物
  } // 結束背包設定
  const leftArm = createCapsuleLimb(character, 0.07, 0.34, shirt, -0.25, 1.28, 0); // 建立左上臂關節與膠囊
  const leftElbow = createCapsuleLimb(leftArm, 0.06, 0.32, shirt, 0, -0.29, 0); // 建立左前臂關節與膠囊
  const rightArm = createCapsuleLimb(character, 0.07, 0.34, shirt, 0.25, 1.28, 0); // 建立右上臂關節與膠囊
  const rightElbow = createCapsuleLimb(rightArm, 0.06, 0.32, shirt, 0, -0.29, 0); // 建立右前臂關節與膠囊
  const leftLeg = createCapsuleLimb(character, 0.085, 0.35, trousers, -0.11, 0.69, 0); // 建立左大腿關節與膠囊
  const leftKnee = createCapsuleLimb(leftLeg, 0.075, 0.34, trousers, 0, -0.31, 0); // 建立左小腿關節與膠囊
  const rightLeg = createCapsuleLimb(character, 0.085, 0.35, trousers, 0.11, 0.69, 0); // 建立右大腿關節與膠囊
  const rightKnee = createCapsuleLimb(rightLeg, 0.075, 0.34, trousers, 0, -0.31, 0); // 建立右小腿關節與膠囊
  character.userData.joints = { leftArm: leftArm, leftElbow: leftElbow, rightArm: rightArm, rightElbow: rightElbow, leftLeg: leftLeg, leftKnee: leftKnee, rightLeg: rightLeg, rightKnee: rightKnee }; // 保存手腳關節群組供動畫使用
  character.userData.pet = options.pet ? createPet() : null; // 依設定建立或略過寵物
  if (character.userData.pet) character.add(character.userData.pet); // 將啟用的寵物加入人物
  return character; // 回傳完整人物模型
} // 結束膠囊人物建立
function makeWalker() { // 建立使用膠囊骨架的散步行人
  return makeHumanoid({ shirtColor: "#4d91a3", hairColor: "#59423a", hat: false, backpack: false, pet: false }); // 回傳一般行人模型
} // 結束行人建立
function animateHumanoid(character, phase, walking) { // 擺動人物手腳的骨架關節
  if (!character || !character.userData.joints) return; // 略過沒有可動骨架的模型
  const joints = character.userData.joints; // 取得人物手腳關節群組
  const swing = walking ? Math.sin(phase) * 0.46 : 0; // 計算走路時手腳擺動幅度
  joints.leftArm.rotation.x = swing; // 擺動人物左上臂
  joints.rightArm.rotation.x = -swing; // 擺動人物右上臂
  joints.leftElbow.rotation.x = -0.12 - Math.max(0, swing) * 0.35; // 彎曲人物左手肘
  joints.rightElbow.rotation.x = -0.12 + Math.max(0, swing) * 0.35; // 彎曲人物右手肘
  joints.leftLeg.rotation.x = -swing; // 擺動人物左大腿
  joints.rightLeg.rotation.x = swing; // 擺動人物右大腿
  joints.leftKnee.rotation.x = Math.max(0, swing) * 0.65; // 彎曲人物左膝關節
  joints.rightKnee.rotation.x = Math.max(0, -swing) * 0.65; // 彎曲人物右膝關節
} // 結束人物步態動畫
function makeCyclist() { // 建立低多邊形腳踏車與騎士
  const bicycle = new THREE.Group(); // 建立腳踏車群組
  bicycle.userData.isCyclist = true; // 標記騎士以修正車輪高度
  const rubber = makeMaterial("#37434a"); // 建立輪胎深灰色材質
  const frame = makeMaterial("#ed8d55"); // 建立腳踏車橘色車架材質
  const metal = makeMaterial("#f3d16b"); // 建立腳踏車金黃色零件材質
  const wheelPositions = [-0.58, 0.58]; // 設定前後輪的水平位置
  wheelPositions.forEach((wheelX) => { // 建立前輪與後輪
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.065, 7, 12), rubber); // 建立低多邊形圓環車輪
    wheel.rotation.x = Math.PI / 2; // 將車輪轉至垂直方向
    wheel.position.set(wheelX, 0.37, 0); // 將車輪放到車架兩端
    wheel.castShadow = true; // 讓車輪投射陰影
    bicycle.add(wheel); // 將車輪加入腳踏車
  }); // 結束車輪建立
  connectCylinder(bicycle, new THREE.Vector3(-0.58, 0.37, 0), new THREE.Vector3(-0.13, 0.38, 0), 0.045, frame); // 連接後輪與踏板
  connectCylinder(bicycle, new THREE.Vector3(-0.13, 0.38, 0), new THREE.Vector3(0.58, 0.37, 0), 0.045, frame); // 連接踏板與前輪
  connectCylinder(bicycle, new THREE.Vector3(-0.58, 0.37, 0), new THREE.Vector3(0.04, 0.82, 0), 0.045, frame); // 建立車架下方斜桿
  connectCylinder(bicycle, new THREE.Vector3(-0.13, 0.38, 0), new THREE.Vector3(0.04, 0.82, 0), 0.045, frame); // 建立車架中間斜桿
  connectCylinder(bicycle, new THREE.Vector3(0.04, 0.82, 0), new THREE.Vector3(0.58, 0.37, 0), 0.045, frame); // 建立車架前方斜桿
  connectCylinder(bicycle, new THREE.Vector3(-0.25, 0.84, 0), new THREE.Vector3(0.08, 0.84, 0), 0.055, metal); // 建立腳踏車座墊
  connectCylinder(bicycle, new THREE.Vector3(0.5, 0.85, 0), new THREE.Vector3(0.66, 0.92, 0), 0.045, metal); // 建立腳踏車把手立桿
  connectCylinder(bicycle, new THREE.Vector3(0.59, 0.92, -0.19), new THREE.Vector3(0.59, 0.92, 0.19), 0.045, metal); // 建立腳踏車橫把手
  const rider = makeHumanoid({ shirtColor: "#5579c4", hairColor: "#493c36", hat: true, backpack: false, pet: false }); // 建立穿藍衣戴帽的膠囊騎士
  rider.position.y = 0.14; // 將騎士安置在腳踏車座墊上
  rider.rotation.y = Math.PI / 2; // 讓騎士面向腳踏車前進方向
  bicycle.add(rider); // 將騎士安置在腳踏車上
  bicycle.userData.rider = rider; // 保存騎士骨架供騎乘動畫使用
  return bicycle; // 回傳完整腳踏車與騎士
} // 結束腳踏車建立
function createMover(model, route, speed, offset) { // 設定角色沿指定點來回移動
  const actor = model; // 將角色模型指定為移動主體
  actor.userData.route = route; // 保存角色的路線座標
  actor.userData.speed = speed; // 保存角色的移動速度
  actor.userData.offset = offset || 0; // 保存角色的起始路線偏移
  actor.userData.phase = 0; // 初始化角色的路線進度
  scene.add(actor); // 將角色加入場景
  movers.push(actor); // 將角色加入動畫更新清單
} // 結束角色路線設定
function createTravelers() { // 建立沿平台與橋梁移動的人物
  createMover(makeWalker(), [[-10.7, 0.96], [-5.3, 0.96], [-5.3, -0.9], [-10.7, -0.9]], 1.15, 0.2); // 建立左平台散步行人
  createMover(makeCyclist(), [[-10.8, 0.1], [-4, 0.1], [4, 0.1], [10.8, 0.1]], 1.55, 0); // 建立穿越三座平台的腳踏車騎士
  createMover(makeWalker(), [[-1.6, -0.9], [1.6, -0.9], [1.6, 1.0], [-1.6, 1.0]], 0.95, 1.4); // 建立中央平台散步行人
  createMover(makeWalker(), [[5.2, 0.9], [10.8, 0.9], [10.8, -0.9], [5.2, -0.9]], 1.05, 2.2); // 建立右平台散步行人
} // 結束行人與騎士配置
function getPlatformIndex(x) { // 依水平位置找出最近的平台索引
  let closest = 0; // 設定預設平台索引
  platformCenters.forEach((center, index) => { // 比較各平台中心距離
    if (Math.abs(x - center) < Math.abs(x - platformCenters[closest])) closest = index; // 更新最近平台索引
  }); // 結束平台距離比較
  return closest; // 回傳最近的平台編號
} // 結束平台索引查詢
function getWalkSurface(x, z) { // 取得平台或橋面的步行高度
  if ((Math.abs(x + 4) <= 0.82 || Math.abs(x - 4) <= 0.82) && Math.abs(z) <= 1.2) return 0.63; // 回傳橋面高度
  return 0.69; // 回傳平台表面高度
} // 結束步行高度查詢
function isWalkablePoint(x, z) { // 確認滑鼠點擊位置是否位於平台或橋上
  const onPlatform = platformCenters.some((center) => Math.abs(x - center) <= platformSize / 2 - playerRadius && Math.abs(z) <= platformSize / 2 - playerRadius); // 檢查點擊位置是否落在平台安全範圍
  const onBridge = (Math.abs(x + 4) <= 0.82 || Math.abs(x - 4) <= 0.82) && Math.abs(z) <= 0.82; // 檢查點擊位置是否落在欄杆內的橋面
  return onPlatform || onBridge; // 僅允許角色前往可步行區域
} // 結束可行走區域判斷
function canPlayerOccupy(x, z) { // 檢查玩家位置是否避開障礙物並留在路面上
  if (!isWalkablePoint(x, z)) return false; // 禁止玩家走出平台或橋梁
  for (const obstacle of collisionObstacles) { // 逐一檢查場景障礙物
    const offsetX = x - obstacle.x; // 計算玩家與障礙物的水平差
    const offsetZ = z - obstacle.z; // 計算玩家與障礙物的深度差
    if (obstacle.type === "circle" && Math.hypot(offsetX, offsetZ) < obstacle.radius + playerRadius) return false; // 擋住樹木與路燈碰撞區
    if (obstacle.type === "box") { // 檢查長椅等旋轉方形障礙物
      const localX = Math.cos(obstacle.rotation) * offsetX - Math.sin(obstacle.rotation) * offsetZ; // 將碰撞點轉回障礙物本地水平軸
      const localZ = Math.sin(obstacle.rotation) * offsetX + Math.cos(obstacle.rotation) * offsetZ; // 將碰撞點轉回障礙物本地深度軸
      if (Math.abs(localX) < obstacle.halfX + playerRadius && Math.abs(localZ) < obstacle.halfZ + playerRadius) return false; // 擋住長椅的擴張矩形碰撞區
    } // 結束方形障礙檢查
  } // 結束障礙物檢查
  return true; // 玩家位置可安全通行
} // 結束玩家位置碰撞判斷
function movePlayerWithSlide(deltaX, deltaZ) { // 移動玩家並沿平台邊緣或障礙物滑行
  const startX = player.position.x; // 保存移動前的水平位置
  const startZ = player.position.z; // 保存移動前的深度位置
  const targetX = startX + deltaX; // 計算預定水平位置
  const targetZ = startZ + deltaZ; // 計算預定深度位置
  if (canPlayerOccupy(targetX, targetZ)) { // 預定方向沒有碰撞時直接移動
    player.position.x = targetX; // 更新玩家水平位置
    player.position.z = targetZ; // 更新玩家深度位置
    return true; // 回報玩家已移動
  } // 結束直接移動檢查
  let moved = false; // 記錄是否成功沿單一軸滑動
  if (canPlayerOccupy(targetX, player.position.z)) { // 水平方向通行時沿障礙邊緣移動
    player.position.x = targetX; // 更新玩家水平位置
    moved = true; // 記錄水平滑動成功
  } // 結束水平滑動檢查
  if (canPlayerOccupy(player.position.x, targetZ)) { // 深度方向通行時沿障礙邊緣移動
    player.position.z = targetZ; // 更新玩家深度位置
    moved = true; // 記錄深度滑動成功
  } // 結束深度滑動檢查
  if (moved) return true; // 軸向滑動成功時結束本影格移動
  const length = Math.hypot(deltaX, deltaZ); // 計算原始移動向量長度
  if (length === 0) return false; // 沒有移動輸入時結束處理
  const angle = Math.atan2(deltaZ, deltaX); // 取得原始移動方向角度
  const alternatives = [angle + 0.88, angle - 0.88].map((candidate) => ({ x: startX + Math.cos(candidate) * length, z: startZ + Math.sin(candidate) * length })); // 產生兩側繞行候選位置
  const available = alternatives.filter((candidate) => canPlayerOccupy(candidate.x, candidate.z)); // 保留沒有碰撞的繞行候選
  if (available.length === 0) return false; // 兩側都無法通行時保持原位
  const best = available.reduce((current, candidate) => Math.hypot(candidate.x - targetX, candidate.z - targetZ) < Math.hypot(current.x - targetX, current.z - targetZ) ? candidate : current); // 選擇最接近目標的繞行方向
  player.position.set(best.x, player.position.y, best.z); // 沿障礙物邊緣滑向可行位置
  return true; // 回報玩家已沿障礙滑動
} // 結束玩家碰撞滑動
function setPlayerKey(keyCode, pressed) { // 將 p5.js 方向鍵事件轉為玩家移動狀態
  const keyNames = { 37: "left", 38: "up", 39: "right", 40: "down" }; // 對照方向鍵的標準鍵碼
  const keyName = keyNames[keyCode]; // 找出對應的移動方向
  if (!keyName) return false; // 非方向鍵事件交由其他輸入處理
  keyboardMovement[keyName] = pressed; // 更新方向鍵按住狀態
  if (pressed) { // 使用方向鍵時取消滑鼠自動行走
    playerPath = []; // 清除目前的滑鼠點擊路線
    playerDestination = null; // 清除自動行走目的地
    selectedStamp = -1; // 收起先前景點說明
  } // 結束方向鍵輸入處理
  return true; // 回報方向鍵事件已處理
} // 結束方向鍵事件處理
function movePlayerTo(x, z, stampIndex) { // 設定玩家目的地並規劃跨平台路線
  if (!player || !canPlayerOccupy(x, z)) return; // 略過場景外或有障礙物的位置
  playerDestination = new THREE.Vector3(x, 0, z); // 保存玩家目的地
  selectedStamp = stampIndex === undefined ? -1 : stampIndex; // 記錄被選取的集章點
  activeQuizStamp = -1; // 開始前往新地點時收起目前考題
  playerPath = []; // 清除玩家先前的行走路線
  const startPlatform = getPlatformIndex(player.position.x); // 找出玩家目前的平台
  const targetPlatform = getPlatformIndex(x); // 找出目的地所在的平台
  if (startPlatform !== targetPlatform) { // 跨平台時先回到橋梁中央通道
    playerPath.push(new THREE.Vector3(player.position.x, 0, 0)); // 將玩家路線導向橋面中央
    playerPath.push(new THREE.Vector3(x, 0, 0)); // 沿橋面中央走到目的平台
  } // 結束跨平台路線建立
  playerPath.push(new THREE.Vector3(x, 0, z)); // 將目的地加入路線終點
} // 結束玩家目的地設定
function handleSceneClick(event) { // 處理集章標籤與平台地面的滑鼠點擊
  const overlayCanvas = p5Instance.canvas; // 取得目前 p5 實例建立的介面畫布
  const overlayBounds = overlayCanvas.getBoundingClientRect(); // 取得介面畫布螢幕範圍
  const overlayX = (event.clientX - overlayBounds.left) * (overlayCanvas.width / overlayBounds.width); // 換算 p5 畫布水平座標
  const overlayY = (event.clientY - overlayBounds.top) * (overlayCanvas.height / overlayBounds.height); // 換算 p5 畫布垂直座標
  const answer = quizAnswerHitBoxes.find((hit) => overlayX >= hit.x && overlayX <= hit.x + hit.width && overlayY >= hit.y && overlayY <= hit.y + hit.height); // 找出是否點選目前考題的答案
  if (answer) { // 點選答案時先處理考題而不移動角色
    submitQuizAnswer(answer.stampIndex, answer.optionIndex); // 判斷選項並更新答題狀態
    return; // 結束本次點擊處理
  } // 結束考題答案點擊處理
  const hitLabels = window.stampLabelHitBoxes || []; // 取得 p5 繪製的集章標籤點擊範圍
  const label = hitLabels.find((hit) => overlayX >= hit.x && overlayX <= hit.x + hit.width && overlayY >= hit.y && overlayY <= hit.y + hit.height); // 找出滑鼠是否點到集章標籤
  if (label) { // 點到膠囊標籤時前往對應景點
    movePlayerTo(stampData[label.index].position[0], stampData[label.index].position[1], label.index); // 將玩家送往所選景點
    return; // 不再執行地面射線判斷
  } // 結束標籤點擊處理
  const bounds = renderer.domElement.getBoundingClientRect(); // 取得 3D 畫布螢幕範圍
  const pointer = new THREE.Vector2(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1); // 將滑鼠位置換算為透視座標
  clickRaycaster.setFromCamera(pointer, camera); // 從攝影機朝滑鼠位置發射射線
  const point = new THREE.Vector3(); // 建立射線與地面交點向量
  if (!clickRaycaster.ray.intersectPlane(groundPlane, point)) return; // 點擊天空時不移動角色
  if (isWalkablePoint(point.x, point.z)) movePlayerTo(point.x, point.z, -1); // 點擊可行走地面時移動玩家
} // 結束場景點擊處理
function submitQuizAnswer(stampIndex, optionIndex) { // 判斷數學選擇題並更新集章狀態
  const stamp = stampData[stampIndex]; // 取得目前考題對應的集章資料
  if (!stamp || stamp.collected || activeQuizStamp !== stampIndex) return; // 略過無效、已完成或非目前顯示的答案
  stamp.attempts += 1; // 累計此題作答次數
  if (optionIndex !== stamp.answer) { // 答案錯誤時保留考題供玩家重答
    stamp.answerState = "wrong"; // 記錄答錯狀態以顯示紅色叉號
    return; // 不增加進度也不填滿集章圓圈
  } // 結束答錯處理
  stamp.answerState = "correct"; // 記錄答對狀態以顯示勾號
  stamp.firstTryCorrect = stamp.attempts === 1; // 記錄是否第一次作答就答對
  stamp.collected = true; // 將此集章點標記為完成
  stampMarkers[stampIndex].circle.visible = true; // 在原地顯示實心橘色集章圓
  syncPlayerProgress(); // 將最新答題進度同步給伺服器
} // 結束數學選擇題判斷
function updatePlayer(deltaSeconds) { // 更新玩家移動、步態與集章狀態
  if (!player) return; // 玩家尚未建立時略過更新
  let walking = false; // 記錄玩家是否正在移動
  const horizontalInput = Number(keyboardMovement.right) - Number(keyboardMovement.left); // 計算方向鍵水平輸入
  const verticalInput = Number(keyboardMovement.up) - Number(keyboardMovement.down); // 計算方向鍵前後輸入
  if (horizontalInput !== 0 || verticalInput !== 0) { // 按住方向鍵時依攝影機斜視角移動
    const inputLength = Math.hypot(horizontalInput, verticalInput); // 正規化斜向移動速度
    const screenRight = horizontalInput / inputLength; // 取得畫面水平移動分量
    const screenForward = verticalInput / inputLength; // 取得畫面前後移動分量
    const worldX = screenRight * Math.cos(cameraYaw) - screenForward * Math.sin(cameraYaw); // 將畫面方向換算為世界水平座標
    const worldZ = -screenRight * Math.sin(cameraYaw) - screenForward * Math.cos(cameraYaw); // 將畫面方向換算為世界深度座標
    const beforeX = player.position.x; // 保存鍵盤移動前的水平位置
    const beforeZ = player.position.z; // 保存鍵盤移動前的深度位置
    movePlayerWithSlide(worldX * 2.8 * deltaSeconds, worldZ * 2.8 * deltaSeconds); // 依斜視角方向移動並處理碰撞滑行
    const movedX = player.position.x - beforeX; // 計算碰撞處理後的水平位移
    const movedZ = player.position.z - beforeZ; // 計算碰撞處理後的深度位移
    if (Math.hypot(movedX, movedZ) > 0.0001) { // 有位移時更新角色朝向
      player.rotation.y = Math.atan2(movedX, movedZ); // 讓角色面向實際移動方向
      walking = true; // 標記角色正在行走
    } // 結束鍵盤移動朝向更新
  } else if (playerPath.length > 0) { // 沒有方向鍵輸入時沿點擊路線前進
    const waypoint = playerPath[0]; // 讀取目前路徑目標
    const dx = waypoint.x - player.position.x; // 計算水平移動方向
    const dz = waypoint.z - player.position.z; // 計算深度移動方向
    const distance = Math.sqrt(dx * dx + dz * dz); // 計算玩家到路徑點的距離
    if (distance < 0.07) { // 抵達目前路徑點時切換下一點
      player.position.x = waypoint.x; // 將玩家精確放到路徑點水平位置
      player.position.z = waypoint.z; // 將玩家精確放到路徑點深度位置
      playerPath.shift(); // 移除已抵達的路徑點
    } else { // 尚未抵達時依速度向目標前進
      const step = Math.min(2.35 * deltaSeconds, distance); // 計算本影格可移動距離
      const beforeX = player.position.x; // 保存自動行走前的水平位置
      const beforeZ = player.position.z; // 保存自動行走前的深度位置
      movePlayerWithSlide((dx / distance) * step, (dz / distance) * step); // 沿點擊路線移動並繞過障礙物
      const movedX = player.position.x - beforeX; // 計算自動行走後的水平位移
      const movedZ = player.position.z - beforeZ; // 計算自動行走後的深度位移
      if (Math.hypot(movedX, movedZ) > 0.0001) { // 有位移時同步角色面向
        player.rotation.y = Math.atan2(movedX, movedZ); // 讓角色面向實際行走方向
        walking = true; // 標記角色正在行走
      } // 結束自動行走朝向更新
    } // 結束路徑點移動
  } // 結束玩家路徑更新
  player.position.y = getWalkSurface(player.position.x, player.position.z) - 0.01; // 讓玩家腳底貼合平台或橋面
  animateHumanoid(player, clockSeconds * 8, walking); // 擺動玩家手腳關節
  if (player.userData.pet) { // 有帶寵物時加入跟隨步態
    const pet = player.userData.pet; // 取得玩家身旁的寵物
    pet.userData.legs.forEach((leg, index) => { // 擺動寵物四隻腳
      leg.rotation.x = walking ? Math.sin(clockSeconds * 8 + index * Math.PI) * 0.34 : 0; // 讓小狗跟著玩家步伐
    }); // 結束寵物步態更新
    pet.position.y = Math.abs(Math.sin(clockSeconds * 8)) * (walking ? 0.035 : 0.008); // 讓寵物行走時自然起伏
  } // 結束寵物動畫
  stampData.forEach((stamp, index) => { // 檢查玩家是否走入集章圓圈
    const dx = player.position.x - stamp.position[0]; // 計算玩家與圓圈的水平距離
    const dz = player.position.z - stamp.position[1]; // 計算玩家與圓圈的深度距離
    if (!stamp.collected && Math.sqrt(dx * dx + dz * dz) <= 0.68) { // 玩家踏入橘色圓圈時開啟該地點考題
      selectedStamp = index; // 記錄目前抵達的集章地點
      activeQuizStamp = index; // 顯示目前地點的數學選擇題
    } // 結束單一集章點檢查
  }); // 結束五個集章點檢查
  if (activeQuizStamp >= 0) { // 玩家離開未完成的集章圈時收起考題
    const activeStamp = stampData[activeQuizStamp]; // 取得目前顯示考題的地點
    if (Math.hypot(player.position.x - activeStamp.position[0], player.position.z - activeStamp.position[1]) > 0.9) activeQuizStamp = -1; // 超出考題範圍時關閉考題
  } // 結束離開考題範圍檢查
  syncPlayerMove(); // 使用 MP 工具節流同步本機玩家移動狀態
} // 結束玩家狀態更新
function getSceneOverlayState() { // 整理供 p5.js 繪製的標籤與進度資料
  const project = (x, y, z) => { // 將 3D 世界位置換算成螢幕座標
    const screen = new THREE.Vector3(x, y, z).project(camera); // 投影 3D 位置至攝影機平面
    return { x: (screen.x * 0.5 + 0.5) * p5Instance.width, y: (-screen.y * 0.5 + 0.5) * p5Instance.height, visible: screen.z > -1 && screen.z < 1 }; // 回傳畫布座標與前後可見狀態
  }; // 結束 3D 座標投影
  return { stamps: stampData.map((stamp, index) => ({ number: stamp.number, name: stamp.name, collected: stamp.collected, answerState: stamp.answerState, screen: project(stamp.position[0], 2.2, stamp.position[1]), index: index })), player: project(player.position.x, 2.6, player.position.z), nickname: playerSettings.nickname, completed: stampData.filter((stamp) => stamp.collected).length, selected: selectedStamp >= 0 ? stampData[selectedStamp] : null, activeQuiz: activeQuizStamp >= 0 ? stampData[activeQuizStamp] : null, remotePlayers: Array.from(remotePlayers.values(), (remote) => ({ nickname: remote.nickname, finished: remote.finished, screen: project(remote.model.position.x, 2.6, remote.model.position.z) })), rank: multiplayerRank }; // 回傳場景 HUD 需要的資料
} // 結束場景 HUD 狀態整理
function updateMovers(deltaSeconds) { // 更新所有角色的路線位置與步行動作
  movers.forEach((actor) => { // 逐一更新行人與騎士
    const route = actor.userData.route; // 讀取目前角色的移動路線
    const routeLength = route.length; // 取得路線節點總數
    const phase = (actor.userData.phase + deltaSeconds * actor.userData.speed) % routeLength; // 計算路線週期進度
    actor.userData.phase = phase; // 保存更新後的路線進度
    const segment = Math.floor(phase); // 找出角色所在的路段編號
    const blend = phase - segment; // 計算角色在路段中的插值比例
    const start = route[segment]; // 讀取目前路段的起點
    const end = route[(segment + 1) % routeLength]; // 讀取下一個路段終點
    const x = THREE.MathUtils.lerp(start[0], end[0], blend); // 計算角色水平位置
    const z = THREE.MathUtils.lerp(start[1], end[1], blend); // 計算角色深度位置
    actor.position.set(x, getWalkSurface(x, z) - 0.01, z); // 依路線位置貼合平台或橋面
    actor.rotation.y = actor.userData.isCyclist ? -Math.atan2(end[1] - start[1], end[0] - start[0]) : Math.atan2(end[0] - start[0], end[1] - start[1]); // 讓人物或騎士面向移動方向
    animateHumanoid(actor.userData.rider || actor, clockSeconds * 6 + actor.userData.offset, true); // 擺動行人或騎士的膠囊骨架
  }); // 結束移動角色更新
} // 結束角色動畫更新
function attachCameraControls() { // 設定滾輪縮放與滑鼠攝影機控制
  renderer.domElement.addEventListener("wheel", (event) => { // 監聽滑鼠滾輪
    event.preventDefault(); // 避免滾輪捲動整個網頁
    viewSize = THREE.MathUtils.clamp(viewSize + event.deltaY * 0.012, 15, 48); // 以滾輪調整攝影機遠近
    updateCamera(); // 立即更新攝影機位置
  }, { passive: false }); // 允許取消瀏覽器預設滾輪行為
  renderer.domElement.addEventListener("pointerdown", (event) => { // 監聽滑鼠或觸控按下
    if (event.button !== 0) return; // 僅使用滑鼠左鍵開始旋轉
    pointerIsDown = true; // 記錄左鍵拖曳狀態
    pointerDragged = false; // 重設本次按下的拖曳狀態
    pointerStartX = event.clientX; // 保存拖曳起始水平位置
    pointerStartY = event.clientY; // 保存拖曳起始垂直位置
    renderer.domElement.setPointerCapture(event.pointerId); // 拖曳離開畫布時仍持續接收事件
  }); // 結束按下事件監聽
  renderer.domElement.addEventListener("pointermove", (event) => { // 監聽滑鼠移動以控制視角
    if (pointerIsDown) { // 左鍵按住時允許水平旋轉攝影機
      const deltaX = event.clientX - pointerStartX; // 計算左鍵拖曳水平距離
      const deltaY = event.clientY - pointerStartY; // 計算左鍵拖曳垂直距離
      if (Math.abs(deltaX) + Math.abs(deltaY) > 3) pointerDragged = true; // 超過點擊閾值後標記為攝影機拖曳
      if (pointerDragged) { // 只有實際拖曳時才調整攝影機角度
        cameraYaw -= deltaX * 0.008; // 根據水平拖曳調整攝影機環繞角
        cameraElevation = THREE.MathUtils.clamp(cameraElevation - deltaY * 0.12, 15, 60); // 根據垂直拖曳調整俯視角度
        updateCamera(); // 套用拖曳後的攝影機角度
      } // 結束拖曳角度更新
      pointerStartX = event.clientX; // 更新下一次拖曳計算的起點
      pointerStartY = event.clientY; // 更新下一次拖曳計算的垂直起點
    } // 結束左鍵旋轉處理
  }); // 結束移動事件監聽
  renderer.domElement.addEventListener("pointerup", (event) => { // 監聽滑鼠放開
    if (pointerIsDown && !pointerDragged) handleSceneClick(event); // 未拖曳時將操作視為點擊
    pointerIsDown = false; // 停止攝影機水平旋轉
  }); // 結束放開事件監聽
  renderer.domElement.addEventListener("pointercancel", () => { // 監聽被中斷的拖曳操作
    pointerIsDown = false; // 清除左鍵拖曳狀態
  }); // 結束拖曳中斷處理
} // 結束攝影機控制設定
function updateCamera(deltaSeconds) { // 根據縮放、角度與玩家位置更新透視攝影機
  if (!camera) return; // 場景尚未初始化時不更新攝影機
  if (player && cameraFocus && deltaSeconds > 0) { // 每個主迴圈影格平滑追蹤玩家
    const followBlend = 1 - Math.exp(-4.5 * deltaSeconds); // 計算與影格時間無關的平滑追蹤比例
    cameraFocus.x = THREE.MathUtils.lerp(cameraFocus.x, player.position.x, followBlend); // 平滑追蹤玩家水平座標
    cameraFocus.z = THREE.MathUtils.lerp(cameraFocus.z, player.position.z, followBlend); // 平滑追蹤玩家深度座標
  } // 結束攝影機平滑跟隨
  const elevationRadians = THREE.MathUtils.degToRad(cameraElevation); // 將俯仰角轉換為弧度
  const horizontalDistance = viewSize * Math.cos(elevationRadians); // 計算攝影機的水平距離
  camera.position.set(cameraFocus.x + horizontalDistance * Math.sin(cameraYaw), cameraFocus.y + viewSize * Math.sin(elevationRadians), cameraFocus.z + horizontalDistance * Math.cos(cameraYaw)); // 設定跟隨玩家的斜俯視攝影機位置
  camera.lookAt(cameraFocus); // 讓攝影機朝向平滑跟隨焦點
  camera.updateProjectionMatrix(); // 更新透視投影矩陣
} // 結束攝影機更新
function updateScene(deltaSeconds) { // 更新場景動畫並繪製畫面
  if (!renderer || !scene) return; // 場景尚未建立時略過更新
  const safeDelta = Math.min(deltaSeconds || 0, 0.05); // 限制單影格時間避免動畫突然跳動
  clockSeconds += safeDelta; // 累計場景動畫時間
  updateMovers(safeDelta); // 更新行人與腳踏車位置
  updatePlayer(safeDelta); // 更新玩家移動、步態與集章進度
  updateRemoteActors(safeDelta); // 平滑更新其他玩家位置與動畫
  updateCamera(safeDelta); // 以平滑方式跟隨玩家
  renderer.render(scene, camera); // 繪製目前的 3D 場景
} // 結束場景更新
function resizeScene(width, height) { // 依視窗尺寸調整攝影機與 3D 畫布
  if (!renderer || !camera) return; // 場景尚未初始化時略過調整
  camera.aspect = width / Math.max(height, 1); // 更新攝影機的畫面長寬比例
  camera.updateProjectionMatrix(); // 更新透視投影矩陣
  renderer.setSize(width, height); // 更新 3D 畫布尺寸
  updateCamera(); // 重新套用攝影機位置
} // 結束畫面尺寸調整
function drawOverlay(p) { // 以 p5.js 實例繪製集章介面與操作提示
  const overlay = getSceneOverlayState(); // 取得集章、角色與暱稱的畫面座標
  window.stampLabelHitBoxes = []; // 重設本影格的集章標籤點擊範圍
  quizAnswerHitBoxes = []; // 重設本影格的考題答案點擊範圍
  p.push(); // 暫存 p5 繪圖狀態
  p.rectMode(p.CORNER); // 使用左上角座標繪製介面卡片
  p.textFont("sans-serif"); // 使用系統無襯線字型
  p.noStroke(); // 關閉介面卡片外框
  p.fill(17, 48, 58, 226); // 設定深青色半透明面板
  p.rect(22, 20, 310, 178, 17); // 繪製左上角集章進度面板
  p.fill(244, 250, 248); // 設定主標題的淺色文字
  p.textFont("sans-serif"); // 使用系統無襯線字型
  p.textSize(16); // 設定集章面板標題大小
  p.textStyle(p.BOLD); // 將主標題設定為粗體
  p.text("漂浮花園集章地圖", 40, 47); // 顯示地圖與集章標題
  p.fill(255, 224, 144); // 設定集章進度文字顏色
  p.textSize(13); // 設定集章數量字級
  p.text("集章進度", 40, 75); // 顯示集章進度標籤
  p.text(overlay.completed + " / " + overlay.stamps.length, 292, 75); // 顯示已完成的集章數量
  p.fill(255, 255, 255, 56); // 設定進度條底色
  p.rect(40, 87, 270, 8, 4); // 繪製集章進度條底框
  p.fill(105, 213, 163); // 設定進度條完成顏色
  p.rect(40, 87, 270 * overlay.completed / overlay.stamps.length, 8, 4); // 繪製目前完成的進度
  p.fill(208, 235, 231); // 設定操作提示的柔和色彩
  p.textSize(11); // 設定操作提示字級
  p.textStyle(p.NORMAL); // 將副標題設定為一般字重
  p.text("點白色標籤前往景點，走進橘圈回答數學題", 40, 119); // 顯示集章與答題方式
  p.text("方向鍵移動・滾輪縮放・按住左鍵拖曳調視角", 40, 141); // 顯示移動與攝影機操作方式
  overlay.stamps.forEach((stamp, index) => { // 逐一繪製五個地點的答題進度符號
    const markerX = 64 + index * 52; // 計算每個進度符號的水平位置
    p.fill(stamp.answerState === "correct" ? "#70d7a2" : stamp.answerState === "wrong" ? "#ff8b82" : "#c2d7d4"); // 依答題狀態設定進度符號顏色
    p.textSize(16); // 設定答題進度符號大小
    p.textStyle(p.BOLD); // 將答題進度符號設為粗體
    p.textAlign(p.CENTER, p.CENTER); // 將答題進度符號置中
    p.text(stamp.answerState === "correct" ? "✓" : stamp.answerState === "wrong" ? "✗" : String(index + 1), markerX, 165); // 顯示答對勾號、答錯叉號或題目編號
  }); // 結束答題進度符號繪製
  overlay.stamps.forEach((stamp) => { // 逐一繪製 p5.js 集章膠囊標籤
    if (!stamp.screen.visible || stamp.screen.x < -90 || stamp.screen.x > p.width + 90 || stamp.screen.y < -50 || stamp.screen.y > p.height + 40) return; // 略過畫面外的集章標籤
    const labelText = stamp.number + "  " + stamp.name; // 組合集章編號與景點名稱
    p.textSize(12); // 設定膠囊標籤文字大小
    p.textStyle(p.BOLD); // 將景點標籤文字設定為粗體
    const labelWidth = p.textWidth(labelText) + 24; // 依文字長度計算膠囊標籤寬度
    const labelHeight = 28; // 設定膠囊標籤高度
    const horizontalNudge = stamp.index === 3 ? 68 : stamp.index === 2 ? -80 : stamp.index === 1 ? 18 : 0; // 分開相鄰的集章標籤與玩家名牌
    const verticalNudge = stamp.index === 0 ? 20 : 0; // 將入口標籤移離左上角進度面板
    const labelX = p.constrain(stamp.screen.x + horizontalNudge - labelWidth / 2, 8, p.width - labelWidth - 8); // 避免標籤超出畫面左右邊界
    const labelY = p.constrain(stamp.screen.y - 42 + verticalNudge, 8, p.height - labelHeight - 8); // 避免標籤超出畫面上下邊界
    p.fill(255, 255, 255, 244); // 設定白色膠囊標籤底色
    p.stroke(stamp.collected ? "#f29b38" : "#ffffff"); // 依集章狀態設定標籤外框
    p.strokeWeight(1.5); // 設定標籤外框粗細
    p.rect(labelX, labelY, labelWidth, labelHeight, 15); // 繪製白色圓角膠囊標籤
    p.noStroke(); // 關閉標籤文字外框
    p.fill(stamp.collected ? "#318760" : "#365b63"); // 依集章狀態設定標籤文字顏色
    p.textAlign(p.CENTER, p.CENTER); // 將標籤文字置中
    p.text(labelText, labelX + labelWidth / 2, labelY + labelHeight / 2 + 0.5); // 繪製編號與景點名稱
    window.stampLabelHitBoxes.push({ x: labelX, y: labelY, width: labelWidth, height: labelHeight, index: stamp.index }); // 記錄標籤點擊範圍
  }); // 結束集章標籤繪製
  if (overlay.player.visible && overlay.nickname) { // 玩家暱稱有內容且角色可見時繪製名牌
    p.textSize(12); // 設定玩家名牌字級
    p.textStyle(p.BOLD); // 將玩家暱稱設定為粗體
    const nameWidth = p.textWidth(overlay.nickname) + 22; // 依暱稱長度計算名牌寬度
    const nameX = p.constrain(overlay.player.x - nameWidth / 2, 6, p.width - nameWidth - 6); // 避免玩家名牌超出畫面邊界
    const nameY = p.constrain(overlay.player.y - 24, 6, p.height - 28); // 將玩家名牌放在頭部上方
    p.noStroke(); // 關閉玩家名牌外框
    p.fill(49, 88, 123, 232); // 設定玩家名牌的深藍底色
    p.rect(nameX, nameY, nameWidth, 24, 12); // 繪製玩家暱稱膠囊
    p.fill(255); // 設定玩家暱稱為白色
    p.textAlign(p.CENTER, p.CENTER); // 將玩家暱稱置中
    p.text(overlay.nickname, nameX + nameWidth / 2, nameY + 12); // 顯示玩家暱稱
  } // 結束玩家暱稱繪製
  overlay.remotePlayers.forEach((remote) => { // 逐一繪製其他玩家的暱稱標籤
    if (!remote.screen.visible || !remote.nickname) return; // 略過畫面外或沒有暱稱的遠端玩家
    const nameWidth = p.textWidth(remote.nickname) + 22; // 依遠端暱稱計算標籤寬度
    const nameX = p.constrain(remote.screen.x - nameWidth / 2, 6, p.width - nameWidth - 6); // 避免遠端暱稱超出畫面
    const nameY = p.constrain(remote.screen.y - 24, 6, p.height - 28); // 將遠端暱稱放在角色頭頂
    p.noStroke(); // 關閉遠端玩家名牌外框
    p.fill(remote.finished ? "#318760" : "#596b84", 232); // 依遠端玩家完成狀態設定名牌底色
    p.rect(nameX, nameY, nameWidth, 24, 12); // 繪製遠端玩家暱稱膠囊
    p.fill(255); // 將遠端玩家暱稱設為白色
    p.textAlign(p.CENTER, p.CENTER); // 將遠端玩家暱稱置中
    p.text(remote.nickname, nameX + nameWidth / 2, nameY + 12); // 顯示遠端玩家暱稱
  }); // 結束遠端玩家暱稱繪製
  if (overlay.activeQuiz) { // 抵達集章點時顯示該地點的數學選擇題
    const compactLayout = p.width < 620; // 判斷是否需要窄螢幕考題排版
    const infoWidth = compactLayout ? p.width - 32 : Math.min(440, p.width - 324); // 為角色設定面板保留空間
    const infoX = compactLayout ? 16 : p.width - infoWidth - 20; // 將考題卡放在右下角或窄畫面左側
    const infoY = compactLayout ? 190 : p.height - 210; // 將窄畫面考題放在設定面板上方
    p.noStroke(); // 關閉考題卡外框
    p.fill(255, 255, 255, 246); // 設定考題卡白色底
    p.rect(infoX, infoY, infoWidth, 190, 16); // 繪製數學考題卡
    p.fill("#318760"); // 設定考題標題為花園綠
    p.textSize(13); // 設定考題標題字級
    p.textStyle(p.BOLD); // 將考題標題設定為粗體
    p.textAlign(p.LEFT, p.CENTER); // 將考題標題靠左
    p.text(overlay.activeQuiz.number + "  " + overlay.activeQuiz.name + "｜數學選擇題", infoX + 16, infoY + 22); // 顯示地點名稱與考題類型
    p.fill("#365b63"); // 設定題目文字顏色
    p.textSize(14); // 設定題目文字大小
    p.text(overlay.activeQuiz.question, infoX + 16, infoY + 48); // 顯示目前地點的數學問題
    if (!overlay.activeQuiz.collected) { // 未答對時顯示四個可選答案
      const buttonWidth = (infoWidth - 48) / 2; // 計算兩欄答案按鈕寬度
      overlay.activeQuiz.options.forEach((option, index) => { // 逐一繪製四個選項按鈕
        const buttonX = infoX + 16 + (index % 2) * (buttonWidth + 16); // 計算答案按鈕水平位置
        const buttonY = infoY + 64 + Math.floor(index / 2) * 38; // 計算答案按鈕垂直位置
        p.fill("#edf6f2"); // 設定答案按鈕底色
        p.rect(buttonX, buttonY, buttonWidth, 32, 9); // 繪製圓角答案按鈕
        p.fill("#365b63"); // 設定答案按鈕文字顏色
        p.textSize(12); // 設定答案選項字級
        p.textStyle(p.NORMAL); // 將答案選項設為一般字重
        p.textAlign(p.CENTER, p.CENTER); // 將答案選項置中
        p.text(String.fromCharCode(65 + index) + ". " + option, buttonX + buttonWidth / 2, buttonY + 16); // 顯示選項代號與內容
        quizAnswerHitBoxes.push({ x: buttonX, y: buttonY, width: buttonWidth, height: 32, stampIndex: overlay.activeQuiz.number - 1, optionIndex: index }); // 記錄答案按鈕點擊範圍
      }); // 結束四個答案選項繪製
    } // 結束答案選項顯示
    p.fill("#42646b"); // 設定地點說明文字顏色
    p.textSize(10); // 設定地點說明字級
    p.textStyle(p.NORMAL); // 將地點說明設為一般字重
    p.text(overlay.activeQuiz.description, infoX + 16, infoY + 151, infoWidth - 32, 16); // 保留目前集章地點的說明
    p.textSize(12); // 設定答題回饋字級
    p.textStyle(p.BOLD); // 將答題回饋設為粗體
    if (overlay.activeQuiz.answerState === "wrong") { // 答錯時顯示叉號並允許再次作答
      p.fill("#d64c4c"); // 設定錯誤回饋為紅色
      p.text("✗ 答錯了，請再試一次", infoX + 16, infoY + 174); // 顯示答錯訊息
    } else if (overlay.activeQuiz.answerState === "correct") { // 答對時顯示完成回饋
      p.fill("#318760"); // 設定正確回饋為綠色
      p.text("✓ 答對了！橘色集章已完成", infoX + 16, infoY + 132); // 顯示答對訊息
    } // 結束答題回饋顯示
  } else if (overlay.selected) { // 前往集章點時在畫面下方顯示地點介紹
    const compactLayout = p.width < 620; // 判斷是否需要窄螢幕說明卡排版
    const infoWidth = compactLayout ? p.width - 32 : Math.min(380, p.width - 324); // 為角色設定面板保留空間
    const infoX = compactLayout ? 16 : p.width - infoWidth - 20; // 將說明卡放在右下角或窄畫面左側
    const infoY = compactLayout ? p.height - 300 : p.height - 84; // 避免說明卡覆蓋窄畫面的設定面板
    p.noStroke(); // 關閉地點說明卡外框
    p.fill(255, 255, 255, 238); // 設定地點說明卡白色底
    p.rect(infoX, infoY, infoWidth, 72, 15); // 繪製地點說明卡
    p.fill("#318760"); // 設定景點名稱為花園綠
    p.textSize(13); // 設定景點名稱字級
    p.textStyle(p.BOLD); // 將景點名稱設定為粗體
    p.textAlign(p.LEFT, p.CENTER); // 將地點說明文字靠左
    p.text(overlay.selected.number + "  " + overlay.selected.name, infoX + 16, infoY + 19); // 顯示景點編號與名稱
    p.fill("#42646b"); // 設定景點描述文字顏色
    p.textSize(11); // 設定景點描述字級
    p.textStyle(p.NORMAL); // 將景點描述設定為一般字重
    p.text(overlay.selected.description, infoX + 16, infoY + 40, infoWidth - 32, 27); // 顯示目前景點的說明
  } // 結束景點說明卡繪製
  if (overlay.completed === overlay.stamps.length) { // 五個景點全數蓋章後顯示完成訊息
    const compactMessage = p.width < 580; // 判斷完成訊息是否需要窄螢幕置中
    const messageWidth = compactMessage ? p.width - 32 : Math.min(380, p.width - 356); // 為左上角進度面板預留空間
    const messageX = compactMessage ? (p.width - messageWidth) / 2 : p.width - messageWidth - 20; // 將完成訊息放在右上角或窄畫面中央
    const messageY = compactMessage ? p.height * 0.34 : 22; // 避免完成訊息遮住地圖與左上角面板
    p.noStroke(); // 關閉完成訊息卡外框
    p.fill(25, 86, 69, 238); // 設定完成訊息深綠底色
    p.rect(messageX, messageY, messageWidth, 72, 20); // 繪製集章完成提示卡
    p.fill(255); // 設定完成訊息為白色
    p.textSize(19); // 設定完成標題字級
    p.textStyle(p.BOLD); // 將完成標題設定為粗體
    p.textAlign(p.CENTER, p.CENTER); // 將完成訊息置中
    p.text("五題全部答對！", messageX + messageWidth / 2, messageY + 27); // 顯示五題全數答對的完成標題
    p.textSize(12); // 設定完成副標題字級
    p.textStyle(p.NORMAL); // 將完成副標題設定為一般字重
    p.text("漂浮花園探險完成，謝謝你的到訪。", messageX + messageWidth / 2, messageY + 51); // 顯示旅程完成訊息
  } // 結束集章完成訊息
  if (overlay.rank.length > 0 && p.width >= 620) { // 有玩家完成時在右上角顯示即時排行榜
    const rankRows = overlay.rank.slice(0, 5); // 最多顯示前五名完成玩家
    const rankWidth = 250; // 設定排行榜卡片寬度
    const rankHeight = 42 + rankRows.length * 24; // 依排行榜筆數計算卡片高度
    const rankX = p.width - rankWidth - 20; // 將排行榜卡片靠齊右側
    p.noStroke(); // 關閉排行榜卡片外框
    p.fill(17, 48, 58, 226); // 設定排行榜深青色半透明底
    p.rect(rankX, 20, rankWidth, rankHeight, 15); // 繪製排行榜卡片
    p.fill(255, 224, 144); // 設定排行榜標題顏色
    p.textSize(14); // 設定排行榜標題字級
    p.textStyle(p.BOLD); // 將排行榜標題設為粗體
    p.textAlign(p.LEFT, p.CENTER); // 將排行榜內容靠左
    p.text("多人完成排行榜", rankX + 16, 40); // 顯示排行榜標題
    rankRows.forEach((entry, index) => { // 逐一繪製完成玩家名次
      p.fill(244, 250, 248); // 設定排行榜玩家文字顏色
      p.textSize(11); // 設定排行榜玩家字級
      p.textStyle(p.NORMAL); // 將排行榜玩家文字設為一般字重
      p.text(index + 1 + ". " + entry.nickname + "  " + (entry.elapsedMs / 1000).toFixed(1) + " 秒", rankX + 16, 62 + index * 24); // 顯示名次、暱稱與伺服器計算用時
    }); // 結束排行榜玩家繪製
  } // 結束多人排行榜繪製
  p.pop(); // 還原 p5 繪圖狀態
} // 結束操作介面繪製
