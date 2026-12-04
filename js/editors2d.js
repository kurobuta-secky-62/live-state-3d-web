import {
  BODY_TYPE_DEFAULTS,
  EQUIPMENT_DEFAULTS,
  ROLE_DEFAULTS,
  clamp,
} from "./state.js?v=7";

function setupHiDPI(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(100, Math.round(rect.width));
  const h = Math.max(100, Math.round(rect.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawPill(ctx, cx, cy, text, borderColor, bgColor = "rgba(12, 16, 28, 0.88)") {
  ctx.font = "700 11px 'Yu Gothic UI', system-ui, sans-serif";
  const tw = ctx.measureText(text).width + 14;
  const th = 20;
  drawRoundRect(ctx, cx - tw * 0.5, cy - th * 0.5, tw, th, 6);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = "#f2f7ff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, cx, cy + 0.5);
}

// =====================================================================
// Step 1: Isometric Venue Box Preview
// =====================================================================
export class SchematicPreview2D {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.state = state;
  }

  render() {
    const { ctx, w, h } = setupHiDPI(this.canvas);
    const v = this.state.venue;
    const theme = this.state.theme;

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, theme.skyTop);
    bg.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const isoX = (v.width + v.depth) * 0.866;
    const isoY = (v.width + v.depth) * 0.45 + v.height * 1.05;
    const scale = Math.min((w - 80) / Math.max(1, isoX), (h - 100) / Math.max(1, isoY));
    const cx = w * 0.5 + (v.depth - v.width) * 0.433 * scale * 0.45;
    const cy = h * 0.58 + (v.height * 0.35 - (v.width + v.depth) * 0.16) * scale;

    const proj = (x, y, z) => [cx + (x - z) * 0.866 * scale, cy + (x + z) * 0.42 * scale - y * scale];

    const drawPoly = (pts, fill, stroke, lineW = 1.4) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineW;
        ctx.stroke();
      }
    };

    // Floor & Back Walls
    drawPoly([proj(0, 0, 0), proj(v.width, 0, 0), proj(v.width, 0, v.depth), proj(0, 0, v.depth)], theme.floorColor, "rgba(135,165,210,0.65)");
    drawPoly([proj(0, 0, 0), proj(v.width, 0, 0), proj(v.width, v.height, 0), proj(0, v.height, 0)], theme.wallColor + "bb", "rgba(135,165,210,0.5)");
    drawPoly([proj(0, 0, 0), proj(0, 0, v.depth), proj(0, v.height, v.depth), proj(0, v.height, 0)], theme.wallColor + "88", "rgba(135,165,210,0.5)");

    // Stage Preview
    const sd = Math.min(this.state.boundary.baseDepth, v.depth - 1.5);
    const sh = v.stageHeight;
    drawPoly([proj(0, sh, 0), proj(v.width, sh, 0), proj(v.width, sh, sd), proj(0, sh, sd)], theme.stageColor, theme.stageEdgeGlow, 1.8);
    drawPoly([proj(0, 0, sd), proj(v.width, 0, sd), proj(v.width, sh, sd), proj(0, sh, sd)], theme.stageEdgeGlow + "88", theme.stageEdgeGlow, 1.6);

    // Front Roof Wireframe
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "rgba(190, 215, 245, 0.45)";
    ctx.lineWidth = 1.2;
    const segs = [
      [proj(v.width, v.height, 0), proj(v.width, v.height, v.depth)],
      [proj(0, v.height, v.depth), proj(v.width, v.height, v.depth)],
      [proj(v.width, 0, v.depth), proj(v.width, v.height, v.depth)],
    ];
    for (const [a, b] of segs) {
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
    ctx.restore();

    const pW = proj(v.width * 0.5, 0, v.depth);
    const pD = proj(0, 0, v.depth * 0.5);
    const pH = proj(0, v.height * 0.5, 0);
    drawPill(ctx, pW[0], pW[1] + 18, `幅 ${v.width.toFixed(1)}m`, "#48cae4");
    drawPill(ctx, pD[0] - 26, pD[1] + 14, `奥行 ${v.depth.toFixed(1)}m`, "#ff9f1c");
    drawPill(ctx, pH[0] - 28, pH[1], `高さ ${v.height.toFixed(1)}m`, "#c350ff");

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = "700 13px 'Yu Gothic UI', system-ui, sans-serif";
    ctx.fillStyle = "#e8f2ff";
    ctx.fillText("ライブ会場サイズ プレビュー", 14, 14);
    ctx.font = "500 11px 'Yu Gothic UI', system-ui, sans-serif";
    ctx.fillStyle = "#a8bedc";
    const vol = v.width * v.depth * v.height;
    ctx.fillText(`床面積 ${(v.width * v.depth).toFixed(1)}m² ・ 容積 ${vol.toFixed(0)}m³ ・ 収容目安 約${this.state.estimateCapacity()}人`, 14, 34);
  }
}

// =====================================================================
// Step 2: Touch + Mouse Interactive Stage/Audience Boundary Editor
// =====================================================================
export class BoundaryEditor2D {
  constructor(canvas, state, onChange, onZoomChanged = null) {
    this.canvas = canvas;
    this.state = state;
    this.onChange = onChange;
    this.onZoomChanged = onZoomChanged;

    this.zoom = 1.0;
    this.panX = 0.0;
    this.panY = 0.0;

    this.dragging = null;
    this.pendingTap = null;
    this.activePointers = new Map();
    this.prevPinchCenter = null;
    this.prevPinchDist = null;
    this.gestureWasMultiTouch = false;

    this._bindEvents();
  }

