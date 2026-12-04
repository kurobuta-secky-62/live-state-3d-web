import {
  BODY_TYPE_DEFAULTS,
  EQUIPMENT_DEFAULTS,
  LIGHTING_THEMES,
  ROLE_DEFAULTS,
  SPECIFIC_LIVE_HOUSES,
  SPOTLIGHT_SWATCHES,
  VENUE_PRESETS,
  SimulationState,
} from "./state.js?v=7";
import { BoundaryEditor2D, PlacementEditor2D, SchematicPreview2D } from "./editors2d.js?v=7";
import { ConcertViewport3D } from "./engine3d.js?v=7";

const state = new SimulationState();
state.loadFromLocalStorage();

let currentStep = 0;
let aud3D = null;
let band3D = null;
let animFrameId = null;

// DOM references
const stepTabs = [...document.querySelectorAll(".step-tab")];
const stepPanels = [...document.querySelectorAll(".step-panel")];
const footerSummary = document.getElementById("footer-summary");
const btnPrev = document.getElementById("btn-prev");
const btnNext = document.getElementById("btn-next");

// 2D Editors
const schematic2D = new SchematicPreview2D(document.getElementById("canvas-schematic"), state);
const boundary2D = new BoundaryEditor2D(
  document.getElementById("canvas-boundary"),
  state,
  () => {
    onVenueOrBoundaryChanged();
    syncStep2();
    persistAndSummarize();
  },
  (z) => {
    document.getElementById("btn-bnd-zoom-reset").textContent = `${Math.round(z * 100)}%`;
  }
);
const placement2D = new PlacementEditor2D(document.getElementById("canvas-placement"), state, {
  onItemsChanged: () => {
    state.hasManualLayoutEdits = true;
    syncStep3();
    persistAndSummarize();
  },
  onSelectCategory: (cat) => {
    switchSubTab(cat);
    syncStep3();
  },
  onZoomChanged: (z) => {
    document.getElementById("btn-map-zoom-reset").textContent = `${Math.round(z * 100)}%`;
  },
});

function onVenueOrBoundaryChanged() {
  if (!state.hasManualLayoutEdits) {
    state.fitLayoutToVenueAndBoundary();
  } else {
    state.clampAll();
  }
}

function persistAndSummarize() {
  state.saveToLocalStorage();
  const v = state.venue;
  footerSummary.textContent =
    `会場 ${v.width.toFixed(1)}×${v.depth.toFixed(1)}×H${v.height.toFixed(1)}m ｜ ` +
    `メンバー ${state.members.length}名 ｜ 機材 ${state.equipment.length}点 ｜ ライト ${state.spotlights.length}灯 ｜ 収容目安 約${state.estimateCapacity()}人`;
}

