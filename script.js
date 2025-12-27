/**
 * 光学模拟核心逻辑
 */

// Canvas 和上下文
const canvas = document.getElementById('opticsCanvas');
const ctx = canvas.getContext('2d');

// DOM 元素
const els = {
    lensType: document.querySelectorAll('input[name="lensType"]'),
    focalLength: document.getElementById('focalLength'),
    objectDistance: document.getElementById('objectDistance'),
    objectHeight: document.getElementById('objectHeight'),
    // 数值显示
    focalLengthVal: document.getElementById('focalLengthVal'),
    objectDistanceVal: document.getElementById('objectDistanceVal'),
    objectHeightVal: document.getElementById('objectHeightVal'),
    // 结果显示
    imageDistanceResult: document.getElementById('imageDistanceResult'),
    magnificationResult: document.getElementById('magnificationResult'),
    imageNatureResult: document.getElementById('imageNatureResult'),
    tipsContent: document.getElementById('tipsContent')
};

// 状态变量
const state = {
    type: 'convex', // 'convex' (凸) 或 'concave' (凹)
    f: 100,         // 焦距
    u: 200,         // 物距
    h: 60,          // 物体高度
    canvasWidth: 0,
    canvasHeight: 0,
    axisY: 0,       // 光轴 Y 坐标
    centerX: 0      // 透镜中心 X 坐标
};

// 初始化
function init() {
    resizeCanvas();
    window.addEventListener('resize', () => {
        resizeCanvas();
        draw();
    });

    // 绑定事件监听
    els.lensType.forEach(radio => {
        radio.addEventListener('change', (e) => {
            state.type = e.target.value;
            updateSimulation();
        });
    });

    [els.focalLength, els.objectDistance, els.objectHeight].forEach(input => {
        input.addEventListener('input', updateStateFromDOM);
    });

    updateStateFromDOM(); // 初始读取
}

function resizeCanvas() {
    const container = canvas.parentElement;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    state.canvasWidth = canvas.width;
    state.canvasHeight = canvas.height;
    state.axisY = canvas.height / 2;
    state.centerX = canvas.width / 2;
}

function updateStateFromDOM() {
    state.f = parseInt(els.focalLength.value);
    state.u = parseInt(els.objectDistance.value);
    state.h = parseInt(els.objectHeight.value);

    // 更新显示的数值
    els.focalLengthVal.textContent = state.f;
    els.objectDistanceVal.textContent = state.u;
    els.objectHeightVal.textContent = state.h;

    updateSimulation();
}

function updateSimulation() {
    const results = calculateOptics();
    updateUIResults(results);
    draw(results);
}

/**
 * 光学计算
 * 符号约定：
 * f: 凸透镜为正，凹透镜为负
 * u: 实物为正 (通常都是正)
 * v: 实像为正，虚像为负
 * m: 负为倒立，正为正立
 */
function calculateOptics() {
    const f = state.type === 'convex' ? state.f : -state.f;
    const u = state.u;
    
    // 1/v = 1/f - 1/u => v = (f * u) / (u - f)
    let v = Infinity;
    if (u !== f) {
        v = (f * u) / (u - f);
    }

    // 放大率 m = -v / u (或者 m = v/u，取决于坐标系定义，这里用 h_i / h_o = v / u 的几何关系推导)
    // 按照标准公式: m = -v/u (符号法)。如果是凸透镜成实像(v>0)，m<0 (倒立)。
    // 这里为了方便绘图计算高度，我们单独计算 abs 放大率和方向
    
    const m = (v === Infinity) ? Infinity : -v / u;
    const imageHeight = state.h * m;

    return {
        v: v,
        m: m,
        imageHeight: imageHeight,
        f_signed: f
    };
}

