const gardenSketch = (p) => { // 以 p5.js 實例模式建立專案主迴圈
  p.setup = () => { // 建立 p5 畫布並初始化 3D 場景
    p.pixelDensity(1); // 降低高像素螢幕的繪圖負擔
    p.createCanvas(p.windowWidth, p.windowHeight); // 建立透明的 p5 介面畫布
    const overlay = p.canvas; // 取得目前 p5 實例的介面畫布
    overlay.style.position = "fixed"; // 固定介面圖層以覆蓋整個視窗
    overlay.style.left = "0"; // 將介面圖層貼齊視窗左側
    overlay.style.top = "0"; // 將介面圖層貼齊視窗上方
    overlay.style.zIndex = "2"; // 讓介面文字顯示於 3D 場景上方
    overlay.style.pointerEvents = "none"; // 讓滑鼠操作穿透介面圖層
    initializeScene(p); // 將 p5 實例傳入 Three.js 場景
  }; // 結束 p5 初始化程序
  p.draw = () => { // 由 p5.js 主迴圈逐影格更新場景
    p.clear(); // 保持 p5 介面畫布透明
    updateScene(p.deltaTime * 0.001); // 以 p5 影格時間更新動畫與玩家
    drawOverlay(p); // 使用此 p5 實例繪製集章標籤與 HUD
  }; // 結束 p5 主迴圈
  p.windowResized = () => { // 視窗尺寸改變時同步調整畫布
    p.resizeCanvas(p.windowWidth, p.windowHeight); // 更新 p5 介面畫布尺寸
    resizeScene(p.width, p.height); // 更新 Three.js 攝影機與畫布尺寸
  }; // 結束視窗尺寸同步程序
  p.keyPressed = () => { // 監聽方向鍵按下事件
    if (document.activeElement && document.activeElement.tagName === "INPUT") return; // 輸入欄位操作時保留方向鍵文字編輯
    return setPlayerKey(p.keyCode, true) ? false : undefined; // 將方向鍵交給玩家並阻止頁面捲動
  }; // 結束方向鍵按下處理
  p.keyReleased = () => { // 監聽方向鍵放開事件
    return setPlayerKey(p.keyCode, false) ? false : undefined; // 更新玩家方向鍵狀態
  }; // 結束方向鍵放開處理
}; // 結束 p5 實例草圖定義
new p5(gardenSketch); // 建立 p5.js 實例並啟動主迴圈