// =====================================================================
// Populate Static Dropdowns & Palettes
// =====================================================================
function initStaticControls() {
  // Venue presets
  const vpGrid = document.getElementById("venue-preset-grid");
  const selSpecificVenue = document.getElementById("sel-specific-venue");
  const venueNoteEl = document.getElementById("specific-venue-note");

  for (const p of VENUE_PRESETS) {
    const btn = document.createElement("button");
    btn.className = "btn btn-sm";
    btn.textContent = p.name;
    btn.addEventListener("click", () => {
      state.venue.width = p.width;
      state.venue.depth = p.depth;
      state.venue.height = p.height;
      state.venue.stageHeight = p.stageHeight;
      state.boundary.style = "straight";
      state.boundary.baseDepth = p.stageDepth;
      selSpecificVenue.value = "";
      venueNoteEl.classList.add("hidden");
      onVenueOrBoundaryChanged();
      syncStep1();
      persistAndSummarize();
    });
    vpGrid.appendChild(btn);
  }

  // Specific Japanese live houses dropdown grouped by region with prefecture names
  const regionMap = new Map();
  for (const vh of SPECIFIC_LIVE_HOUSES) {
    if (!regionMap.has(vh.region)) {
      const og = document.createElement("optgroup");
      og.label = vh.region;
      regionMap.set(vh.region, og);
      selSpecificVenue.appendChild(og);
    }
    const opt = document.createElement("option");
    opt.value = vh.id;
    opt.textContent = `【${vh.pref}】${vh.name} (${vh.capacity})`;
    regionMap.get(vh.region).appendChild(opt);
  }

  selSpecificVenue.addEventListener("change", () => {
    const vh = SPECIFIC_LIVE_HOUSES.find((item) => item.id === selSpecificVenue.value);
    if (!vh) {
      venueNoteEl.classList.add("hidden");
      return;
    }
    state.venue.width = vh.width;
    state.venue.depth = vh.depth;
    state.venue.height = vh.height;
    state.venue.stageHeight = vh.stageHeight;
    state.boundary.style = "straight";
    state.boundary.baseDepth = vh.stageDepth;
    venueNoteEl.innerHTML =
      `<strong>【${vh.pref}】${vh.name}</strong>（収容: ${vh.capacity}）<br>` +
      `${vh.note}<br>` +
      `<span style="color:#7e96bc;">※非公開寸法は公式キャパ・図面傾向からの近似値です。</span>`;
    venueNoteEl.classList.remove("hidden");
    onVenueOrBoundaryChanged();
    syncStep1();
    persistAndSummarize();
  });

  // Lighting themes (Step 1 & Step 4)
  for (const selId of ["sel-theme-step1", "sel-theme-step4"]) {
    const sel = document.getElementById(selId);
    for (const [k, t] of Object.entries(LIGHTING_THEMES)) {
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = t.name;
      sel.appendChild(opt);
    }
  }

  // Member roles & body types
  const rolePalette = document.getElementById("role-palette");
  const selMRole = document.getElementById("sel-m-role");
  for (const [role, info] of Object.entries(ROLE_DEFAULTS)) {
    const btn = document.createElement("button");
    btn.className = "btn btn-sm role-pick-btn";
    btn.dataset.role = role;
    btn.textContent = `+ ${info.labelJa}`;
    btn.addEventListener("click", () => {
      placement2D.activePlaceRole = role;
      placement2D.tapToPlace = true;
      updateTapToggleUI();
      updatePaletteHighlights();
    });
    rolePalette.appendChild(btn);

    const opt = document.createElement("option");
    opt.value = role;
    opt.textContent = `${info.labelJa} (${role})`;
    selMRole.appendChild(opt);
  }

  const selMBody = document.getElementById("sel-m-body");
  for (const [bt, info] of Object.entries(BODY_TYPE_DEFAULTS)) {
    const opt = document.createElement("option");
    opt.value = bt;
    opt.textContent = info.labelJa;
    selMBody.appendChild(opt);
  }

  // Equipment palette & dropdown
  const equipPalette = document.getElementById("equip-palette");
  const selEType = document.getElementById("sel-e-type");
  for (const [et, info] of Object.entries(EQUIPMENT_DEFAULTS)) {
    const btn = document.createElement("button");
    btn.className = "btn btn-sm equip-pick-btn";
    btn.dataset.equip = et;
    btn.textContent = `+ ${info.labelJa}`;
    btn.addEventListener("click", () => {
      placement2D.activePlaceEquip = et;
      placement2D.tapToPlace = true;
      updateTapToggleUI();
      updatePaletteHighlights();
    });
    equipPalette.appendChild(btn);

    const opt = document.createElement("option");
    opt.value = et;
    opt.textContent = info.labelJa;
    selEType.appendChild(opt);
  }

  // Spotlight color swatches
  const swGrid = document.getElementById("light-swatches");
  for (const [name, hex] of SPOTLIGHT_SWATCHES) {
    const btn = document.createElement("button");
    btn.className = "swatch-btn";
    btn.textContent = name;
    btn.style.backgroundColor = hex;
    btn.addEventListener("click", () => {
      placement2D.activeLightColor = hex;
      const sp = state.getSpotlight(state.selectedLightId);
      if (sp) {
        sp.color = hex;
        syncStep3();
        persistAndSummarize();
      }
    });
    swGrid.appendChild(btn);
  }

  updatePaletteHighlights();
}

function updatePaletteHighlights() {
  document.querySelectorAll(".role-pick-btn").forEach((b) => {
    b.classList.toggle("active-pick", b.dataset.role === placement2D.activePlaceRole);
  });
  document.querySelectorAll(".equip-pick-btn").forEach((b) => {
    b.classList.toggle("active-pick", b.dataset.equip === placement2D.activePlaceEquip);
  });
}

function updateTapToggleUI() {
  const btn = document.getElementById("btn-tap-place-toggle");
  btn.textContent = placement2D.tapToPlace ? "タップ追加: ON" : "タップ追加: OFF (移動のみ)";
  btn.classList.toggle("btn-accent", placement2D.tapToPlace);
}

// =====================================================================
// Step 1 Bindings & Sync
// =====================================================================
const inpW = document.getElementById("inp-venue-w");
const inpD = document.getElementById("inp-venue-d");
const inpH = document.getElementById("inp-venue-h");
const inpSH = document.getElementById("inp-stage-h");
const selTheme1 = document.getElementById("sel-theme-step1");
const rngDens = document.getElementById("rng-density");
const lblDens = document.getElementById("lbl-density");

function setInputIfIdle(el, value) {
  if (document.activeElement !== el) {
    el.value = value;
  }
}

function syncStep1() {
  const v = state.venue;
  setInputIfIdle(inpW, v.width);
  setInputIfIdle(inpD, v.depth);
  setInputIfIdle(inpH, v.height);
  setInputIfIdle(inpSH, v.stageHeight);
  selTheme1.value = v.themeKey;
  const pct = Math.round(v.audienceDensity * 100);
  rngDens.value = pct;
  lblDens.textContent = `${pct}%`;
  schematic2D.render();
}