function updateUIResults(res) {
    if (Math.abs(res.v) > 10000 || res.v === Infinity) {
        els.imageDistanceResult.textContent = "无穷远";
        els.magnificationResult.textContent = "无穷大";
        els.imageNatureResult.textContent = "不成像 (平行光)";
        els.tipsContent.textContent = "当物体位于焦点上时，折射光线平行射出，不能成像。";
        return;
    }

    els.imageDistanceResult.textContent = Math.abs(res.v).toFixed(1) + " mm";
    els.magnificationResult.textContent = Math.abs(res.m).toFixed(2) + "x";

    let nature = [];
    // 虚实
    nature.push(res.v > 0 ? "实像" : "虚像");
    // 正倒
    nature.push(res.m > 0 ? "正立" : "倒立");
    // 大小
    const absM = Math.abs(res.m);
    if (Math.abs(absM - 1) < 0.01) nature.push("等大");
    else nature.push(absM > 1 ? "放大" : "缩小");

    els.imageNatureResult.textContent = nature.join("、");

    // 生成教学提示
    let tip = "";
    if (state.type === 'convex') {
        if (state.u > 2 * state.f) tip = "物距 u > 2f：成倒立、缩小的实像。应用：照相机。";
        else if (state.u === 2 * state.f) tip = "物距 u = 2f：成倒立、等大的实像。测焦距。";
        else if (state.u > state.f) tip = "物距 f < u < 2f：成倒立、放大的实像。应用：投影仪。";
        else if (state.u === state.f) tip = "物距 u = f：不成像。光线平行。";
        else tip = "物距 u < f：成正立、放大的虚像。应用：放大镜。";
    } else {
        tip = "凹透镜：始终成正立、缩小的虚像。应用：近视眼镜。";
    }
    els.tipsContent.textContent = tip;
}

/**
 * 绘图逻辑
 */
function draw(res) {
    if (!res) res = calculateOptics();

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // 绘制网格背景 (可选)
    drawGrid();

    // 坐标系转换：中心点为原点 (state.centerX, state.axisY)
    // 向右为 X 正，向上为 Y 正 (注意 Canvas Y 轴是向下的，所以绘制时 Y 要取反)
    
    // 1. 绘制主光轴
    ctx.beginPath();
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]); // 虚线表示光轴
    ctx.moveTo(0, state.axisY);
    ctx.lineTo(canvas.width, state.axisY);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. 绘制透镜
    drawLens();

    // 3. 绘制焦点
    drawFocalPoints();

    // 4. 绘制物体
    // 物体位置 x = -u
    // 比例尺：为了让物体和像都能显示，我们需要动态计算缩放比例
    // 简单的做法是：固定 1px = 1mm，如果超出范围再考虑缩放。
    // 这里为了演示效果，假设 1个单位 = 0.5px 或者自适应。
    // 为了简单起见，我们设定一个 scale 因子。
    // 考虑到 u 最大 500mm, canvas 宽约 800-1000px, 1px=1mm 基本够用，可以适当缩小。
    const scale = 0.8; 

    const objX = state.centerX - state.u * scale;
    // Canvas Y 轴向下，物体向上为正，所以 y = axisY - h
    const objYTop = state.axisY - state.h * scale;

    drawArrow(objX, state.axisY, objX, objYTop, '#e74c3c', '物体');

    // 5. 绘制像
    if (Math.abs(res.v) < 10000 && res.v !== Infinity) {
        const imgX = state.centerX + res.v * scale;
        const imgYTop = state.axisY - res.imageHeight * scale;
        
        // 虚像用虚线箭头
        const isVirtual = res.v < 0;
        drawArrow(imgX, state.axisY, imgX, imgYTop, '#2980b9', '像', isVirtual);
        
        // 6. 绘制光线
        drawLightRays(objX, objYTop, imgX, imgYTop, res.v, scale, isVirtual);
    } else {
        // 平行光情况
        drawParallelRays(objX, objYTop, scale);
    }
}

function drawGrid() {
    ctx.strokeStyle = '#f0f0f0';
    ctx.lineWidth = 0.5;
    const step = 20;
    
    ctx.beginPath();
    for (let x = 0; x < canvas.width; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
    }
    for (let y = 0; y < canvas.height; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
    }
    ctx.stroke();
}

