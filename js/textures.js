/**
 * 3D 空間動態 CanvasTexture 全息螢幕與多維度儀表板繪製模組
 * 將楊梅高中近 30 天最新消息與統計數據即時繪製為高解析度 3D 材質紋理。
 */

import * as THREE from 'three';

const FONT_FAMILY = '"Noto Sans TC", "Microsoft JhengHei", "PingFang TC", system-ui, sans-serif';
const MONO_FONT = '"JetBrains Mono", "Consolas", monospace';

export const CATEGORY_COLORS = {
  '最新消息': { hex: '#22d3ee', rgb: '34, 211, 238', three: 0x22d3ee },
  '公告': { hex: '#f59e0b', rgb: '245, 158, 11', three: 0xf59e0b },
  '升學': { hex: '#a855f7', rgb: '168, 85, 247', three: 0xa855f7 },
  '榮譽榜': { hex: '#facc15', rgb: '250, 204, 21', three: 0xfacc15 },
  '通知': { hex: '#34d399', rgb: '52, 211, 153', three: 0x34d399 },
  '招生': { hex: '#fb7185', rgb: '251, 113, 133', three: 0xfb7185 },
  '其他': { hex: '#60a5fa', rgb: '96, 165, 250', three: 0x60a5fa }
};

export function getCategoryStyle(category, isPinned = false) {
  if (isPinned && category === '最新消息') {
    return { hex: '#fb923c', rgb: '251, 146, 60', three: 0xfb923c };
  }
  return CATEGORY_COLORS[category] || CATEGORY_COLORS['其他'];
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(ctx, text, maxWidth, maxLines) {
  const chars = Array.from(text || '');
  const lines = [];
  let current = '';

  for (let i = 0; i < chars.length; i++) {
    const test = current + chars[i];
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = chars[i];
      if (lines.length >= maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
        return lines;
      }
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawScanlines(ctx, w, h, step = 6, alpha = 0.055) {
  ctx.save();
  ctx.fillStyle = `rgba(148, 233, 255, ${alpha})`;
  for (let y = 0; y < h; y += step) {
    ctx.fillRect(0, y, w, 1);
  }
  ctx.restore();
}

function configureTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 繪製外環 24 座全息消息終端機的 3D 螢幕面板 (768 x 480)
 */
export function createTerminalScreenCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 480;
  const texture = configureTexture(canvas);
  return { canvas, texture };
}

export function updateTerminalScreenTexture(target, item, slotIndex, isSelected = false, isDimmed = false) {
  const { canvas, texture } = target;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  ctx.clearRect(0, 0, w, h);

  if (!item) {
    ctx.fillStyle = 'rgba(7, 17, 34, 0.88)';
    drawRoundedRect(ctx, 8, 8, w - 16, h - 16, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
    ctx.font = `600 28px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText('待命資訊艙 // STANDBY SLOT', w / 2, h / 2);
    texture.needsUpdate = true;
    return;
  }

  const style = getCategoryStyle(item.category, item.is_pinned);

  // 背景漸層玻璃基板
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, isSelected ? 'rgba(14, 38, 68, 0.96)' : 'rgba(6, 18, 37, 0.93)');
  bgGrad.addColorStop(1, isSelected ? 'rgba(8, 26, 52, 0.96)' : 'rgba(4, 12, 26, 0.95)');

  drawRoundedRect(ctx, 8, 8, w - 16, h - 16, 22);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  // 發光外框
  ctx.lineWidth = isSelected ? 6 : 3;
  ctx.strokeStyle = isSelected ? '#ffffff' : `rgba(${style.rgb}, ${isDimmed ? 0.22 : 0.78})`;
  ctx.stroke();

  // 頂部能量色帶
  ctx.save();
  drawRoundedRect(ctx, 18, 18, w - 36, 62, 14);
  const topGrad = ctx.createLinearGradient(18, 18, w - 36, 80);
  topGrad.addColorStop(0, `rgba(${style.rgb}, 0.35)`);
  topGrad.addColorStop(1, 'rgba(15, 23, 42, 0.5)');
  ctx.fillStyle = topGrad;
  ctx.fill();
  ctx.restore();

  // 艙位編號與類別膠囊
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `700 22px ${MONO_FONT}`;
  ctx.fillStyle = style.hex;
  ctx.fillText(`#${String(slotIndex + 1).padStart(2, '0')}`, 36, 49);

  // 類別標籤
  const badgeText = item.is_pinned ? `★ 置頂・${item.category}` : item.category;
  ctx.font = `700 22px ${FONT_FAMILY}`;
  const badgeW = ctx.measureText(badgeText).width + 28;
  drawRoundedRect(ctx, 108, 29, badgeW, 40, 10);
  ctx.fillStyle = `rgba(${style.rgb}, 0.26)`;
  ctx.fill();
  ctx.strokeStyle = style.hex;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(badgeText, 122, 50);

  // 發佈日期
  ctx.textAlign = 'right';
  ctx.font = `700 24px ${MONO_FONT}`;
  ctx.fillStyle = '#bae6fd';
  ctx.fillText(item.date, w - 36, 50);

  // 處室單位列
  ctx.textAlign = 'left';
  ctx.font = `600 23px ${FONT_FAMILY}`;
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText(`◈ 發佈單位：${item.unit}`, 36, 118);

  // 公告標題（最多 3 行大字，清晰銳利）
  ctx.font = `700 33px ${FONT_FAMILY}`;
  ctx.fillStyle = isDimmed ? 'rgba(226, 232, 240, 0.45)' : '#ffffff';
  const lines = wrapTextLines(ctx, item.title, w - 76, 3);
  lines.forEach((line, i) => {
    ctx.fillText(line, 38, 178 + i * 48);
  });

  // 底部分隔線
  ctx.strokeStyle = `rgba(${style.rgb}, 0.32)`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(36, h - 88);
  ctx.lineTo(w - 36, h - 88);
  ctx.stroke();

  // 點閱數與熱度條
  ctx.font = `600 22px ${FONT_FAMILY}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`點閱熱度`, 36, h - 50);

  const barX = 138;
  const barW = 210;
  drawRoundedRect(ctx, barX, h - 60, barW, 18, 9);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
  ctx.fill();

  const heatRatio = Math.min(1, Math.log10((item.clicks || 0) + 1) / 2.7);
  if (heatRatio > 0.03) {
    drawRoundedRect(ctx, barX, h - 60, Math.max(18, barW * heatRatio), 18, 9);
    ctx.fillStyle = style.hex;
    ctx.fill();
  }

  ctx.font = `700 23px ${MONO_FONT}`;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(`${item.clicks}`, barX + barW + 14, h - 49);

  // 右下附件與互動提示
  ctx.textAlign = 'right';
  ctx.font = `600 21px ${FONT_FAMILY}`;
  const attachCount = item.attachments ? item.attachments.length : 0;
  if (attachCount > 0) {
    ctx.fillStyle = '#fde047';
    ctx.fillText(`📎 附件 ${attachCount} 份  |  點擊詳情 ▸`, w - 36, h - 49);
  } else {
    ctx.fillStyle = style.hex;
    ctx.fillText(`點擊開啟公告詳情 ▸`, w - 36, h - 49);
  }

  drawScanlines(ctx, w, h);
  texture.needsUpdate = true;
}

/**
 * 中央懸浮巨型主全息投影幕 (1280 x 640)
 */
export function createMainHoloCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 640;
  const texture = configureTexture(canvas);
  return { canvas, texture };
}

export function updateMainHoloTexture(target, item, dataset) {
  const { canvas, texture } = target;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // 半透明深藍全息投影底板
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, 'rgba(6, 22, 46, 0.92)');
  grad.addColorStop(0.5, 'rgba(10, 32, 64, 0.90)');
  grad.addColorStop(1, 'rgba(5, 16, 35, 0.94)');
  drawRoundedRect(ctx, 12, 12, w - 24, h - 24, 28);
  ctx.fillStyle = grad;
  ctx.fill();

  const style = item ? getCategoryStyle(item.category, item.is_pinned) : CATEGORY_COLORS['最新消息'];
  ctx.lineWidth = 4;
  ctx.strokeStyle = `rgba(${style.rgb}, 0.85)`;
  ctx.stroke();

  // 四角科技準星裝飾
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 5;
  const cLen = 34;
  [
    [24, 24, 1, 1],
    [w - 24, 24, -1, 1],
    [24, h - 24, 1, -1],
    [w - 24, h - 24, -1, -1]
  ].forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * cLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * cLen, cy);
    ctx.stroke();
  });

  // 頂部標題列
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `700 24px ${MONO_FONT}`;
  ctx.fillStyle = style.hex;
  ctx.fillText('ORBITAL HOLO-DECK // 楊梅高中近 30 日即時公告主投影幕', 56, 60);

  if (dataset && dataset.source) {
    ctx.textAlign = 'right';
    ctx.font = `600 21px ${MONO_FONT}`;
    ctx.fillStyle = '#93c5fd';
    ctx.fillText(`區間 ${dataset.source.start_date} ~ ${dataset.source.end_date} | 共 ${dataset.stats.total_count} 則`, w - 56, 60);
  }

  ctx.strokeStyle = `rgba(${style.rgb}, 0.35)`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(52, 92);
  ctx.lineTo(w - 52, 92);
  ctx.stroke();

  if (!item) {
    ctx.textAlign = 'center';
    ctx.font = `700 42px ${FONT_FAMILY}`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('歡迎登艦・全息資訊觀測平台已連線', w / 2, h / 2 - 20);
    ctx.font = `500 26px ${FONT_FAMILY}`;
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('點擊任一 3D 全息資訊艙、空中星鏈晶體或啟動自動導覽以檢視校園最新消息', w / 2, h / 2 + 40);
    drawScanlines(ctx, w, h);
    texture.needsUpdate = true;
    return;
  }

  // 標籤列
  ctx.textAlign = 'left';
  const tagText = `${item.is_pinned ? '★ 重要置頂  |  ' : ''}${item.category}  |  ${item.unit}  |  發佈：${item.published_at || item.date}`;
  ctx.font = `700 25px ${FONT_FAMILY}`;
  ctx.fillStyle = '#fde047';
  ctx.fillText(tagText, 56, 138);

  // 主標題（最多 2 行）
  ctx.font = `800 44px ${FONT_FAMILY}`;
  ctx.fillStyle = '#ffffff';
  const titleLines = wrapTextLines(ctx, item.title, w - 112, 2);
  titleLines.forEach((ln, idx) => {
    ctx.fillText(ln, 56, 204 + idx * 58);
  });

  // 內文摘要區框
  const boxY = titleLines.length > 1 ? 302 : 258;
  const boxH = h - boxY - 96;
  drawRoundedRect(ctx, 52, boxY, w - 104, boxH, 16);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const summarySource = (item.content_text || item.summary || '').replace(/\s+/g, ' ').trim();
  ctx.font = `500 27px ${FONT_FAMILY}`;
  ctx.fillStyle = '#e2e8f0';
  const summaryLines = wrapTextLines(ctx, summarySource, w - 160, Math.floor((boxH - 36) / 40));
  summaryLines.forEach((ln, idx) => {
    ctx.fillText(ln, 80, boxY + 38 + idx * 40);
  });

  // 底部資訊列
  const attCount = item.attachments ? item.attachments.length : 0;
  ctx.font = `700 24px ${FONT_FAMILY}`;
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(
    `👁 點閱數：${item.clicks} 次    📎 隨附檔案：${attCount} 份    🆔 公告編號：#${item.id}`,
    56,
    h - 48
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#a5f3fc';
  ctx.fillText('點擊此主投影幕開啟完整公告內文與附件下載 ▸', w - 56, h - 48);

  drawScanlines(ctx, w, h);
  texture.needsUpdate = true;
}

/**
 * 大型 3D 空間儀表板 1：近 30 日每日發佈趨勢波形幕 (1024 x 640)
 */
export function createTrendDashboardTexture(stats) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  drawDashboardFrame(ctx, w, h, '30 日公告發佈趨勢觀測儀', 'DAILY PUBLICATION TELEMETRY // 30-DAY WAVEFORM', '#22d3ee');

  const trend = (stats && stats.daily_trend) || [];
  const maxCount = Math.max(1, ...trend.map((d) => d.count));

  // 頂部關鍵 KPI 卡
  const peakDay = trend.reduce((best, cur) => (cur.count > (best?.count ?? -1) ? cur : best), trend[0] || { date: '-', count: 0 });
  drawKpiPill(ctx, 56, 118, 280, 82, '近 30 日公告總數', `${stats.total_count} 則`, '#22d3ee');
  drawKpiPill(ctx, 368, 118, 280, 82, '日均發佈頻率', `${(stats.total_count / 30).toFixed(1)} 則/日`, '#38bdf8');
  drawKpiPill(ctx, 680, 118, 288, 82, '單日最高峰值', `${peakDay.count} 則 (${peakDay.date.slice(5)})`, '#facc15');

  // 圖表繪製區
  const gx = 86;
  const gy = 240;
  const gw = w - 142;
  const gh = 300;

  // 水平參考網格線
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.font = `600 18px ${MONO_FONT}`;
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const y = gy + gh - (i / 4) * gh;
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx + gw, y);
    ctx.stroke();
    ctx.fillText(String(Math.round((maxCount * i) / 4)), gx - 14, y + 5);
  }

  if (trend.length > 0) {
    const stepX = gw / Math.max(1, trend.length - 1);
    const barW = Math.max(8, (gw / trend.length) * 0.52);

    // 柱狀背景
    trend.forEach((pt, idx) => {
      const x = gx + idx * stepX;
      const bh = (pt.count / maxCount) * gh;
      ctx.fillStyle = 'rgba(34, 211, 238, 0.24)';
      ctx.fillRect(x - barW / 2, gy + gh - bh, barW, bh);
    });

    // 漸層面積填充
    ctx.beginPath();
    trend.forEach((pt, idx) => {
      const x = gx + idx * stepX;
      const y = gy + gh - (pt.count / maxCount) * gh;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineTo(gx + (trend.length - 1) * stepX, gy + gh);
    ctx.lineTo(gx, gy + gh);
    ctx.closePath();
    const areaGrad = ctx.createLinearGradient(0, gy, 0, gy + gh);
    areaGrad.addColorStop(0, 'rgba(34, 211, 238, 0.45)');
    areaGrad.addColorStop(1, 'rgba(34, 211, 238, 0.02)');
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // 高亮折線與節點
    ctx.beginPath();
    trend.forEach((pt, idx) => {
      const x = gx + idx * stepX;
      const y = gy + gh - (pt.count / maxCount) * gh;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = 'center';
    trend.forEach((pt, idx) => {
      const x = gx + idx * stepX;
      const y = gy + gh - (pt.count / maxCount) * gh;
      ctx.beginPath();
      ctx.arc(x, y, pt.count === maxCount ? 6.5 : 4, 0, Math.PI * 2);
      ctx.fillStyle = pt.count === maxCount ? '#facc15' : '#ffffff';
      ctx.fill();

      if (idx % 5 === 0 || idx === trend.length - 1) {
        ctx.font = `600 17px ${MONO_FONT}`;
        ctx.fillStyle = '#bae6fd';
        ctx.fillText(pt.date.slice(5), x, gy + gh + 28);
      }
    });
  }

  drawScanlines(ctx, w, h);
  return configureTexture(canvas);
}

/**
 * 大型 3D 空間儀表板 2：處室單位發佈能量分佈儀 (1024 x 640)
 */
export function createUnitsDashboardTexture(stats) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  drawDashboardFrame(ctx, w, h, '各處室單位發佈能量矩陣', 'DEPARTMENT DISTRIBUTION // UNIT ACTIVITY MATRIX', '#a855f7');

  const palette = ['#22d3ee', '#a855f7', '#f59e0b', '#34d399', '#fb7185', '#60a5fa', '#facc15', '#94a3b8'];
  const units = (stats && stats.top_units) || [];
  const top7 = units.slice(0, 7);
  const othersCount = units.slice(7).reduce((acc, u) => acc + u.count, 0);
  const chartSlices = [...top7];
  if (othersCount > 0) chartSlices.push({ unit: '其他單位', count: othersCount });

  const total = Math.max(1, stats.total_count || 1);

  // 左側環狀圖 Donut
  const cx = 245;
  const cy = 370;
  const outerR = 165;
  const innerR = 96;
  let startAngle = -Math.PI / 2;

  chartSlices.forEach((slice, idx) => {
    const angle = (slice.count / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, startAngle, startAngle + angle - 0.025);
    ctx.arc(cx, cy, innerR, startAngle + angle - 0.025, startAngle, true);
    ctx.closePath();
    ctx.fillStyle = palette[idx % palette.length];
    ctx.fill();
    startAngle += angle;
  });

  // 環狀中心文字
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = `800 44px ${MONO_FONT}`;
  ctx.fillText(`${stats.unit_count}`, cx, cy - 6);
  ctx.font = `600 22px ${FONT_FAMILY}`;
  ctx.fillStyle = '#c4b5fd';
  ctx.fillText('活躍處室單位', cx, cy + 32);

  // 右側橫向排行能量條
  const rx = 468;
  const rw = w - rx - 58;
  const maxUnitCount = Math.max(1, top7[0]?.count || 1);

  top7.forEach((u, idx) => {
    const y = 148 + idx * 64;
    const color = palette[idx % palette.length];
    const pct = ((u.count / total) * 100).toFixed(1);

    ctx.textAlign = 'left';
    ctx.font = `700 23px ${FONT_FAMILY}`;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(`${idx + 1}. ${u.unit}`, rx, y);

    ctx.textAlign = 'right';
    ctx.font = `700 22px ${MONO_FONT}`;
    ctx.fillStyle = color;
    ctx.fillText(`${u.count} 則 (${pct}%)`, rx + rw, y);

    drawRoundedRect(ctx, rx, y + 14, rw, 16, 8);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
    ctx.fill();

    drawRoundedRect(ctx, rx, y + 14, Math.max(16, (u.count / maxUnitCount) * rw), 16, 8);
    ctx.fillStyle = color;
    ctx.fill();
  });

  drawScanlines(ctx, w, h);
  return configureTexture(canvas);
}

/**
 * 大型 3D 空間儀表板 3：熱門點閱 TOP 6 觀測屏 (1024 x 640)
 */
export function createHotDashboardTexture(stats) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;

  drawDashboardFrame(ctx, w, h, '熱門點閱焦點公告排行榜', 'HIGH-ATTENTION BULLETINS // TOP CLICK RANKING', '#f59e0b');

  const hottest = ((stats && stats.hottest) || []).slice(0, 6);
  const maxClicks = Math.max(1, hottest[0]?.clicks || 1);

  hottest.forEach((item, idx) => {
    const y = 130 + idx * 80;
    drawRoundedRect(ctx, 52, y, w - 104, 66, 14);
    ctx.fillStyle = idx === 0 ? 'rgba(245, 158, 11, 0.18)' : 'rgba(15, 23, 42, 0.72)';
    ctx.fill();
    ctx.strokeStyle = idx < 3 ? 'rgba(251, 191, 36, 0.55)' : 'rgba(71, 85, 105, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 名次徽章
    drawRoundedRect(ctx, 68, y + 13, 52, 40, 10);
    ctx.fillStyle = idx === 0 ? '#f59e0b' : idx === 1 ? '#38bdf8' : idx === 2 ? '#a855f7' : '#334155';
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = `800 22px ${MONO_FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`0${idx + 1}`, 94, y + 34);

    // 標題與處室
    ctx.textAlign = 'left';
    ctx.font = `700 23px ${FONT_FAMILY}`;
    ctx.fillStyle = '#f8fafc';
    const shortTitle = wrapTextLines(ctx, item.title, 610, 1)[0] || item.title;
    ctx.fillText(shortTitle, 138, y + 26);

    ctx.font = `500 18px ${FONT_FAMILY}`;
    ctx.fillStyle = '#93c5fd';
    ctx.fillText(`${item.unit}  •  ${item.date}`, 138, y + 51);

    // 點閱數字與迷你能量條
    ctx.textAlign = 'right';
    ctx.font = `800 25px ${MONO_FONT}`;
    ctx.fillStyle = '#fde047';
    ctx.fillText(`${item.clicks} 次`, w - 74, y + 28);

    const bw = 150;
    const bx = w - 74 - bw;
    drawRoundedRect(ctx, bx, y + 44, bw, 10, 5);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.fill();
    drawRoundedRect(ctx, bx, y + 44, Math.max(12, (item.clicks / maxClicks) * bw), 10, 5);
    ctx.fillStyle = '#facc15';
    ctx.fill();
  });

  drawScanlines(ctx, w, h);
  return configureTexture(canvas);
}

/**
 * 大型 3D 空間儀表板 4：系統同步遙測與類別頻譜儀 (1024 x 640，支援即時動態更新指針)
 */
export function createSystemDashboardCanvas(dataset) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const texture = configureTexture(canvas);
  const target = { canvas, texture };
  updateSystemDashboardTexture(target, dataset, 0, false);
  return target;
}

export function updateSystemDashboardTexture(target, dataset, phase = 0, overclock = false) {
  const { canvas, texture } = target;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const stats = dataset?.stats || {};
  const source = dataset?.source || {};
  const accent = overclock ? '#fb923c' : '#34d399';

  drawDashboardFrame(
    ctx,
    w,
    h,
    '系統自動同步與類別頻譜監控台',
    'GITHUB ACTIONS AUTO-SYNC // CATEGORY SPECTRUM',
    accent
  );

  drawKpiPill(ctx, 56, 118, 212, 82, '總點閱累積', `${stats.total_clicks || 0}`, '#34d399');
  drawKpiPill(ctx, 286, 118, 212, 82, '重要置頂公告', `${stats.pinned_count || 0} 則`, '#fb923c');
  drawKpiPill(ctx, 516, 118, 212, 82, '隨附檔案總數', `${stats.attachment_count || 0} 份`, '#38bdf8');
  drawKpiPill(ctx, 746, 118, 222, 82, '核心運轉狀態', overclock ? 'OVERCLOCK 超頻' : 'NOMINAL 穩定', accent);

  // 左下：公告類別頻譜
  const cats = (stats.categories || []).slice(0, 6);
  const maxCat = Math.max(1, cats[0]?.count || 1);
  ctx.textAlign = 'left';
  ctx.font = `700 22px ${FONT_FAMILY}`;
  ctx.fillStyle = '#a7f3d0';
  ctx.fillText('◈ 公告類別頻譜分佈', 58, 242);

  cats.forEach((c, idx) => {
    const y = 278 + idx * 48;
    const cStyle = getCategoryStyle(c.category);
    ctx.textAlign = 'left';
    ctx.font = `700 21px ${FONT_FAMILY}`;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(c.category, 60, y);

    const bx = 175;
    const bw = 310;
    drawRoundedRect(ctx, bx, y - 11, bw, 20, 10);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.fill();

    const ratio = Math.max(0.06, Math.pow(c.count / maxCat, 0.45));
    drawRoundedRect(ctx, bx, y - 11, bw * ratio, 20, 10);
    ctx.fillStyle = cStyle.hex;
    ctx.fill();

    ctx.textAlign = 'right';
    ctx.font = `700 21px ${MONO_FONT}`;
    ctx.fillStyle = cStyle.hex;
    ctx.fillText(`${c.count}`, bx + bw + 56, y);
  });

  // 右下：量子陀螺儀即時雷達圓盤與自動更新排程狀態
  const rcx = 760;
  const rcy = 392;
  const rr = 112;

  ctx.save();
  ctx.strokeStyle = `rgba(${overclock ? '251, 146, 60' : '52, 211, 153'}, 0.35)`;
  ctx.lineWidth = 2;
  [rr, rr * 0.68, rr * 0.36].forEach((r) => {
    ctx.beginPath();
    ctx.arc(rcx, rcy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 旋轉雷達掃描扇形
  const sweep = phase;
  const radarGrad = ctx.createRadialGradient(rcx, rcy, 6, rcx, rcy, rr);
  radarGrad.addColorStop(0, `rgba(${overclock ? '251, 146, 60' : '52, 211, 153'}, 0.55)`);
  radarGrad.addColorStop(1, `rgba(${overclock ? '251, 146, 60' : '52, 211, 153'}, 0.05)`);
  ctx.beginPath();
  ctx.moveTo(rcx, rcy);
  ctx.arc(rcx, rcy, rr, sweep, sweep + 0.85);
  ctx.closePath();
  ctx.fillStyle = radarGrad;
  ctx.fill();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(rcx, rcy);
  ctx.lineTo(rcx + Math.cos(sweep + 0.85) * rr, rcy + Math.sin(sweep + 0.85) * rr);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.font = `700 19px ${MONO_FONT}`;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`自動更新：每日 GitHub Actions 排程`, rcx, 536);
  ctx.font = `600 18px ${MONO_FONT}`;
  ctx.fillStyle = accent;
  ctx.fillText(`最後同步：${source.updated_at_display || '即時連線'}`, rcx, 566);

  drawScanlines(ctx, w, h);
  texture.needsUpdate = true;
}

function drawDashboardFrame(ctx, w, h, titleZh, subtitleEn, accentHex) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgba(6, 19, 39, 0.94)');
  bg.addColorStop(1, 'rgba(3, 11, 24, 0.96)');
  drawRoundedRect(ctx, 10, 10, w - 20, h - 20, 24);
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `800 32px ${FONT_FAMILY}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(titleZh, 54, 54);

  ctx.font = `600 17px ${MONO_FONT}`;
  ctx.fillStyle = accentHex;
  ctx.fillText(subtitleEn, 56, 88);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(52, 104);
  ctx.lineTo(w - 52, 104);
  ctx.stroke();
}

function drawKpiPill(ctx, x, y, w, h, label, value, colorHex) {
  drawRoundedRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = `600 18px ${FONT_FAMILY}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(label, x + 18, y + 26);

  ctx.font = `800 26px ${MONO_FONT}`;
  ctx.fillStyle = colorHex;
  ctx.fillText(value, x + 18, y + 58);
}

/**
 * 角色與重要機械設備的 3D 懸浮名牌貼圖 (512 x 128)
 */
export function createNameplateTexture(name, roleTag, accentHex = '#22d3ee') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  drawRoundedRect(ctx, 12, 16, 488, 96, 48);
  ctx.fillStyle = 'rgba(6, 18, 38, 0.88)';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 32px ${FONT_FAMILY}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(name, 256, 50);

  ctx.font = `600 21px ${FONT_FAMILY}`;
  ctx.fillStyle = accentHex;
  ctx.fillText(`${roleTag}（點擊互動）`, 256, 86);

  return configureTexture(canvas);
}

/**
 * 觀測站圓形甲板地面精密方位刻度紋理 (1024 x 1024)
 */
export function createDeckFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const cx = 512;
  const cy = 512;

  const radGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 512);
  radGrad.addColorStop(0, '#0f2342');
  radGrad.addColorStop(0.55, '#091529');
  radGrad.addColorStop(1, '#050c1a');
  ctx.fillStyle = radGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  // 同心圓導引環
  [110, 190, 275, 360, 445, 492].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(34, 211, 238, 0.28)' : 'rgba(99, 102, 241, 0.22)';
    ctx.lineWidth = idx === 3 ? 4 : 2;
    ctx.stroke();
  });

  // 放射線與角度刻度
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const r1 = deg % 45 === 0 ? 115 : 275;
    const r2 = 490;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
    ctx.lineTo(cx + Math.cos(rad) * r2, cy + Math.sin(rad) * r2);
    ctx.strokeStyle = deg % 45 === 0 ? 'rgba(56, 189, 248, 0.24)' : 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = deg % 45 === 0 ? 2.5 : 1;
    ctx.stroke();
  }

  return configureTexture(canvas);
}