for (const el of [inpW, inpD, inpH, inpSH, selTheme1, rngDens]) {
  el.addEventListener("input", () => {
    const wVal = parseFloat(inpW.value);
    const dVal = parseFloat(inpD.value);
    const shVal = parseFloat(inpSH.value);
    const hVal = parseFloat(inpH.value);
    if (Number.isFinite(wVal) && wVal >= 4 && wVal <= 60) state.venue.width = wVal;
    if (Number.isFinite(dVal) && dVal >= 6 && dVal <= 80) state.venue.depth = dVal;
    if (Number.isFinite(shVal) && shVal >= 0 && shVal <= 2.5) state.venue.stageHeight = shVal;
    if (Number.isFinite(hVal) && hVal >= 2.8 && hVal <= 25) state.venue.height = Math.max(state.venue.stageHeight + 2.2, hVal);
    state.venue.themeKey = selTheme1.value;
    state.venue.audienceDensity = (parseInt(rngDens.value, 10) || 0) / 100;
    lblDens.textContent = `${rngDens.value}%`;
    onVenueOrBoundaryChanged();
    schematic2D.render();
    persistAndSummarize();
  });
  el.addEventListener("change", () => {
    const wVal = parseFloat(inpW.value);
    const dVal = parseFloat(inpD.value);
    const shVal = parseFloat(inpSH.value);
    const hVal = parseFloat(inpH.value);
    state.venue.width = Math.max(4, Math.min(60, Number.isFinite(wVal) ? wVal : state.venue.width));
    state.venue.depth = Math.max(6, Math.min(80, Number.isFinite(dVal) ? dVal : state.venue.depth));
    state.venue.stageHeight = Math.max(0, Math.min(2.5, Number.isFinite(shVal) ? shVal : state.venue.stageHeight));
    state.venue.height = Math.max(state.venue.stageHeight + 2.2, Math.min(25, Number.isFinite(hVal) ? hVal : state.venue.height));
    onVenueOrBoundaryChanged();
    inpW.value = state.venue.width;
    inpD.value = state.venue.depth;
    inpSH.value = state.venue.stageHeight;
    inpH.value = state.venue.height;
    schematic2D.render();
    persistAndSummarize();
  });
}

// =====================================================================
// Step 2 Bindings & Sync
// =====================================================================
const inpBaseD = document.getElementById("inp-base-depth");
const inpThrustLen = document.getElementById("inp-thrust-len");
const inpThrustW = document.getElementById("inp-thrust-w");
const inpBulge = document.getElementById("inp-curve-bulge");
const boundaryStats = document.getElementById("boundary-stats");

function syncStep2() {
  state.clampBoundary();
  const b = state.boundary;
  document.querySelectorAll('input[name="boundary-style"]').forEach((r) => {
    r.checked = r.value === b.style;
  });
  setInputIfIdle(inpBaseD, b.baseDepth.toFixed(2));
  setInputIfIdle(inpThrustLen, b.thrustLength.toFixed(2));
  setInputIfIdle(inpThrustW, Math.round(b.thrustWidthRatio * 100));
  setInputIfIdle(inpBulge, b.curveBulge.toFixed(2));

  document.getElementById("wrap-thrust-len").classList.toggle("hidden", b.style !== "thrust");
  document.getElementById("wrap-thrust-w").classList.toggle("hidden", b.style !== "thrust");
  document.getElementById("wrap-curve-bulge").classList.toggle("hidden", b.style !== "curved");
  document.getElementById("custom-boundary-actions").classList.toggle("hidden", b.style !== "custom");

  const stA = state.stageArea();
  const audA = state.audienceArea();
  const ratio = (stA / Math.max(0.1, state.venue.width * state.venue.depth)) * 100;
  boundaryStats.innerHTML =
    `• ステージ面積: <strong>${stA.toFixed(1)} m²</strong> (${ratio.toFixed(0)}%)<br>` +
    `• 客席エリア面積: <strong>${audA.toFixed(1)} m²</strong><br>` +
    `• ステージ最大奥行: <strong>${state.maxStageDepth().toFixed(1)} m</strong><br>` +
    `• 推定収容人数: <strong>約 ${state.estimateCapacity()} 人</strong>`;
  boundary2D.render();
}

document.querySelectorAll('input[name="boundary-style"]').forEach((r) => {
  r.addEventListener("change", () => {
    if (!r.checked) return;
    state.boundary.style = r.value;
    onVenueOrBoundaryChanged();
    syncStep2();
    persistAndSummarize();
  });
});

for (const el of [inpBaseD, inpThrustLen, inpThrustW, inpBulge]) {
  el.addEventListener("input", () => {
    const bd = parseFloat(inpBaseD.value);
    const tl = parseFloat(inpThrustLen.value);
    const tw = parseFloat(inpThrustW.value);
    const bg = parseFloat(inpBulge.value);
    if (Number.isFinite(bd)) state.boundary.baseDepth = bd;
    if (Number.isFinite(tl)) state.boundary.thrustLength = tl;
    if (Number.isFinite(tw)) state.boundary.thrustWidthRatio = tw / 100;
    if (Number.isFinite(bg)) state.boundary.curveBulge = bg;
    onVenueOrBoundaryChanged();
    syncStep2();
    persistAndSummarize();
  });
  el.addEventListener("change", () => {
    onVenueOrBoundaryChanged();
    inpBaseD.value = state.boundary.baseDepth.toFixed(2);
    inpThrustLen.value = state.boundary.thrustLength.toFixed(2);
    inpThrustW.value = Math.round(state.boundary.thrustWidthRatio * 100);
    inpBulge.value = state.boundary.curveBulge.toFixed(2);
    syncStep2();
    persistAndSummarize();
  });
}