function drawLens() {
    ctx.beginPath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#2c3e50';
    
    // 绘制透镜垂直线
    ctx.moveTo(state.centerX, 20);
    ctx.lineTo(state.centerX, canvas.height - 20);
    ctx.stroke();

    // 绘制透镜符号 (凸透镜：两端箭头向外；凹透镜：两端箭头向内 V 形)
    const topY = 20;
    const bottomY = canvas.height - 20;
    const arrowSize = 10;

    ctx.beginPath();
    if (state.type === 'convex') {
        // 顶部箭头 (^)
        ctx.moveTo(state.centerX - arrowSize, topY + arrowSize);
        ctx.lineTo(state.centerX, topY);
        ctx.lineTo(state.centerX + arrowSize, topY + arrowSize);
        // 底部箭头 (v)
        ctx.moveTo(state.centerX - arrowSize, bottomY - arrowSize);
        ctx.lineTo(state.centerX, bottomY);
        ctx.lineTo(state.centerX + arrowSize, bottomY - arrowSize);
    } else {
        // 顶部 V
        ctx.moveTo(state.centerX - arrowSize, topY);
        ctx.lineTo(state.centerX, topY + arrowSize);
        ctx.lineTo(state.centerX + arrowSize, topY);
        // 底部 ^
        ctx.moveTo(state.centerX - arrowSize, bottomY);
        ctx.lineTo(state.centerX, bottomY - arrowSize);
        ctx.lineTo(state.centerX + arrowSize, bottomY);
    }
    ctx.stroke();
}