  _baseMapping(w, h) {
    const ml = 44, mt = 44, mr = 18, mb = 22;
    const aw = Math.max(60, w - ml - mr);
    const ah = Math.max(60, h - mt - mb);
    const v = this.state.venue;
    const scale = Math.min(aw / v.width, ah / v.depth);
    const rw = v.width * scale;
    const rh = v.depth * scale;
    const ox = ml + (aw - rw) * 0.5;
    const oy = mt + (ah - rh) * 0.5;
    return { ox, oy, rw, rh, scale };
  }

  _mapping(w, h) {
    const base = this._baseMapping(w, h);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = base.scale * this.zoom;
    const ox = cx + (base.ox - cx) * this.zoom + this.panX;
    const oy = cy + (base.oy - cy) * this.zoom + this.panY;
    const v = this.state.venue;
    return { ox, oy, rw: v.width * scale, rh: v.depth * scale, scale };
  }

  _clampPan(w, h) {
    const maxPanX = w * 0.45 * Math.max(1, this.zoom);
    const maxPanY = h * 0.45 * Math.max(1, this.zoom);
    this.panX = clamp(this.panX, -maxPanX, maxPanX);
    this.panY = clamp(this.panY, -maxPanY, maxPanY);
  }

  zoomAt(factor, screenX, screenY) {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(100, rect.width);
    const h = Math.max(100, rect.height);
    const oldMap = this._mapping(w, h);
    const [wx, wz] = this._s2w(screenX, screenY, oldMap);

    const newZoom = clamp(this.zoom * factor, 0.85, 5.0);
    if (Math.abs(newZoom - this.zoom) < 1e-4) return;
    this.zoom = newZoom;

    const base = this._baseMapping(w, h);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const newScale = base.scale * this.zoom;
    const desiredOx = screenX - wx * newScale;
    const desiredOy = screenY - wz * newScale;
    this.panX = desiredOx - (cx + (base.ox - cx) * this.zoom);
    this.panY = desiredOy - (cy + (base.oy - cy) * this.zoom);
    this._clampPan(w, h);
    this.onZoomChanged?.(this.zoom);
    this.render();
  }

  zoomByStep(factor) {
    const rect = this.canvas.getBoundingClientRect();
    this.zoomAt(factor, rect.width * 0.5, rect.height * 0.45);
  }

  resetZoom() {
    this.zoom = 1.0;
    this.panX = 0.0;
    this.panY = 0.0;
    this.onZoomChanged?.(this.zoom);
    this.render();
  }

  _w2s(x, z, map) {
    return [map.ox + x * map.scale, map.oy + z * map.scale];
  }

  _s2w(sx, sy, map) {
    return [(sx - map.ox) / map.scale, (sy - map.oy) / map.scale];
  }

  _handles(map) {
    const v = this.state.venue;
    const b = this.state.boundary;
    const out = [];
    if (b.style === "straight") {
      out.push({ key: "base", pt: this._w2s(v.width * 0.5, b.baseDepth, map), label: "ドラッグで境目を移動" });
    } else if (b.style === "thrust") {
      out.push({ key: "base", pt: this._w2s(v.width * 0.16, b.baseDepth, map), label: "基本ライン" });
      const extZ = Math.min(v.depth - 1.0, b.baseDepth + b.thrustLength);
      out.push({ key: "thrust_tip", pt: this._w2s(v.width * 0.5, extZ, map), label: "花道の長さ" });
      const hw = v.width * b.thrustWidthRatio * 0.5;
      out.push({ key: "thrust_width", pt: this._w2s(v.width * 0.5 + hw, (b.baseDepth + extZ) * 0.5, map), label: "花道の幅" });
    } else if (b.style === "curved") {
      out.push({ key: "base", pt: this._w2s(v.width * 0.1, b.baseDepth, map), label: "両端の位置" });
      out.push({ key: "bulge", pt: this._w2s(v.width * 0.5, b.baseDepth + b.curveBulge, map), label: "アーチの膨らみ" });
    } else {
      b.customPoints.forEach(([u, z], idx) => {
        out.push({ key: idx, pt: this._w2s(u * v.width, z, map), label: `P${idx + 1}` });
      });
    }
    return out;
  }