document.getElementById("btn-bnd-zoom-in").addEventListener("click", () => boundary2D.zoomByStep(1.28));
document.getElementById("btn-bnd-zoom-out").addEventListener("click", () => boundary2D.zoomByStep(1 / 1.28));
document.getElementById("btn-bnd-zoom-reset").addEventListener("click", () => boundary2D.resetZoom());

document.getElementById("btn-custom-del-point").addEventListener("click", () => {
  const pts = state.boundary.customPoints;
  const idx = state.selectedCustomPointIdx;
  if (idx !== null && idx > 0 && idx < pts.length - 1) {
    pts.splice(idx, 1);
    state.selectedCustomPointIdx = null;
    onVenueOrBoundaryChanged();
    syncStep2();
    persistAndSummarize();
  }
});

// =====================================================================
// Step 3 Bindings & Sync
// =====================================================================
function switchSubTab(tab) {
  placement2D.activeTab = tab;
  document.querySelectorAll(".sub-tab").forEach((b) => b.classList.toggle("active", b.dataset.subtab === tab));
  document.querySelectorAll(".subtab-pane").forEach((p) => p.classList.toggle("active", p.id === `subtab-${tab}`));
  const hints = {
    member: "ピンチで拡大縮小 / ドラッグ移動 / 黄色ノブ回転",
    equipment: "ピンチで拡大縮小 / タップで機材配置 / ドラッグ移動",
    spotlight: "ピンチで拡大縮小 / 標的ドラッグで照射先変更",
  };
  document.getElementById("placement-hint-badge").textContent = hints[tab];
  placement2D.render();
}

document.querySelectorAll(".sub-tab").forEach((btn) => {
  btn.addEventListener("click", () => switchSubTab(btn.dataset.subtab));
});

document.getElementById("btn-tap-place-toggle").addEventListener("click", () => {
  placement2D.tapToPlace = !placement2D.tapToPlace;
  updateTapToggleUI();
});

document.getElementById("btn-auto-fit").addEventListener("click", () => {
  state.fitLayoutToVenueAndBoundary();
  state.hasManualLayoutEdits = false;
  syncStep3();
  persistAndSummarize();
});

document.getElementById("btn-map-zoom-in").addEventListener("click", () => placement2D.zoomByStep(1.28));
document.getElementById("btn-map-zoom-out").addEventListener("click", () => placement2D.zoomByStep(1 / 1.28));
document.getElementById("btn-map-zoom-reset").addEventListener("click", () => placement2D.resetZoom());

// Presets in Step 3
document.querySelectorAll("[data-band-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.applyBandPreset(btn.dataset.bandPreset);
    syncStep3();
    persistAndSummarize();
  });
});
document.querySelectorAll("[data-equip-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.applyEquipmentPreset(btn.dataset.equipPreset);
    syncStep3();
    persistAndSummarize();
  });
});
document.querySelectorAll("[data-light-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.applySpotlightPreset(btn.dataset.lightPreset);
    syncStep3();
    persistAndSummarize();
  });
});

// Member inspector
const inpMName = document.getElementById("inp-m-name");
const selMRole = document.getElementById("sel-m-role");
const selMBody = document.getElementById("sel-m-body");
const inpMHeight = document.getElementById("inp-m-height");
const inpMFacing = document.getElementById("inp-m-facing");
const inpMColor = document.getElementById("inp-m-color");

for (const el of [inpMName, selMRole, selMBody, inpMHeight, inpMFacing, inpMColor]) {
  el.addEventListener("input", () => {
    const m = state.getMember(state.selectedMemberId);
    if (!m) return;
    m.name = inpMName.value.trim() || m.role;
    if (selMRole.value !== m.role) {
      m.role = selMRole.value;
      m.color = ROLE_DEFAULTS[m.role].color;
      inpMColor.value = m.color;
    } else {
      m.color = inpMColor.value;
    }
    m.bodyType = selMBody.value;
    const cmVal = parseFloat(inpMHeight.value);
    if (Number.isFinite(cmVal) && cmVal >= 120 && cmVal <= 220) {
      m.height = cmVal / 100;
    }
    const fVal = parseFloat(inpMFacing.value);
    if (Number.isFinite(fVal)) {
      m.facingDeg = Math.max(-180, Math.min(180, fVal));
    }
    syncStep3();
    persistAndSummarize();
  });
}
inpMHeight.addEventListener("change", () => {
  const m = state.getMember(state.selectedMemberId);
  if (!m) return;
  const cmVal = parseFloat(inpMHeight.value);
  const clampedCm = Math.round(Math.max(120, Math.min(220, Number.isFinite(cmVal) ? cmVal : m.height * 100)));
  m.height = clampedCm / 100;
  inpMHeight.value = String(clampedCm);
  syncStep3();
  persistAndSummarize();
});
inpMFacing.addEventListener("change", () => {
  const m = state.getMember(state.selectedMemberId);
  if (!m) return;
  const fVal = parseFloat(inpMFacing.value);
  m.facingDeg = Math.round(Math.max(-180, Math.min(180, Number.isFinite(fVal) ? fVal : m.facingDeg)));
  inpMFacing.value = String(m.facingDeg);
  syncStep3();
  persistAndSummarize();
});
document.getElementById("btn-m-delete").addEventListener("click", () => {
  const idx = state.members.findIndex((m) => m.id === state.selectedMemberId);
  if (idx >= 0) {
    state.members.splice(idx, 1);
    state.selectedMemberId = state.members[0]?.id ?? null;
    syncStep3();
    persistAndSummarize();
  }
});