function drawFocalPoints() {
    const scale = 0.8;
    const fDist = state.f * scale;
    const y = state.axisY;
    const radius = 3;

    ctx.fillStyle = '#333';
    ctx.font = '12px Arial';
    
    // 左焦点
    ctx.beginPath();
    ctx.arc(state.centerX - fDist, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText('F', state.centerX - fDist - 5, y + 15);

    // 右焦点
    ctx.beginPath();
    ctx.arc(state.centerX + fDist, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText('F', state.centerX + fDist - 5, y + 15);
    
    // 2F点 (可选，辅助理解)
    ctx.beginPath();
    ctx.arc(state.centerX - 2*fDist, y, radius*0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText('2F', state.centerX - 2*fDist - 8, y + 15);
}

function drawArrow(fromX, fromY, toX, toY, color, text, dashed = false) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    if (dashed) ctx.setLineDash([5, 3]);
    else ctx.setLineDash([]);

    ctx.moveTo(fromX, fromY);
    ctx.lineTo(toX, toY);
    ctx.stroke();

    // 箭头头部
    const headLen = 10;
    const angle = Math.atan2(toY - fromY, toX - fromX);
    ctx.setLineDash([]); // 箭头头总是实线
    ctx.beginPath();
    ctx.moveTo(toX, toY);
    ctx.lineTo(toX - headLen * Math.cos(angle - Math.PI / 6), toY - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(toX - headLen * Math.cos(angle + Math.PI / 6), toY - headLen * Math.sin(angle + Math.PI / 6));
    ctx.fill();

    // 标签
    ctx.font = '14px Arial';
    ctx.fillText(text, toX - 15, toY - 5);
}

function drawLightRays(objX, objY, imgX, imgY, v, scale, isVirtual) {
    ctx.strokeStyle = '#f39c12'; // 光线颜色
    ctx.lineWidth = 1.5;
    
    const lensX = state.centerX;
    const axisY = state.axisY;
    const fDist = state.f * scale;
    // 焦点位置
    // 凸透镜：平行光过右焦点 (lensX + fDist)
    // 凹透镜：平行光反向延长过左焦点 (lensX - fDist)
    
    // 1. 平行于主光轴的光线
    // 入射：物体 -> 透镜垂直轴
    ctx.beginPath();
    ctx.setLineDash([]);
    ctx.moveTo(objX, objY);
    ctx.lineTo(lensX, objY);
    ctx.stroke();

    // 折射/出射
    // 如果是实像，光线会聚到像点。如果是虚像，折射光线反向延长线过像点。
    // 对于绘制来说，直接连线 (lensX, objY) -> 像点 即可确定方向
    // 但我们需要画出实际光线（向右延伸）和虚像的延长线（向左延伸）
    
    // 计算出射光线的斜率
    // 实际上，无论实像虚像，出射光线(或其反向延长线)都经过像点(imgX, imgY)
    // 且出射点在 (lensX, objY)
    drawRayLine(lensX, objY, imgX, imgY, true);

    // 2. 过光心的光线
    // 传播方向不变：从物体直接连到像
    // 入射部分
    ctx.beginPath();
    ctx.moveTo(objX, objY);
    ctx.lineTo(lensX, axisY);
    ctx.stroke();
    // 出射部分
    drawRayLine(lensX, axisY, imgX, imgY, true);

    // 3. 过焦点(或延长线过焦点)的光线 -> 折射后平行
    // 这种光线稍微复杂一点，我们用前两条就足够确定位置了。
    // 为了完整性可以画：
    // 入射点 (objX, objY) -> 透镜上某点 (lensX, imgY)
    // 这条光线在凸透镜中是：过左焦点 -> 透镜 -> 平行
    // 在凹透镜中是：延长线过右焦点 -> 透镜 -> 平行
    
    // 入射
    ctx.beginPath();
    ctx.moveTo(objX, objY);
    ctx.lineTo(lensX, imgY);
    ctx.stroke();
    
    // 出射 (平行)
    drawRayLine(lensX, imgY, lensX + 1000, imgY, false); // 平行向右
    
    // 如果是虚像，需要画反向延长线到像点
    if (isVirtual) {
        ctx.setLineDash([5, 3]);
        ctx.strokeStyle = '#f39c12';
        ctx.globalAlpha = 0.5;
        
        // 光线1的反向延长线
        ctx.beginPath();
        ctx.moveTo(imgX, imgY);
        ctx.lineTo(lensX, objY);
        ctx.stroke();
        
        // 光线3的反向延长线 (平行线的反向)
        ctx.beginPath();
        ctx.moveTo(imgX, imgY);
        ctx.lineTo(lensX, imgY);
        ctx.stroke();

        ctx.globalAlpha = 1.0;
        ctx.setLineDash([]);
    }
}

// 辅助函数：绘制光线及其延长线
// p1: 起点 (透镜上), p2: 目标点 (像点或方向点)
// extend: 是否向右无限延伸
function drawRayLine(x1, y1, x2, y2, extend) {
    const slope = (y2 - y1) / (x2 - x1);
    
    ctx.beginPath();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#f39c12';
    
    // 实际光线总是向右传播 (x > lensX)
    // 如果像在左边(虚像)，p2.x < p1.x，此时斜率计算正确，我们需要画 x > x1 的部分
    // 如果像在右边(实像)，p2.x > p1.x，直接画
    
    ctx.moveTo(x1, y1);
    
    const endX = canvas.width;
    const endY = y1 + slope * (endX - x1);
    
    ctx.lineTo(endX, endY);
    ctx.stroke();
}

function drawParallelRays(objX, objY, scale) {
    // 当不成像时 (u=f)，绘制平行光
    const lensX = state.centerX;
    const axisY = state.axisY;
    const fDist = state.f * scale;

    ctx.strokeStyle = '#f39c12';
    ctx.lineWidth = 1.5;

    // 1. 平行光线 -> 过焦点
    ctx.beginPath();
    ctx.moveTo(objX, objY);
    ctx.lineTo(lensX, objY);
    ctx.lineTo(canvas.width, objY + (objY - axisY) / fDist * (canvas.width - lensX)); // 粗略模拟
    // 实际上应该是过右焦点 (lensX + fDist, axisY)
    // 斜率 k = (axisY - objY) / fDist
    const k1 = (axisY - objY) / fDist;
    const endY1 = objY + k1 * (canvas.width - lensX);
    
    ctx.beginPath();
    ctx.moveTo(objX, objY);
    ctx.lineTo(lensX, objY);
    ctx.lineTo(canvas.width, endY1);
    ctx.stroke();

    // 2. 过光心 -> 不变
    const k2 = (axisY - objY) / (lensX - objX); // 也就是 objY / u
    const endY2 = axisY + k2 * (canvas.width - lensX);
    ctx.beginPath();
    ctx.moveTo(objX, objY);
    ctx.lineTo(lensX, axisY);
    ctx.lineTo(canvas.width, endY2);
    ctx.stroke();
    
    // 此时两条线平行
}


// 启动
init();