  _bindEvents() {
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    this.canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        this.zoomAt(e.deltaY < 0 ? 1.16 : 1 / 1.16, px, py);
      },
      { passive: false }
    );

    this.canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      this.activePointers.set(e.pointerId, { x: px, y: py });

      if (this.activePointers.size >= 2) {
        this.gestureWasMultiTouch = true;
        this.dragging = null;
        this.pendingTap = null;
        const pts = [...this.activePointers.values()];
        this.prevPinchCenter = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
        this.prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        return;
      }

      this.gestureWasMultiTouch = false;
      this.pendingTap = null;

      if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
        this.dragging = "pan_view";
        this._panStart = { x: px, y: py };
        return;
      }

      const map = this._mapping(rect.width, rect.height);
      const hitR = e.pointerType === "touch" ? 28 : 18;

      for (const h of this._handles(map)) {
        if (Math.hypot(px - h.pt[0], py - h.pt[1]) <= hitR) {
          this.dragging = h.key;
          if (typeof h.key === "number") this.state.selectedCustomPointIdx = h.key;
          this.render();
          this.onChange();
          return;
        }
      }

      // Defer empty-area tap (move line in straight / add vertex in custom) so 2-finger pinch or drag-pan never misfires
      this.pendingTap = { startX: px, startY: py, x: px, y: py, moved: false };
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      this.activePointers.set(e.pointerId, { x: px, y: py });

      // 2-finger pinch-in / pinch-out + pan
      if (this.activePointers.size >= 2) {
        const pts = [...this.activePointers.values()];
        const cx = (pts[0].x + pts[1].x) * 0.5;
        const cy = (pts[0].y + pts[1].y) * 0.5;
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this.prevPinchCenter && this.prevPinchDist && this.prevPinchDist > 8) {
          this.panX += cx - this.prevPinchCenter.x;
          this.panY += cy - this.prevPinchCenter.y;
          this._clampPan(rect.width, rect.height);
          const ratio = dist / this.prevPinchDist;
          if (ratio > 0.7 && ratio < 1.4) {
            this.zoomAt(ratio, cx, cy);
          } else {
            this.render();
          }
        }
        this.prevPinchCenter = { x: cx, y: cy };
        this.prevPinchDist = dist;
        return;
      }

      if (this.gestureWasMultiTouch) return;

      if (this.pendingTap) {
        const moveDist = Math.hypot(px - this.pendingTap.startX, py - this.pendingTap.startY);
        if (moveDist > 8) {
          this.pendingTap.moved = true;
          this.panX += px - this.pendingTap.x;
          this.panY += py - this.pendingTap.y;
          this._clampPan(rect.width, rect.height);
          this.render();
        }
        this.pendingTap.x = px;
        this.pendingTap.y = py;
        return;
      }

      if (this.dragging === null) return;

      if (this.dragging === "pan_view" && this._panStart) {
        this.panX += px - this._panStart.x;
        this.panY += py - this._panStart.y;
        this._panStart = { x: px, y: py };
        this._clampPan(rect.width, rect.height);
        this.render();
        return;
      }

      const map = this._mapping(rect.width, rect.height);
      const [wx, wz] = this._s2w(px, py, map);
      const v = this.state.venue;
      const b = this.state.boundary;

      if (this.dragging === "base") {
        b.baseDepth = wz;
      } else if (this.dragging === "thrust_tip") {
        b.thrustLength = Math.max(0.5, wz - b.baseDepth);
      } else if (this.dragging === "thrust_width") {
        b.thrustWidthRatio = (Math.abs(wx - v.width * 0.5) * 2.0) / Math.max(1.0, v.width);
      } else if (this.dragging === "bulge") {
        b.curveBulge = wz - b.baseDepth;
      } else if (typeof this.dragging === "number") {
        const idx = this.dragging;
        if (idx >= 0 && idx < b.customPoints.length) {
          if (idx === 0) b.customPoints[idx] = [0.0, wz];
          else if (idx === b.customPoints.length - 1) b.customPoints[idx] = [1.0, wz];
          else {
            const lu = b.customPoints[idx - 1][0] + 0.03;
            const ru = b.customPoints[idx + 1][0] - 0.03;
            b.customPoints[idx] = [clamp(wx / v.width, lu, ru), wz];
          }
        }
      }

      this.state.clampAll();
      this.render();
      this.onChange();
    });

    const stopDrag = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.prevPinchCenter = null;
        this.prevPinchDist = null;
      }

      if (this.pendingTap && !this.pendingTap.moved && !this.gestureWasMultiTouch && this.activePointers.size === 0) {
        const rect = this.canvas.getBoundingClientRect();
        const px = this.pendingTap.startX;
        const py = this.pendingTap.startY;
        const map = this._mapping(rect.width, rect.height);
        const b = this.state.boundary;
        const v = this.state.venue;
        if (px >= map.ox && px <= map.ox + map.rw && py >= map.oy && py <= map.oy + map.rh) {
          const [wx, wz] = this._s2w(px, py, map);
          if (b.style === "straight") {
            b.baseDepth = wz;
            this.state.clampAll();
            this.render();
            this.onChange();
          } else if (b.style === "custom") {
            const u = clamp(wx / v.width, 0.05, 0.95);
            b.customPoints.push([u, wz]);
            this.state.clampAll();
            let bestIdx = 0;
            let bestDiff = Infinity;
            b.customPoints.forEach(([pu], i) => {
              const d = Math.abs(pu - u);
              if (d < bestDiff) {
                bestDiff = d;
                bestIdx = i;
              }
            });
            this.state.selectedCustomPointIdx = bestIdx;
            this.render();
            this.onChange();
          }
        }
      }

      if (this.activePointers.size === 0) {
        this.dragging = null;
        this.pendingTap = null;
        this.gestureWasMultiTouch = false;
        this.render();
      }
    };
    this.canvas.addEventListener("pointerup", stopDrag);
    this.canvas.addEventListener("pointercancel", stopDrag);
  }

  render() {
    const { ctx, w, h } = setupHiDPI(this.canvas);
    ctx.fillStyle = "#0e1320";
    ctx.fillRect(0, 0, w, h);

    const map = this._mapping(w, h);
    const v = this.state.venue;
    const b = this.state.boundary;
    const theme = this.state.theme;

    const fillPoly = (pts, style) => {
      ctx.beginPath();
      pts.forEach(([x, z], i) => {
        const [sx, sy] = this._w2s(x, z, map);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.fillStyle = style;
      ctx.fill();
    };

    fillPoly(this.state.getAudiencePolygon(), "#161d30");
    const stGrad = ctx.createLinearGradient(map.ox, map.oy, map.ox, map.oy + this.state.maxStageDepth() * map.scale);
    stGrad.addColorStop(0, "#3a2c58");
    stGrad.addColorStop(1, "#2a3e62");
    fillPoly(this.state.getStagePolygon(), stGrad);

    // Grid
    const step = Math.max(v.width, v.depth) <= 16 ? 1 : Math.max(v.width, v.depth) <= 32 ? 2 : 4;
    ctx.strokeStyle = "rgba(130, 155, 200, 0.16)";
    ctx.lineWidth = 1;
    for (let gx = step; gx < v.width; gx += step) {
      const sx = map.ox + gx * map.scale;
      ctx.beginPath();
      ctx.moveTo(sx, map.oy);
      ctx.lineTo(sx, map.oy + map.rh);
      ctx.stroke();
    }
    for (let gz = step; gz < v.depth; gz += step) {
      const sy = map.oy + gz * map.scale;
      ctx.beginPath();
      ctx.moveTo(map.ox, sy);
      ctx.lineTo(map.ox + map.rw, sy);
      ctx.stroke();
    }

    // Outer frame
    ctx.strokeStyle = "rgba(155, 180, 220, 0.78)";
    ctx.lineWidth = 2;
    ctx.strokeRect(map.ox, map.oy, map.rw, map.rh);

    // Ruler labels
    ctx.font = "600 10px 'Yu Gothic UI', system-ui, sans-serif";
    ctx.fillStyle = "#8ea6c9";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    for (let gx = 0; gx <= v.width + 0.01; gx += step * 2) {
      ctx.fillText(`${gx.toFixed(0)}m`, map.ox + gx * map.scale, map.oy - 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let gz = 0; gz <= v.depth + 0.01; gz += step * 2) {
      ctx.fillText(`${gz.toFixed(0)}m`, map.ox - 6, map.oy + gz * map.scale);
    }

    // Watermarks
    ctx.font = "800 14px 'Yu Gothic UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(190, 225, 255, 0.65)";
    ctx.fillText("STAGE (ステージ)", map.ox + map.rw * 0.5, map.oy + b.baseDepth * 0.45 * map.scale);
    ctx.fillStyle = "rgba(165, 180, 215, 0.5)";
    ctx.fillText("AUDIENCE (客席)", map.ox + map.rw * 0.5, map.oy + (this.state.maxStageDepth() + v.depth) * 0.5 * map.scale);

    // Glowing boundary line
    const bPts = this.state.getBoundaryPolyline().map(([x, z]) => this._w2s(x, z, map));
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    bPts.forEach(([sx, sy], i) => (i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy)));
    ctx.strokeStyle = theme.stageEdgeGlow + "55";
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = theme.stageEdgeGlow;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Handles
    for (const h of this._handles(map)) {
      const active = h.key === this.dragging || (b.style === "custom" && h.key === this.state.selectedCustomPointIdx);
      const r = active ? 10 : 8.5;
      ctx.beginPath();
      ctx.arc(h.pt[0], h.pt[1], r, 0, Math.PI * 2);
      ctx.fillStyle = active ? "#ffd166" : "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#0e1422";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      drawPill(ctx, h.pt[0], h.pt[1] + 22, h.label, active ? "#ffd166" : "#48cae4");
    }
  }
}

// =====================================================================
// Step 3: Unified Touch + Mouse Band / Equipment / Spotlight Editor
// =====================================================================
export class PlacementEditor2D {
  constructor(canvas, state, callbacks) {
    this.canvas = canvas;
    this.state = state;
    this.callbacks = callbacks; // { onItemsChanged, onSelectCategory, onZoomChanged }

    this.activeTab = "member"; // member | equipment | spotlight
    this.tapToPlace = true;
    this.activePlaceRole = "Vocal";
    this.activePlaceEquip = "pa_speaker";
    this.activeLightColor = "#38b6ff";

    // 2D Pinch-Zoom & Pan viewport state
    this.zoom = 1.0;
    this.panX = 0.0;
    this.panY = 0.0;

    this.dragMode = null;
    this.dragId = null;
    this.pendingTap = null; // Deferred tap-to-place so 2-finger pinch never accidentally spawns items
    this.activePointers = new Map();
    this.prevPinchCenter = null;
    this.prevPinchDist = null;
    this.gestureWasMultiTouch = false;

    this._bindEvents();
  }

  _baseMapping(w, h) {
    const ml = 32, mt = 44, mr = 18, mb = 22;
    const aw = Math.max(60, w - ml - mr);
    const ah = Math.max(60, h - mt - mb);
    const v = this.state.venue;
    const scale = Math.min(aw / v.width, ah / v.depth);
    const rw = v.width * scale;
    const rh = v.depth * scale;
    const ox = ml + (aw - rw) * 0.5;
    const oy = mt + (ah - rh) * 0.5;
    return { ox, oy, rw, rh, scale };
  }

  _mapping(w, h) {
    const base = this._baseMapping(w, h);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = base.scale * this.zoom;
    const ox = cx + (base.ox - cx) * this.zoom + this.panX;
    const oy = cy + (base.oy - cy) * this.zoom + this.panY;
    const v = this.state.venue;
    return { ox, oy, rw: v.width * scale, rh: v.depth * scale, scale };
  }

  _clampPan(w, h) {
    const maxPanX = w * 0.45 * Math.max(1, this.zoom);
    const maxPanY = h * 0.45 * Math.max(1, this.zoom);
    this.panX = clamp(this.panX, -maxPanX, maxPanX);
    this.panY = clamp(this.panY, -maxPanY, maxPanY);
  }

  zoomAt(factor, screenX, screenY) {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(100, rect.width);
    const h = Math.max(100, rect.height);
    const oldMap = this._mapping(w, h);
    const [wx, wz] = this._s2w(screenX, screenY, oldMap);

    const newZoom = clamp(this.zoom * factor, 0.85, 5.0);
    if (Math.abs(newZoom - this.zoom) < 1e-4) return;
    this.zoom = newZoom;

    const base = this._baseMapping(w, h);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const newScale = base.scale * this.zoom;
    const desiredOx = screenX - wx * newScale;
    const desiredOy = screenY - wz * newScale;
    this.panX = desiredOx - (cx + (base.ox - cx) * this.zoom);
    this.panY = desiredOy - (cy + (base.oy - cy) * this.zoom);
    this._clampPan(w, h);
    this.callbacks.onZoomChanged?.(this.zoom);
    this.render();
  }

  zoomByStep(factor) {
    const rect = this.canvas.getBoundingClientRect();
    this.zoomAt(factor, rect.width * 0.5, rect.height * 0.42);
  }

  resetZoom() {
    this.zoom = 1.0;
    this.panX = 0.0;
    this.panY = 0.0;
    this.callbacks.onZoomChanged?.(this.zoom);
    this.render();
  }

  _w2s(x, z, map) {
    return [map.ox + x * map.scale, map.oy + z * map.scale];
  }

  _s2w(sx, sy, map) {
    return [(sx - map.ox) / map.scale, (sy - map.oy) / map.scale];
  }

  _facingPt(x, z, deg, len, map) {
    const [cx, cy] = this._w2s(x, z, map);
    const rad = (deg * Math.PI) / 180;
    return [cx + Math.sin(rad) * len, cy + Math.cos(rad) * len];
  }

  _bindEvents() {
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    // PC mouse wheel zoom centered on cursor
    this.canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
        this.zoomAt(factor, px, py);
      },
      { passive: false }
    );

    this.canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      this.activePointers.set(e.pointerId, { x: px, y: py });

      // Entering 2-finger pinch/pan gesture -> cancel any single-finger drag or pending tap!
      if (this.activePointers.size >= 2) {
        this.gestureWasMultiTouch = true;
        this.dragMode = null;
        this.dragId = null;
        this.pendingTap = null;
        const pts = [...this.activePointers.values()];
        this.prevPinchCenter = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
        this.prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        return;
      }

      this.gestureWasMultiTouch = false;
      this.pendingTap = null;

      // Middle mouse button or Shift+Left drags the 2D viewport pan
      if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
        this.dragMode = "pan_view";
        this._panStart = { x: px, y: py };
        return;
      }

      const map = this._mapping(rect.width, rect.height);
      const isTouch = e.pointerType === "touch";
      const hitR = isTouch ? 26 : 17;

      // Right-click delete on desktop
      if (e.button === 2) {
        for (let i = this.state.spotlights.length - 1; i >= 0; i--) {
          const sp = this.state.spotlights[i];
          const [sx, sy] = this._w2s(sp.x, sp.z, map);
          if (Math.hypot(px - sx, py - sy) <= hitR) {
            this.state.spotlights.splice(i, 1);
            this.state.selectedLightId = this.state.spotlights[0]?.id ?? null;
            this.render();
            this.callbacks.onItemsChanged();
            return;
          }
        }
        for (let i = this.state.equipment.length - 1; i >= 0; i--) {
          const eq = this.state.equipment[i];
          const [sx, sy] = this._w2s(eq.x, eq.z, map);
          if (Math.hypot(px - sx, py - sy) <= hitR) {
            this.state.equipment.splice(i, 1);
            this.state.selectedEquipId = this.state.equipment[0]?.id ?? null;
            this.render();
            this.callbacks.onItemsChanged();
            return;
          }
        }
        for (let i = this.state.members.length - 1; i >= 0; i--) {
          const m = this.state.members[i];
          const [sx, sy] = this._w2s(m.x, m.z, map);
          if (Math.hypot(px - sx, py - sy) <= hitR) {
            this.state.members.splice(i, 1);
            this.state.selectedMemberId = this.state.members[0]?.id ?? null;
            this.render();
            this.callbacks.onItemsChanged();
            return;
          }
        }
        return;
      }

      // 1. Selected item's special knob (facing / spotlight target)
      if (this.activeTab === "spotlight") {
        const selL = this.state.getSpotlight(this.state.selectedLightId);
        if (selL) {
          const [tx, ty] = this._w2s(selL.targetX, selL.targetZ, map);
          if (Math.hypot(px - tx, py - ty) <= hitR) {
            this.dragMode = "light_target";
            this.dragId = selL.id;
            return;
          }
        }
      } else if (this.activeTab === "member") {
        const selM = this.state.getMember(this.state.selectedMemberId);
        if (selM) {
          const [fx, fy] = this._facingPt(selM.x, selM.z, selM.facingDeg, 32, map);
          if (Math.hypot(px - fx, py - fy) <= (isTouch ? 24 : 13)) {
            this.dragMode = "member_facing";
            this.dragId = selM.id;
            return;
          }
        }
      } else if (this.activeTab === "equipment") {
        const selE = this.state.getEquipment(this.state.selectedEquipId);
        if (selE) {
          const [fx, fy] = this._facingPt(selE.x, selE.z, selE.facingDeg, 28, map);
          if (Math.hypot(px - fx, py - fy) <= (isTouch ? 24 : 13)) {
            this.dragMode = "equip_facing";
            this.dragId = selE.id;
            return;
          }
        }
      }

      // 2. Hit existing items (prioritize active tab)
      const hitLights = () => {
        for (let i = this.state.spotlights.length - 1; i >= 0; i--) {
          const sp = this.state.spotlights[i];
          const [sx, sy] = this._w2s(sp.x, sp.z, map);
          if (Math.hypot(px - sx, py - sy) <= hitR * 0.9) {
            this.state.selectedLightId = sp.id;
            this.dragMode = "light_pos";
            this.dragId = sp.id;
            this.callbacks.onSelectCategory("spotlight");
            this.render();
            return true;
          }
          if (this.activeTab === "spotlight") {
            const [tx, ty] = this._w2s(sp.targetX, sp.targetZ, map);
            if (Math.hypot(px - tx, py - ty) <= hitR * 0.9) {
              this.state.selectedLightId = sp.id;
              this.dragMode = "light_target";
              this.dragId = sp.id;
              this.callbacks.onSelectCategory("spotlight");
              this.render();
              return true;
            }
          }
        }
        return false;
      };

      const hitEquip = () => {
        for (let i = this.state.equipment.length - 1; i >= 0; i--) {
          const eq = this.state.equipment[i];
          const [sx, sy] = this._w2s(eq.x, eq.z, map);
          if (Math.hypot(px - sx, py - sy) <= hitR) {
            this.state.selectedEquipId = eq.id;
            this.dragMode = "equip";
            this.dragId = eq.id;
            this.callbacks.onSelectCategory("equipment");
            this.render();
            return true;
          }
        }
        return false;
      };

      const hitMembers = () => {
        for (let i = this.state.members.length - 1; i >= 0; i--) {
          const m = this.state.members[i];
          const [sx, sy] = this._w2s(m.x, m.z, map);
          if (Math.hypot(px - sx, py - sy) <= hitR + 3) {
            this.state.selectedMemberId = m.id;
            this.dragMode = "member";
            this.dragId = m.id;
            this.callbacks.onSelectCategory("member");
            this.render();
            return true;
          }
        }
        return false;
      };

      const order = {
        member: [hitMembers, hitEquip, hitLights],
        equipment: [hitEquip, hitMembers, hitLights],
        spotlight: [hitLights, hitMembers, hitEquip],
      }[this.activeTab];
      for (const fn of order) {
        if (fn()) return;
      }

      // 3. Audience camera marker
      const [cx, cy] = this._w2s(this.state.audienceViewX, this.state.audienceViewZ, map);
      if (Math.hypot(px - cx, py - cy) <= hitR) {
        this.dragMode = "audience_cam";
        return;
      }

      // 4. Empty area press: defer tap-to-place until pointerup (if user drags while zoomed, pan the map instead!)
      this.pendingTap = { startX: px, startY: py, x: px, y: py, moved: false };
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      this.activePointers.set(e.pointerId, { x: px, y: py });

      // 2-finger pinch-in / pinch-out + pan!
      if (this.activePointers.size >= 2) {
        const pts = [...this.activePointers.values()];
        const cx = (pts[0].x + pts[1].x) * 0.5;
        const cy = (pts[0].y + pts[1].y) * 0.5;
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this.prevPinchCenter && this.prevPinchDist && this.prevPinchDist > 8) {
          this.panX += cx - this.prevPinchCenter.x;
          this.panY += cy - this.prevPinchCenter.y;
          this._clampPan(rect.width, rect.height);
          const ratio = dist / this.prevPinchDist;
          if (ratio > 0.7 && ratio < 1.4) {
            this.zoomAt(ratio, cx, cy);
          } else {
            this.render();
          }
        }
        this.prevPinchCenter = { x: cx, y: cy };
        this.prevPinchDist = dist;
        return;
      }

      if (this.gestureWasMultiTouch) return;

      // Dragging empty canvas when zoomed pans smoothly instead of placing an item
      if (this.pendingTap) {
        const moveDist = Math.hypot(px - this.pendingTap.startX, py - this.pendingTap.startY);
        if (moveDist > 8) {
          this.pendingTap.moved = true;
          this.panX += px - this.pendingTap.x;
          this.panY += py - this.pendingTap.y;
          this._clampPan(rect.width, rect.height);
          this.render();
        }
        this.pendingTap.x = px;
        this.pendingTap.y = py;
        return;
      }

      if (!this.dragMode) return;

      if (this.dragMode === "pan_view" && this._panStart) {
        this.panX += px - this._panStart.x;
        this.panY += py - this._panStart.y;
        this._panStart = { x: px, y: py };
        this._clampPan(rect.width, rect.height);
        this.render();
        return;
      }

      const map = this._mapping(rect.width, rect.height);
      const [wx, wz] = this._s2w(px, py, map);
      const v = this.state.venue;

      if (this.dragMode === "member") {
        const m = this.state.getMember(this.dragId);
        if (m) {
          m.x = clamp(wx, 0.55, v.width - 0.55);
          m.z = clamp(wz, 0.65, Math.max(0.9, this.state.depthAtX(m.x) - 0.5));
        }
      } else if (this.dragMode === "member_facing") {
        const m = this.state.getMember(this.dragId);
        if (m) {
          const [cx, cy] = this._w2s(m.x, m.z, map);
          m.facingDeg = Math.round((Math.atan2(px - cx, py - cy) * 180) / Math.PI);
        }
      } else if (this.dragMode === "equip") {
        const eq = this.state.getEquipment(this.dragId);
        if (eq) {
          eq.x = clamp(wx, 0.45, v.width - 0.45);
          eq.z = clamp(wz, 0.45, v.depth - 0.45);
        }
      } else if (this.dragMode === "equip_facing") {
        const eq = this.state.getEquipment(this.dragId);
        if (eq) {
          const [cx, cy] = this._w2s(eq.x, eq.z, map);
          eq.facingDeg = Math.round((Math.atan2(px - cx, py - cy) * 180) / Math.PI);
        }
      } else if (this.dragMode === "light_pos") {
        const sp = this.state.getSpotlight(this.dragId);
        if (sp) {
          const ox = sp.x;
          const oz = sp.z;
          sp.x = clamp(wx, 0.4, v.width - 0.4);
          sp.z = clamp(wz, 0.4, v.depth - 0.4);
          if (!e.shiftKey) {
            sp.targetX = clamp(sp.targetX + (sp.x - ox), 0.3, v.width - 0.3);
            sp.targetZ = clamp(sp.targetZ + (sp.z - oz), 0.3, v.depth - 0.3);
          }
        }
      } else if (this.dragMode === "light_target") {
        const sp = this.state.getSpotlight(this.dragId);
        if (sp) {
          sp.targetX = clamp(wx, 0.3, v.width - 0.3);
          sp.targetZ = clamp(wz, 0.3, v.depth - 0.3);
        }
      } else if (this.dragMode === "audience_cam") {
        this.state.audienceViewX = clamp(wx, 0.7, v.width - 0.7);
        const minZ = Math.min(v.depth - 0.7, this.state.depthAtX(this.state.audienceViewX) + 0.9);
        this.state.audienceViewZ = clamp(wz, minZ, v.depth - 0.7);
      }

      this.render();
      this.callbacks.onItemsChanged();
    });

    const handleRelease = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.prevPinchCenter = null;
        this.prevPinchDist = null;
      }

      // Execute deferred single-finger tap-to-place only if no pinch or drag occurred!
      if (this.pendingTap && !this.pendingTap.moved && !this.gestureWasMultiTouch && this.activePointers.size === 0) {
        const rect = this.canvas.getBoundingClientRect();
        const px = this.pendingTap.startX;
        const py = this.pendingTap.startY;
        const map = this._mapping(rect.width, rect.height);
        const v = this.state.venue;

        if (px >= map.ox && px <= map.ox + map.rw && py >= map.oy && py <= map.oy + map.rh) {
          const [wx, wz] = this._s2w(px, py, map);
          if (this.tapToPlace) {
            if (this.activeTab === "spotlight") {
              const tx = wx + (v.width * 0.5 - wx) * 0.12;
              const tz = clamp(wz < this.state.boundary.baseDepth ? wz + 0.8 : this.state.boundary.baseDepth * 0.55, 0.8, v.depth - 0.6);
              this.state.addSpotlight(wx, wz, tx, tz, this.activeLightColor);
              this.state.clampAll();
              this.callbacks.onItemsChanged();
              this.render();
            } else if (this.activeTab === "equipment" && this.activePlaceEquip) {
              const facing = this.activePlaceEquip === "monitor" ? 180 : 0;
              this.state.addEquipment(this.activePlaceEquip, wx, wz, null, facing);
              this.state.clampAll();
              this.callbacks.onItemsChanged();
              this.render();
            } else if (this.activeTab === "member" && this.state.isOnStage(wx, wz, 0.35) && this.activePlaceRole) {
              this.state.addMember(this.activePlaceRole, wx, wz);
              this.state.clampAll();
              this.callbacks.onItemsChanged();
              this.render();
            } else if (wx >= 0.5 && wx <= v.width - 0.5 && wz >= this.state.depthAtX(wx) + 0.8 && wz <= v.depth - 0.5) {
              this.state.audienceViewX = wx;
              this.state.audienceViewZ = wz;
              this.callbacks.onItemsChanged();
              this.render();
            }
          } else if (wx >= 0.5 && wx <= v.width - 0.5 && wz >= this.state.depthAtX(wx) + 0.8 && wz <= v.depth - 0.5) {
            this.state.audienceViewX = wx;
            this.state.audienceViewZ = wz;
            this.callbacks.onItemsChanged();
            this.render();
          }
        }
      }

      if (this.activePointers.size === 0) {
        this.dragMode = null;
        this.dragId = null;
        this.pendingTap = null;
        this.gestureWasMultiTouch = false;
      }
    };

    this.canvas.addEventListener("pointerup", handleRelease);
    this.canvas.addEventListener("pointercancel", handleRelease);
  }

  render() {
    const { ctx, w, h } = setupHiDPI(this.canvas);
    ctx.fillStyle = "#0e1320";
    ctx.fillRect(0, 0, w, h);

    const map = this._mapping(w, h);
    const v = this.state.venue;
    const theme = this.state.theme;

    const fillPoly = (pts, style) => {
      ctx.beginPath();
      pts.forEach(([x, z], i) => {
        const [sx, sy] = this._w2s(x, z, map);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
      ctx.fillStyle = style;
      ctx.fill();
    };

    fillPoly(this.state.getAudiencePolygon(), "#161d30");
    const stGrad = ctx.createLinearGradient(map.ox, map.oy, map.ox, map.oy + this.state.maxStageDepth() * map.scale);
    stGrad.addColorStop(0, "#3a2c58");
    stGrad.addColorStop(1, "#2a3e62");
    fillPoly(this.state.getStagePolygon(), stGrad);

    // Grid
    const step = Math.max(v.width, v.depth) <= 18 ? 1 : 2;
    ctx.strokeStyle = "rgba(130, 155, 200, 0.15)";
    ctx.lineWidth = 1;
    for (let gx = step; gx < v.width; gx += step) {
      const sx = map.ox + gx * map.scale;
      ctx.beginPath();
      ctx.moveTo(sx, map.oy);
      ctx.lineTo(sx, map.oy + map.rh);
      ctx.stroke();
    }
    for (let gz = step; gz < v.depth; gz += step) {
      const sy = map.oy + gz * map.scale;
      ctx.beginPath();
      ctx.moveTo(map.ox, sy);
      ctx.lineTo(map.ox + map.rw, sy);
      ctx.stroke();
    }

    ctx.strokeStyle = "rgba(150, 175, 215, 0.75)";
    ctx.lineWidth = 2;
    ctx.strokeRect(map.ox, map.oy, map.rw, map.rh);

    // Stage boundary glow
    const bPts = this.state.getBoundaryPolyline().map(([x, z]) => this._w2s(x, z, map));
    ctx.beginPath();
    bPts.forEach(([sx, sy], i) => (i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy)));
    ctx.strokeStyle = theme.stageEdgeGlow;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Spotlight pools & beams
    for (const sp of this.state.spotlights) {
      const [lx, ly] = this._w2s(sp.x, sp.z, map);
      const [tx, ty] = this._w2s(sp.targetX, sp.targetZ, map);
      const isSel = this.activeTab === "spotlight" && sp.id === this.state.selectedLightId;
      const poolR = Math.max(11, sp.spread * map.scale * 0.72);

      ctx.save();
      ctx.beginPath();
      ctx.arc(tx, ty, poolR, 0, Math.PI * 2);
      ctx.fillStyle = sp.color + (isSel ? "44" : this.activeTab === "spotlight" ? "2d" : "18");
      ctx.fill();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = sp.color + (isSel ? "dd" : "66");
      ctx.lineWidth = isSel ? 1.8 : 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(tx, ty);
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = sp.color + (isSel ? "ee" : this.activeTab === "spotlight" ? "88" : "44");
      ctx.lineWidth = isSel ? 2 : 1.1;
      ctx.stroke();
      ctx.restore();

      if (this.activeTab === "spotlight") {
        ctx.beginPath();
        ctx.arc(tx, ty, isSel ? 7 : 5, 0, Math.PI * 2);
        ctx.fillStyle = isSel ? "#ffffff" : sp.color;
        ctx.fill();
        ctx.strokeStyle = "#0e1320";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    // Equipment
    for (const eq of this.state.equipment) {
      const [ex, ey] = this._w2s(eq.x, eq.z, map);
      const isSel = this.activeTab === "equipment" && eq.id === this.state.selectedEquipId;
      const info = EQUIPMENT_DEFAULTS[eq.equipType] || EQUIPMENT_DEFAULTS.monitor;

      if (isSel) {
        const [fx, fy] = this._facingPt(eq.x, eq.z, eq.facingDeg, 28, map);
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(fx, fy);
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(fx, fy, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = "#ffd166";
        ctx.fill();
      }

      const br = 12 * clamp(eq.scale, 0.85, 1.25);
      drawRoundRect(ctx, ex - br, ey - br * 0.8, br * 2, br * 1.6, 4);
      ctx.fillStyle = info.color;
      ctx.fill();
      ctx.strokeStyle = isSel ? "#ffd166" : "rgba(215, 230, 250, 0.7)";
      ctx.lineWidth = isSel ? 2.2 : 1.2;
      ctx.stroke();
      ctx.font = "700 9px 'Yu Gothic UI', system-ui, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(info.short, ex, ey + 0.5);
    }

    // Audience camera marker + FOV cone
    const [camX, camY] = this._w2s(this.state.audienceViewX, this.state.audienceViewZ, map);
    const [scX, scY] = this._w2s(v.width * 0.5, this.state.boundary.baseDepth * 0.5, map);
    const ang = Math.atan2(scY - camY, scX - camX);
    const coneLen = 44;
    const spread = (28 * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(camX, camY);
    ctx.lineTo(camX + Math.cos(ang - spread) * coneLen, camY + Math.sin(ang - spread) * coneLen);
    ctx.lineTo(camX + Math.cos(ang + spread) * coneLen, camY + Math.sin(ang + spread) * coneLen);
    ctx.closePath();
    ctx.fillStyle = "rgba(72, 202, 228, 0.2)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(camX, camY, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = "#48cae4";
    ctx.fill();
    ctx.strokeStyle = "#0c101c";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = "700 10px 'Yu Gothic UI', system-ui, sans-serif";
    ctx.fillStyle = "#b4f0ff";
    ctx.textAlign = "center";
    ctx.fillText("客席カメラ", camX, camY + 18);

    // Band Members
    for (const m of this.state.members) {
      const [mx, my] = this._w2s(m.x, m.z, map);
      const isSel = this.activeTab === "member" && m.id === this.state.selectedMemberId;
      const bt = BODY_TYPE_DEFAULTS[m.bodyType] || BODY_TYPE_DEFAULTS.standard;
      const rad = bt.radius2d;
      const [fx, fy] = this._facingPt(m.x, m.z, m.facingDeg, 32, map);

      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(fx, fy);
      ctx.strokeStyle = isSel ? "#ffd166" : "rgba(220, 232, 248, 0.65)";
      ctx.lineWidth = isSel ? 2.4 : 1.8;
      ctx.stroke();

      if (isSel) {
        ctx.beginPath();
        ctx.arc(mx, my, rad + 6, 0, Math.PI * 2);
        ctx.fillStyle = m.color + "33";
        ctx.fill();
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(fx, fy, 6, 0, Math.PI * 2);
        ctx.fillStyle = "#ffd166";
        ctx.fill();
        ctx.strokeStyle = "#0e1320";
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(mx, my, rad, 0, Math.PI * 2);
      ctx.fillStyle = m.color;
      ctx.fill();
      ctx.strokeStyle = isSel ? "#ffffff" : "#111624";
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.font = "700 10px 'Yu Gothic UI', system-ui, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ROLE_DEFAULTS[m.role]?.short || "M", mx, my + 0.5);
      drawPill(ctx, mx, my - rad - 13, m.name, m.color);
    }

    // Spotlight lamps on top
    for (const sp of this.state.spotlights) {
      const [lx, ly] = this._w2s(sp.x, sp.z, map);
      const isSel = this.activeTab === "spotlight" && sp.id === this.state.selectedLightId;
      const r = isSel ? 10 : 7.8;
      ctx.beginPath();
      ctx.arc(lx, ly, r + 5, 0, Math.PI * 2);
      ctx.fillStyle = sp.color + "44";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fillStyle = sp.color;
      ctx.fill();
      ctx.strokeStyle = isSel ? "#ffffff" : "#0e1320";
      ctx.lineWidth = isSel ? 2.4 : 1.5;
      ctx.stroke();
      if (this.activeTab === "spotlight") {
        drawPill(ctx, lx, ly - r - 12, sp.name, sp.color);
      }
    }
  }
}