// Equipment inspector
const inpEName = document.getElementById("inp-e-name");
const selEType = document.getElementById("sel-e-type");
const inpEFacing = document.getElementById("inp-e-facing");
const inpEScale = document.getElementById("inp-e-scale");

for (const el of [inpEName, selEType, inpEFacing, inpEScale]) {
  el.addEventListener("input", () => {
    const eq = state.getEquipment(state.selectedEquipId);
    if (!eq) return;
    eq.name = inpEName.value.trim() || EQUIPMENT_DEFAULTS[eq.equipType].labelJa;
    eq.equipType = selEType.value;
    const fVal = parseFloat(inpEFacing.value);
    if (Number.isFinite(fVal)) eq.facingDeg = Math.max(-180, Math.min(180, fVal));
    const sVal = parseFloat(inpEScale.value);
    if (Number.isFinite(sVal) && sVal >= 0.6 && sVal <= 1.8) eq.scale = sVal;
    syncStep3();
    persistAndSummarize();
  });
}
inpEScale.addEventListener("change", () => {
  const eq = state.getEquipment(state.selectedEquipId);
  if (!eq) return;
  const sVal = parseFloat(inpEScale.value);
  eq.scale = Math.max(0.6, Math.min(1.8, Number.isFinite(sVal) ? sVal : eq.scale));
  inpEScale.value = eq.scale.toFixed(1);
  syncStep3();
  persistAndSummarize();
});
document.getElementById("btn-e-delete").addEventListener("click", () => {
  const idx = state.equipment.findIndex((e) => e.id === state.selectedEquipId);
  if (idx >= 0) {
    state.equipment.splice(idx, 1);
    state.selectedEquipId = state.equipment[0]?.id ?? null;
    syncStep3();
    persistAndSummarize();
  }
});

// Spotlight inspector
const inpLName = document.getElementById("inp-l-name");
const inpLColor = document.getElementById("inp-l-color");
const inpLSpread = document.getElementById("inp-l-spread");
const rngLInt = document.getElementById("rng-l-int");
const lblLInt = document.getElementById("lbl-l-int");

for (const el of [inpLName, inpLColor, inpLSpread, rngLInt]) {
  el.addEventListener("input", () => {
    const sp = state.getSpotlight(state.selectedLightId);
    if (!sp) return;
    sp.name = inpLName.value.trim() || `Spot ${sp.id}`;
    sp.color = inpLColor.value;
    placement2D.activeLightColor = sp.color;
    const spVal = parseFloat(inpLSpread.value);
    if (Number.isFinite(spVal) && spVal >= 0.45 && spVal <= 3.5) sp.spread = spVal;
    sp.intensity = (parseInt(rngLInt.value, 10) || 85) / 100;
    lblLInt.textContent = `${rngLInt.value}%`;
    syncStep3();
    persistAndSummarize();
  });
}
inpLSpread.addEventListener("change", () => {
  const sp = state.getSpotlight(state.selectedLightId);
  if (!sp) return;
  const spVal = parseFloat(inpLSpread.value);
  sp.spread = Math.max(0.45, Math.min(3.5, Number.isFinite(spVal) ? spVal : sp.spread));
  inpLSpread.value = sp.spread.toFixed(2);
  syncStep3();
  persistAndSummarize();
});
document.getElementById("btn-l-delete").addEventListener("click", () => {
  const idx = state.spotlights.findIndex((s) => s.id === state.selectedLightId);
  if (idx >= 0) {
    state.spotlights.splice(idx, 1);
    state.selectedLightId = state.spotlights[0]?.id ?? null;
    syncStep3();
    persistAndSummarize();
  }
});

function syncStep3() {
  state.clampAll();

  // Member list
  const mList = document.getElementById("member-list");
  mList.innerHTML = "";
  for (const m of state.members) {
    const row = document.createElement("div");
    row.className = `item-row${m.id === state.selectedMemberId ? " selected" : ""}`;
    const btShort = BODY_TYPE_DEFAULTS[m.bodyType].labelJa.split(" ")[0];
    row.innerHTML = `<span style="display:flex;align-items:center;gap:6px;"><span class="item-dot" style="background:${m.color}"></span>${m.name} (${ROLE_DEFAULTS[m.role].labelJa}・${btShort})</span><span>${m.x.toFixed(1)}, ${m.z.toFixed(1)}m</span>`;
    row.addEventListener("click", () => {
      state.selectedMemberId = m.id;
      syncStep3();
    });
    mList.appendChild(row);
  }
  const selM = state.getMember(state.selectedMemberId);
  document.getElementById("member-inspector").classList.toggle("hidden", !selM);
  if (selM) {
    setInputIfIdle(inpMName, selM.name);
    selMRole.value = selM.role;
    selMBody.value = selM.bodyType;
    setInputIfIdle(inpMHeight, String(Math.round(selM.height * 100)));
    setInputIfIdle(inpMFacing, String(selM.facingDeg));
    inpMColor.value = selM.color;
  }

  // Equipment list
  const eList = document.getElementById("equip-list");
  eList.innerHTML = "";
  for (const eq of state.equipment) {
    const info = EQUIPMENT_DEFAULTS[eq.equipType];
    const row = document.createElement("div");
    row.className = `item-row${eq.id === state.selectedEquipId ? " selected" : ""}`;
    row.innerHTML = `<span style="display:flex;align-items:center;gap:6px;"><span class="item-dot" style="background:${info.color}"></span>${eq.name}</span><span>${eq.x.toFixed(1)}, ${eq.z.toFixed(1)}m</span>`;
    row.addEventListener("click", () => {
      state.selectedEquipId = eq.id;
      syncStep3();
    });
    eList.appendChild(row);
  }
  const selE = state.getEquipment(state.selectedEquipId);
  document.getElementById("equip-inspector").classList.toggle("hidden", !selE);
  if (selE) {
    setInputIfIdle(inpEName, selE.name);
    selEType.value = selE.equipType;
    setInputIfIdle(inpEFacing, String(selE.facingDeg));
    setInputIfIdle(inpEScale, selE.scale.toFixed(1));
  }

  // Spotlight list
  const lList = document.getElementById("light-list");
  lList.innerHTML = "";
  for (const sp of state.spotlights) {
    const row = document.createElement("div");
    row.className = `item-row${sp.id === state.selectedLightId ? " selected" : ""}`;
    row.innerHTML = `<span style="display:flex;align-items:center;gap:6px;"><span class="item-dot" style="background:${sp.color}"></span>${sp.name} (${sp.color.toUpperCase()})</span><span>${sp.x.toFixed(1)}, ${sp.z.toFixed(1)}m</span>`;
    row.addEventListener("click", () => {
      state.selectedLightId = sp.id;
      syncStep3();
    });
    lList.appendChild(row);
  }
  const selL = state.getSpotlight(state.selectedLightId);
  document.getElementById("light-inspector").classList.toggle("hidden", !selL);
  if (selL) {
    setInputIfIdle(inpLName, selL.name);
    inpLColor.value = selL.color;
    setInputIfIdle(inpLSpread, selL.spread.toFixed(2));
    const pct = Math.round(selL.intensity * 100);
    rngLInt.value = pct;
    lblLInt.textContent = `${pct}%`;
  }

  placement2D.render();
}

// =====================================================================
// Step 4: Dual 3D Simulation (Three.js)
// =====================================================================
function ensure3DEngines() {
  if (!aud3D) {
    aud3D = new ConcertViewport3D(
      document.getElementById("mount-aud-3d"),
      document.getElementById("labels-aud-3d"),
      document.getElementById("hud-aud-3d"),
      "客席からの3D視点"
    );
  }
  if (!band3D) {
    band3D = new ConcertViewport3D(
      document.getElementById("mount-band-3d"),
      document.getElementById("labels-band-3d"),
      document.getElementById("hud-band-3d"),
      "バンドメンバー視点"
    );
  }
  // On narrow phones, default to full-width Audience View with 1-tap toggle to Band / Dual!
  if (window.innerWidth <= 700 && !document.getElementById("viewports-grid").dataset.userPicked) {
    setViewportLayout("audience", false);
  }
}

function setupAudienceCamera() {
  if (!aud3D) return;
  const v = state.venue;
  const ax = state.audienceViewX;
  const az = state.audienceViewZ;
  const ay = v.audienceMode === "seated" ? 1.20 : state.audienceEyeHeight;
  const tx = v.width * 0.5;
  const ty = v.stageHeight + 1.45;
  const tz = Math.max(1.0, state.boundary.baseDepth * 0.55);

  aud3D.title = v.audienceMode === "seated" ? "客席からの3D視点 (着席)" : "客席からの3D視点 (立ち見)";
  apply3DOptions(aud3D);
  aud3D.setScene(state, null, [ax, az]);
  aud3D.configureCamera("fps", [ax, ay, az], [tx, ty, tz], 58);
  document.getElementById("btn-aud-mode").textContent = "俯瞰3D";
}

function setupBandCamera() {
  if (!band3D) return;
  const v = state.venue;
  const sel = document.getElementById("sel-band-member");
  const mid = parseInt(sel.value, 10);
  const member = Number.isFinite(mid) && mid > 0 ? state.getMember(mid) : null;

  apply3DOptions(band3D);
  if (member) {
    const mx = member.x;
    const mz = member.z;
    const my = v.stageHeight + state.memberEyeOffset(member);
    const rad = (member.facingDeg * Math.PI) / 180;
    const lookDist = Math.max(6.0, v.depth - mz);
    const tx = mx + Math.sin(rad) * lookDist;
    const tz = mz + Math.cos(rad) * lookDist;
    const ty = Math.max(1.2, my - 0.55);
    band3D.title = `バンド視点: ${member.name} (${ROLE_DEFAULTS[member.role].labelJa})`;
    band3D.setScene(state, member.id, null);
    band3D.configureCamera("fps", [mx, my, mz], [tx, ty, tz], 64);
  } else {
    const mx = v.width * 0.5;
    const mz = Math.max(1.5, state.boundary.baseDepth * 0.55);
    const my = v.stageHeight + 1.58;
    band3D.title = "バンド視点: ステージ中央";
    band3D.setScene(state, null, null);
    band3D.configureCamera("fps", [mx, my, mz], [v.width * 0.5, 1.5, v.depth * 0.75], 64);
  }
  document.getElementById("btn-band-mode").textContent = "俯瞰3D";
}

function apply3DOptions(vp) {
  vp.options.showSpotlights = document.getElementById("chk-3d-spots").checked;
  vp.options.showAudience = document.getElementById("chk-3d-audience").checked;
  vp.options.showLabels = document.getElementById("chk-3d-labels").checked;
  vp.options.effectPenlight = document.getElementById("chk-3d-penlight").checked;
  vp.options.effectJump = document.getElementById("chk-3d-jump").checked;
  vp.options.effectWave = document.getElementById("chk-3d-wave").checked;
}

function syncStep4() {
  ensure3DEngines();
  state.clampAll();

  document.getElementById("sel-theme-step4").value = state.venue.themeKey;
  document.getElementById("sel-3d-seating").value = state.venue.audienceMode || "standing";
  document.getElementById("sel-3d-charstyle").value = state.venue.characterStyle || "human";
  document.getElementById("chk-3d-penlight").checked = state.venue.effectPenlight !== false;
  document.getElementById("chk-3d-jump").checked = Boolean(state.venue.effectJump);
  document.getElementById("chk-3d-wave").checked = Boolean(state.venue.effectWave);
  const selM = document.getElementById("sel-band-member");
  const prev = parseInt(selM.value, 10);
  selM.innerHTML = "";
  if (state.members.length === 0) {
    const opt = document.createElement("option");
    opt.value = "-1";
    opt.textContent = "ステージ中央 (未配置)";
    selM.appendChild(opt);
  } else {
    for (const m of state.members) {
      const opt = document.createElement("option");
      opt.value = String(m.id);
      opt.textContent = `${m.name} (${ROLE_DEFAULTS[m.role].labelJa})`;
      selM.appendChild(opt);
    }
    if (state.members.some((m) => m.id === prev)) selM.value = String(prev);
    else if (state.selectedMemberId) selM.value = String(state.selectedMemberId);
  }

  setupAudienceCamera();
  setupBandCamera();
  aud3D.resize();
  band3D.resize();
  startRenderLoop();
}

function startRenderLoop() {
  if (animFrameId !== null) return;
  const tick = (nowMs) => {
    if (currentStep !== 3) {
      animFrameId = null;
      return;
    }
    const t = nowMs * 0.001;
    aud3D?.renderFrame(t);
    band3D?.renderFrame(t);
    animFrameId = requestAnimationFrame(tick);
  };
  animFrameId = requestAnimationFrame(tick);
}

function setViewportLayout(layout, markUser = true) {
  const grid = document.getElementById("viewports-grid");
  if (markUser) grid.dataset.userPicked = "1";
  grid.classList.remove("layout-dual", "layout-audience", "layout-band");
  grid.classList.add(`layout-${layout}`);
  document.querySelectorAll(".view-switch-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.layout === layout);
  });
  setTimeout(() => {
    aud3D?.resize();
    band3D?.resize();
  }, 20);
}

document.querySelectorAll(".view-switch-btn").forEach((b) => {
  b.addEventListener("click", () => setViewportLayout(b.dataset.layout, true));
});

document.getElementById("sel-theme-step4").addEventListener("change", (e) => {
  state.venue.themeKey = e.target.value;
  aud3D?.rebuildScene();
  band3D?.rebuildScene();
  persistAndSummarize();
});

document.getElementById("sel-3d-seating").addEventListener("change", (e) => {
  state.venue.audienceMode = e.target.value === "seated" ? "seated" : "standing";
  if (aud3D) {
    if (aud3D.camMode === "orbit") {
      aud3D.title = state.venue.audienceMode === "seated" ? "客席からの3D視点 (着席)" : "客席からの3D視点 (立ち見)";
      aud3D.rebuildScene();
    } else {
      setupAudienceCamera();
    }
  }
  band3D?.rebuildScene();
  persistAndSummarize();
});

document.getElementById("sel-3d-charstyle").addEventListener("change", (e) => {
  state.venue.characterStyle = e.target.value === "bear25d" ? "bear25d" : "human";
  aud3D?.rebuildScene();
  band3D?.rebuildScene();
  persistAndSummarize();
});

document.getElementById("btn-sync-theme-3d").addEventListener("click", () => {
  state.syncSpotlightsToTheme();
  aud3D?.rebuildScene();
  band3D?.rebuildScene();
  persistAndSummarize();
});

for (const id of ["chk-3d-spots", "chk-3d-audience", "chk-3d-labels", "chk-3d-penlight", "chk-3d-jump", "chk-3d-wave"]) {
  document.getElementById(id).addEventListener("change", () => {
    state.venue.effectPenlight = document.getElementById("chk-3d-penlight").checked;
    state.venue.effectJump = document.getElementById("chk-3d-jump").checked;
    state.venue.effectWave = document.getElementById("chk-3d-wave").checked;
    if (aud3D) {
      apply3DOptions(aud3D);
      if (id === "chk-3d-jump" || id === "chk-3d-wave") {
        aud3D.resetAudiencePose();
      } else {
        aud3D.rebuildScene();
      }
    }
    if (band3D) {
      apply3DOptions(band3D);
      if (id === "chk-3d-jump" || id === "chk-3d-wave") {
        band3D.resetAudiencePose();
      } else {
        band3D.rebuildScene();
      }
    }
    persistAndSummarize();
  });
}

document.getElementById("sel-aud-preset").addEventListener("change", (e) => {
  if (e.target.value !== "custom") {
    state.resetAudienceViewpoint(e.target.value);
  }
  setupAudienceCamera();
});

document.getElementById("sel-band-member").addEventListener("change", () => setupBandCamera());

document.getElementById("btn-aud-mode").addEventListener("click", (e) => {
  if (!aud3D) return;
  const next = aud3D.camMode === "fps" ? "orbit" : "fps";
  aud3D.setCameraMode(next);
  e.target.textContent = next === "orbit" ? "客席目線" : "俯瞰3D";
});

document.getElementById("btn-band-mode").addEventListener("click", (e) => {
  if (!band3D) return;
  const next = band3D.camMode === "fps" ? "orbit" : "fps";
  band3D.setCameraMode(next);
  e.target.textContent = next === "orbit" ? "メンバー目線" : "俯瞰3D";
});

document.getElementById("btn-aud-reset").addEventListener("click", () => aud3D?.resetView());
document.getElementById("btn-band-reset").addEventListener("click", () => band3D?.resetView());
document.getElementById("btn-aud-png").addEventListener("click", () => aud3D?.downloadPNG("live_audience_view.png"));
document.getElementById("btn-band-png").addEventListener("click", () => band3D?.downloadPNG("live_band_member_view.png"));

// =====================================================================
// Navigation, Save/Load JSON, Resize
// =====================================================================
function goToStep(stepIdx) {
  currentStep = Math.max(0, Math.min(3, stepIdx));
  stepTabs.forEach((t, i) => t.classList.toggle("active", i === currentStep));
  stepPanels.forEach((p, i) => p.classList.toggle("active", i === currentStep));

  btnPrev.classList.toggle("hidden", currentStep === 0);
  if (currentStep < 2) {
    btnNext.classList.remove("hidden");
    btnNext.textContent = "次へ →";
  } else if (currentStep === 2) {
    btnNext.classList.remove("hidden");
    btnNext.textContent = "3Dシミュレーションを表示 →";
  } else {
    btnNext.classList.add("hidden");
  }

  requestAnimationFrame(() => {
    if (currentStep === 0) syncStep1();
    else if (currentStep === 1) syncStep2();
    else if (currentStep === 2) {
      if (!state.hasManualLayoutEdits) state.fitLayoutToVenueAndBoundary();
      syncStep3();
    } else if (currentStep === 3) syncStep4();
    persistAndSummarize();
  });
}

stepTabs.forEach((t) => t.addEventListener("click", () => goToStep(parseInt(t.dataset.step, 10))));
btnPrev.addEventListener("click", () => goToStep(currentStep - 1));
btnNext.addEventListener("click", () => goToStep(currentStep + 1));

// Save / Load / Reset project JSON
document.getElementById("btn-save-json").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state.toJSON(), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "live-stage-layout.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

document.getElementById("input-load-json").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    if (state.loadFromJSON(JSON.parse(text))) {
      goToStep(currentStep);
    }
  } catch {
    alert("JSONファイルの読み込みに失敗しました。");
  }
  e.target.value = "";
});

document.getElementById("btn-reset-all").addEventListener("click", () => {
  if (!confirm("会場・配置設定を初期状態に戻しますか？")) return;
  state.clearLocalStorage();
  const fresh = new SimulationState();
  state.loadFromJSON(fresh.toJSON());
  goToStep(0);
});

window.addEventListener("resize", () => {
  if (currentStep === 0) schematic2D.render();
  else if (currentStep === 1) boundary2D.render();
  else if (currentStep === 2) placement2D.render();
  else if (currentStep === 3) {
    aud3D?.resize();
    band3D?.resize();
  }
});

initStaticControls();
goToStep(0);
