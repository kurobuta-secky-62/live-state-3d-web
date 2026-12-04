// Data models, presets, geometry helpers, and persistence for Live Stage 3D Simulator

export const ROLE_DEFAULTS = {
  Vocal: { labelJa: "ボーカル", color: "#ff4d6d", height: 1.70, short: "Vo" },
  Guitar: { labelJa: "ギター", color: "#ff9f1c", height: 1.72, short: "Gt" },
  Bass: { labelJa: "ベース", color: "#2ec4b6", height: 1.74, short: "Ba" },
  Drums: { labelJa: "ドラム", color: "#4ea8de", height: 1.50, short: "Dr" },
  Keyboard: { labelJa: "キーボード", color: "#b5179e", height: 1.66, short: "Key" },
  Other: { labelJa: "その他", color: "#80ed99", height: 1.70, short: "Etc" },
};

export const BODY_TYPE_DEFAULTS = {
  slim: { labelJa: "スリム (細身)", torsoW: 0.80, torsoD: 0.80, limb: 0.82, head: 0.96, radius2d: 13 },
  standard: { labelJa: "標準", torsoW: 1.00, torsoD: 1.00, limb: 1.00, head: 1.00, radius2d: 15 },
  athletic: { labelJa: "ガッチリ (筋肉質)", torsoW: 1.22, torsoD: 1.12, limb: 1.18, head: 1.02, radius2d: 16.5 },
  sturdy: { labelJa: "大柄 (ふくよか)", torsoW: 1.38, torsoD: 1.36, limb: 1.24, head: 1.06, radius2d: 18 },
};

export const EQUIPMENT_DEFAULTS = {
  pa_speaker: { labelJa: "PAスピーカー", short: "PA", color: "#64748b" },
  monitor: { labelJa: "モニター (返し)", short: "Mon", color: "#475569" },
  guitar_amp: { labelJa: "ギターアンプ", short: "GAmp", color: "#d97706" },
  bass_amp: { labelJa: "ベースアンプ", short: "BAmp", color: "#0d9488" },
  mic_stand: { labelJa: "マイクスタンド", short: "Mic", color: "#94a3b8" },
  dj_booth: { labelJa: "DJ / シンセ卓", short: "DJ", color: "#7c3aed" },
  smoke_machine: { labelJa: "スモークマシン", short: "Smk", color: "#38bdf8" },
  truss_pillar: { labelJa: "照明タワー柱", short: "Trs", color: "#cbd5e1" },
};

export const SPOTLIGHT_SWATCHES = [
  ["シアン", "#38b6ff"],
  ["パープル", "#c350ff"],
  ["ピンク", "#ff4d94"],
  ["レッド", "#ff3b5c"],
  ["アンバー", "#ffae33"],
  ["イエロー", "#ffe047"],
  ["グリーン", "#38e88c"],
  ["ホワイト", "#f4f8ff"],
];

export const LIGHTING_THEMES = {
  concert_blue: {
    name: "ライブブルー (定番)",
    skyTop: "#0a0e1e",
    skyBottom: "#161e3a",
    wallColor: "#22283e",
    floorColor: "#1a1c26",
    stageColor: "#302c38",
    stageEdgeGlow: "#48cae4",
    spotColors: ["#38b6ff", "#aa5aff", "#ff50aa", "#38b6ff"],
    ambient: 0.65,
    glowstickColor: "#5adcff",
    bright: false,
  },
  rock_red: {
    name: "ロックレッド (情熱)",
    skyTop: "#180a0e",
    skyBottom: "#2e1218",
    wallColor: "#341c22",
    floorColor: "#1e181c",
    stageColor: "#362a2e",
    stageEdgeGlow: "#ff4d6d",
    spotColors: ["#ff415f", "#ffa528", "#ff415f", "#ffc346"],
    ambient: 0.62,
    glowstickColor: "#ff6e5a",
    bright: false,
  },
  cyber_purple: {
    name: "サイバーパープル",
    skyTop: "#100a20",
    skyBottom: "#241242",
    wallColor: "#2c1e44",
    floorColor: "#181426",
    stageColor: "#302644",
    stageEdgeGlow: "#d25fff",
    spotColors: ["#c350ff", "#32ebd7", "#ff46be", "#32ebd7"],
    ambient: 0.64,
    glowstickColor: "#d778ff",
    bright: false,
  },
  warm_amber: {
    name: "アコースティック・アンバー",
    skyTop: "#1a140e",
    skyBottom: "#322618",
    wallColor: "#403428",
    floorColor: "#2a221c",
    stageColor: "#523c2a",
    stageEdgeGlow: "#ffc869",
    spotColors: ["#ffcd73", "#ffa54b", "#ffe196", "#ffaf55"],
    ambient: 0.80,
    glowstickColor: "#ffd782",
    bright: false,
  },
  rehearsal_bright: {
    name: "リハーサル (明るい)",
    skyTop: "#9bacc4",
    skyBottom: "#becada",
    wallColor: "#8e949e",
    floorColor: "#62666e",
    stageColor: "#7a6a5c",
    stageEdgeGlow: "#fad24b",
    spotColors: ["#fffae6", "#ebf5ff", "#fffae6", "#ebf5ff"],
    ambient: 1.55,
    glowstickColor: "#ffeb96",
    bright: true,
  },
};

export const VENUE_PRESETS = [
  { name: "小規模ライブハウス (約100人)", width: 9.0, depth: 14.0, height: 4.2, stageHeight: 0.6, stageDepth: 4.2 },
  { name: "中規模ライブハウス (約300人)", width: 14.0, depth: 22.0, height: 6.0, stageHeight: 0.9, stageDepth: 6.0 },
  { name: "Zepp / 大規模ライブハウス", width: 22.0, depth: 32.0, height: 9.5, stageHeight: 1.2, stageDepth: 8.5 },
  { name: "コンサートホール風", width: 28.0, depth: 40.0, height: 13.0, stageHeight: 1.3, stageDepth: 10.5 },
];

export const SPECIFIC_LIVE_HOUSES = [
  // 北海道・東北
  { id: "zepp_sapporo", region: "北海道・東北", pref: "北海道", name: "Zepp Sapporo", capacity: "約2,009人 (1F約1,800)", width: 22.0, depth: 34.0, height: 10.5, stageHeight: 1.2, stageDepth: 8.5, note: "1Fスタンディング＋2F席。ステージ高約1.2m。" },
  { id: "penny_lane_24", region: "北海道・東北", pref: "北海道", name: "PENNY LANE 24", capacity: "約500人", width: 9.5, depth: 19.5, height: 5.0, stageHeight: 0.9, stageDepth: 5.5, note: "有効舞台間口約7.3m×奥行約5.5m・高約0.9m。" },
  { id: "sendai_rensa", region: "北海道・東北", pref: "宮城県", name: "仙台Rensa", capacity: "約700人", width: 11.0, depth: 23.0, height: 5.5, stageHeight: 1.0, stageDepth: 5.9, note: "舞台間口約8.0m×奥行約5.9m・ステージ高1.0m。" },

  // 関東
  { id: "toyosu_pit", region: "関東", pref: "東京都", name: "豊洲PIT", capacity: "約3,103人", width: 26.0, depth: 44.0, height: 10.5, stageHeight: 1.2, stageDepth: 8.1, note: "有効舞台間口18.0m×奥行8.1m・高1.2m・天井約10.5m。" },
  { id: "zepp_divercity", region: "関東", pref: "東京都", name: "Zepp DiverCity (TOKYO)", capacity: "約2,473人 (1F約2,107)", width: 24.0, depth: 38.0, height: 11.5, stageHeight: 1.2, stageDepth: 9.0, note: "お台場の大規模Zepp。ステージ高約1.2m。" },
  { id: "ex_theater", region: "関東", pref: "東京都", name: "EX THEATER ROPPONGI", capacity: "約1,746人", width: 22.0, depth: 36.0, height: 10.0, stageHeight: 1.0, stageDepth: 11.2, note: "舞台間口20.0m×奥行11.15m・ステージ高約1.0m。" },
  { id: "zepp_shinjuku", region: "関東", pref: "東京都", name: "Zepp Shinjuku (TOKYO)", capacity: "約1,500人", width: 20.0, depth: 32.0, height: 9.5, stageHeight: 1.2, stageDepth: 9.0, note: "東急歌舞伎町タワーB4F。ステージ高約1.2m。" },
  { id: "spotify_o_east", region: "関東", pref: "東京都", name: "Spotify O-EAST", capacity: "約1,300人", width: 15.5, depth: 29.0, height: 9.0, stageHeight: 1.2, stageDepth: 7.7, note: "舞台間口約13.0m×奥行7.7m・高1.2m・天井約9.0m。" },
  { id: "liquidroom", region: "関東", pref: "東京都", name: "恵比寿LIQUIDROOM", capacity: "約900人", width: 13.5, depth: 24.5, height: 5.2, stageHeight: 1.0, stageDepth: 4.5, note: "舞台間口約9.0m×奥行約4.5m・ステージ高約0.9〜1.0m。" },
  { id: "shibuya_quattro", region: "関東", pref: "東京都", name: "渋谷CLUB QUATTRO", capacity: "約800人", width: 15.0, depth: 20.0, height: 6.0, stageHeight: 0.9, stageDepth: 5.0, note: "横長で見渡しやすいワンフロア吹き抜け構造。" },
  { id: "shinjuku_loft", region: "関東", pref: "東京都", name: "新宿LOFT", capacity: "約550人", width: 10.5, depth: 18.5, height: 3.4, stageHeight: 0.55, stageDepth: 4.5, note: "舞台面積約41㎡・ステージ高約0.55m・天井低め。" },
  { id: "shibuya_www", region: "関東", pref: "東京都", name: "渋谷WWW", capacity: "約400人", width: 11.5, depth: 17.5, height: 6.5, stageHeight: 0.8, stageDepth: 4.8, note: "元映画館を活かした高い天井と視界の良い構造。" },
  { id: "shimokitazawa_shelter", region: "関東", pref: "東京都", name: "下北沢SHELTER", capacity: "約250人", width: 7.0, depth: 14.5, height: 3.2, stageHeight: 0.35, stageDepth: 4.0, note: "舞台間口約5.5m×奥行約4.0m・ステージ高約0.35mの至近距離箱。" },
  { id: "kt_zepp_yokohama", region: "関東", pref: "神奈川県", name: "KT Zepp Yokohama", capacity: "約2,146人 (1F約1,630)", width: 23.0, depth: 36.0, height: 14.0, stageHeight: 1.1, stageDepth: 9.5, note: "天井高14.0m・奥行きのある大型Zepp設計。" },
  { id: "club_citta", region: "関東", pref: "神奈川県", name: "川崎CLUB CITTA'", capacity: "約1,300人", width: 16.5, depth: 30.0, height: 10.0, stageHeight: 1.1, stageDepth: 8.0, note: "舞台間口12.7m×奥行8.0m・高1.1m・客席天井約10m。" },
  { id: "fad_yokohama", region: "関東", pref: "神奈川県", name: "F.A.D YOKOHAMA", capacity: "約380人", width: 9.5, depth: 15.0, height: 3.8, stageHeight: 0.4, stageDepth: 4.0, note: "ステージ高約0.4mで演者と一体感のある構造。" },

  // 甲信越・東海
  { id: "niigata_lots", region: "甲信越・東海", pref: "新潟県", name: "新潟LOTS", capacity: "約700人", width: 15.5, depth: 21.0, height: 5.5, stageHeight: 0.9, stageDepth: 4.5, note: "舞台間口14.5m×奥行4.5m・ステージ高0.9mのワイド設計。" },
  { id: "zepp_nagoya", region: "甲信越・東海", pref: "愛知県", name: "Zepp Nagoya", capacity: "約1,864人 (1F約1,600)", width: 22.0, depth: 34.0, height: 10.5, stageHeight: 1.2, stageDepth: 8.5, note: "東海エリア最大級のZepp。ステージ高約1.2m。" },
  { id: "diamond_hall", region: "甲信越・東海", pref: "愛知県", name: "名古屋DIAMOND HALL", capacity: "約1,000人", width: 16.0, depth: 26.0, height: 6.2, stageHeight: 1.0, stageDepth: 6.4, note: "プロセニアム間口12.0m×舞台奥行6.4m。" },
  { id: "bottom_line", region: "甲信越・東海", pref: "愛知県", name: "今池BOTTOM LINE", capacity: "約750人", width: 13.5, depth: 22.0, height: 6.0, stageHeight: 1.35, stageDepth: 5.5, note: "ステージ高約1.35mと高めで後方からも見やすい。" },
  { id: "nagoya_quattro", region: "甲信越・東海", pref: "愛知県", name: "名古屋CLUB QUATTRO", capacity: "約550人", width: 13.0, depth: 18.5, height: 5.2, stageHeight: 0.8, stageDepth: 4.8, note: "ワイドな間口とステージ高約0.8m。" },

  // 関西
  { id: "zepp_namba", region: "関西", pref: "大阪府", name: "Zepp Namba (OSAKA)", capacity: "約2,513人 (1F約2,073)", width: 24.0, depth: 38.0, height: 11.5, stageHeight: 1.2, stageDepth: 9.0, note: "関西最大級のZepp。ステージ高約1.2m。" },
  { id: "namba_hatch", region: "関西", pref: "大阪府", name: "なんばHatch", capacity: "約1,931人 (1F約1,347)", width: 22.0, depth: 36.0, height: 12.0, stageHeight: 1.2, stageDepth: 11.0, note: "舞台間口22.0m×奥行14.0m級・大空間ホール設計。" },
  { id: "bigcat", region: "関西", pref: "大阪府", name: "心斎橋BIGCAT", capacity: "約850人", width: 18.0, depth: 24.0, height: 6.0, stageHeight: 1.0, stageDepth: 6.5, note: "ワイドなフラットフロア・ステージ高1.0m。" },
  { id: "umeda_quattro", region: "関西", pref: "大阪府", name: "梅田CLUB QUATTRO", capacity: "約700人", width: 14.0, depth: 21.0, height: 5.8, stageHeight: 0.9, stageDepth: 5.0, note: "ビル高層階の中規模ライブハウス。" },
  { id: "shinsaibashi_janus", region: "関西", pref: "大阪府", name: "心斎橋JANUS", capacity: "約400人", width: 10.5, depth: 15.5, height: 4.5, stageHeight: 0.6, stageDepth: 4.2, note: "舞台間口約10m・ステージ高約0.6m・客席約95㎡。" },
  { id: "kyoto_muse", region: "関西", pref: "京都府", name: "KYOTO MUSE", capacity: "約350人", width: 9.5, depth: 17.0, height: 4.5, stageHeight: 0.7, stageDepth: 5.1, note: "舞台間口最大8.8m×奥行5.1m・高0.7m・客席111㎡。" },
  { id: "kobe_varit", region: "関西", pref: "兵庫県", name: "神戸VARIT.", capacity: "約350人", width: 10.5, depth: 14.5, height: 4.0, stageHeight: 0.46, stageDepth: 3.8, note: "横長フロア・ステージ高約0.46m。" },

  // 中国・四国
  { id: "hiroshima_quattro", region: "中国・四国", pref: "広島県", name: "広島CLUB QUATTRO", capacity: "約800人", width: 14.5, depth: 21.5, height: 5.5, stageHeight: 0.95, stageDepth: 5.0, note: "横幅約10m前後の広いステージ・視界良好。" },
  { id: "takamatsu_monster", region: "中国・四国", pref: "香川県", name: "高松MONSTER", capacity: "約500人", width: 10.5, depth: 19.0, height: 4.8, stageHeight: 0.83, stageDepth: 4.5, note: "舞台間口9.78m×奥行4.5m・ステージ高0.83m。" },
  { id: "takamatsu_olive", region: "中国・四国", pref: "香川県", name: "高松オリーブホール", capacity: "約400人", width: 11.0, depth: 17.0, height: 5.0, stageHeight: 0.82, stageDepth: 4.5, note: "フラットなフロア・ステージ高約0.82m。" },

  // 九州・沖縄
  { id: "zepp_fukuoka", region: "九州・沖縄", pref: "福岡県", name: "Zepp Fukuoka", capacity: "約1,526人 (1F約1,226)", width: 20.0, depth: 30.0, height: 10.0, stageHeight: 1.2, stageDepth: 8.0, note: "九州最大級のZepp。ステージ高約1.2m。" },
  { id: "drum_logos", region: "九州・沖縄", pref: "福岡県", name: "福岡DRUM LOGOS", capacity: "約1,000人", width: 13.0, depth: 25.0, height: 5.8, stageHeight: 0.9, stageDepth: 5.0, note: "舞台間口約8.0m×奥行約5.0m・ステージ高約0.9m。" },
  { id: "kumamoto_b9", region: "九州・沖縄", pref: "熊本県", name: "熊本B.9 V1", capacity: "約650人", width: 12.0, depth: 21.0, height: 5.2, stageHeight: 1.0, stageDepth: 4.8, note: "ステージ高約1.0mで見通しの良い設計。" },
  { id: "sakurazaka_central", region: "九州・沖縄", pref: "沖縄県", name: "桜坂セントラル", capacity: "約360人", width: 9.5, depth: 16.5, height: 4.5, stageHeight: 0.8, stageDepth: 4.2, note: "那覇の定番ライブハウス。ステージ高約0.8m。" },
];

const STORAGE_KEY = "live_stage_3d_state_v1";

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export class SimulationState {
  constructor() {
    this.venue = {
      width: 14.0,
      depth: 22.0,
      height: 6.0,
      stageHeight: 0.9,
      audienceDensity: 0.75,
      audienceMode: "standing", // "standing" | "seated"
      characterStyle: "human", // "human" | "bear25d"
      effectPenlight: true,
      effectJump: false,
      effectWave: false,
      themeKey: "concert_blue",
    };
    this.boundary = {
      style: "straight", // straight | thrust | curved | custom
      baseDepth: 6.0,
      thrustWidthRatio: 0.28,
      thrustLength: 3.5,
      curveBulge: 2.2,
      customPoints: [
        [0.0, 5.5],
        [0.25, 6.2],
        [0.5, 7.2],
        [0.75, 6.2],
        [1.0, 5.5],
      ],
    };
    this.members = [];
    this.spotlights = [];
    this.equipment = [];
    this.audienceViewX = 7.0;
    this.audienceViewZ = 13.0;
    this.audienceEyeHeight = 1.65;

    this.selectedMemberId = null;
    this.selectedLightId = null;
    this.selectedEquipId = null;
    this.selectedCustomPointIdx = null;
    this.hasManualLayoutEdits = false;

    this._nextMemberId = 1;
    this._nextLightId = 1;
    this._nextEquipId = 1;

    this.applyBandPreset("4piece");
    this.applySpotlightPreset("standard");
    this.applyEquipmentPreset("standard");
    this.resetAudienceViewpoint("center");
  }

  /**
   * Automatically fits band members, stage equipment, spotlights, and audience camera
   * to the current VenueConfig (Step 1) and StageBoundary (Step 2), preserving
   * member attributes (names, roles, bodyType, height, colors) and spotlight colors.
   */
  fitLayoutToVenueAndBoundary() {
    this.clampBoundary();
    const w = this.venue.width;
    const d = this.venue.depth;
    const b = this.boundary;
    const cx = w * 0.5;

    // 1. Fit Band Members across the current stage shape
    if (this.members.length > 0) {
      const frontLeads = this.members.filter((m) => m.role === "Vocal");
      const rearBackline = this.members.filter((m) => m.role === "Drums" || m.role === "Keyboard");
      const wings = this.members.filter((m) => !frontLeads.includes(m) && !rearBackline.includes(m));

      // Front leads (e.g. Vocal) near center front (follows thrust/curved bulge!)
      frontLeads.forEach((m, i) => {
        const offset = frontLeads.length === 1 ? 0 : (i - (frontLeads.length - 1) * 0.5) * Math.min(2.2, w * 0.16);
        m.x = clamp(cx + offset, 0.9, w - 0.9);
        const edgeZ = this.depthAtX(m.x);
        const pullback = clamp(edgeZ * 0.18, 0.85, 1.65);
        m.z = clamp(edgeZ - pullback, 0.9, Math.max(1.0, edgeZ - 0.6));
        m.facingDeg = 0;
      });

      // Wings (Guitar / Bass / Other) balanced left & right
      const usableHalfW = Math.min(w * 0.34, Math.max(1.4, w * 0.28));
      wings.forEach((m, i) => {
        if (wings.length === 1) {
          m.x = frontLeads.length > 0 ? clamp(cx - usableHalfW * 0.75, 0.9, w - 0.9) : cx;
          m.facingDeg = frontLeads.length > 0 ? 8 : 0;
        } else {
          // Alternate left/right outward so Guitar/Bass sit symmetrically on stage flanks
          const side = i % 2 === 0 ? -1 : 1;
          const tier = Math.floor(i / 2) + 1;
          const totalTiers = Math.ceil(wings.length / 2);
          const ratio = tier / totalTiers;
          m.x = clamp(cx + side * usableHalfW * (0.65 + 0.35 * ratio), 0.9, w - 0.9);
          m.facingDeg = side < 0 ? 10 : -10;
        }
        const edgeZ = this.depthAtX(m.x);
        const pullback = clamp(edgeZ * 0.28, 1.0, 2.2);
        m.z = clamp(edgeZ - pullback, 0.9, Math.max(1.0, edgeZ - 0.65));
      });

      // Rear backline (Drums / Keyboard) centered in rear stage pocket
      const rearSpread = Math.min(w * 0.26, 3.4);
      rearBackline.forEach((m, i) => {
        if (rearBackline.length === 1) {
          m.x = cx;
          m.facingDeg = 0;
        } else {
          const u = i / (rearBackline.length - 1); // 0..1
          // Put Drums slightly center-left and Keyboard slightly right when 2 rear members
          const offset = (u - 0.5) * rearSpread * 1.4;
          m.x = clamp(cx + offset, 1.1, w - 1.1);
          m.facingDeg = m.role === "Keyboard" ? (offset >= 0 ? -15 : 15) : 0;
        }
        const edgeZ = this.depthAtX(m.x);
        const targetZ = m.role === "Drums" ? b.baseDepth * 0.34 : b.baseDepth * 0.44;
        m.z = clamp(targetZ, 0.95, Math.max(1.0, edgeZ - 1.1));
      });
    }

    // 2. Fit Equipment proportionally to the stage boundary
    if (this.equipment.length > 0) {
      const byType = (t) => this.equipment.filter((e) => e.equipType === t);

      const pas = byType("pa_speaker");
      const paMargin = clamp(w * 0.065, 0.65, 1.35);
      pas.forEach((eq, i) => {
        if (pas.length === 1) {
          eq.x = paMargin;
          eq.facingDeg = 8;
        } else {
          const u = i / (pas.length - 1);
          eq.x = paMargin + u * Math.max(0.5, w - paMargin * 2);
          eq.facingDeg = u < 0.5 ? 8 : -8;
        }
        eq.z = clamp(this.depthAtX(eq.x) - 0.45, 0.9, d - 0.8);
      });

      const mons = byType("monitor");
      mons.forEach((eq, i) => {
        const u = (i + 0.5) / mons.length;
        eq.x = clamp(paMargin * 1.5 + u * Math.max(0.8, w - paMargin * 3.0), 0.9, w - 0.9);
        eq.z = clamp(this.depthAtX(eq.x) - 0.38, 0.85, d - 0.8);
        eq.facingDeg = 180;
      });

      const gAmps = byType("guitar_amp");
      gAmps.forEach((eq, i) => {
        eq.x = clamp(w * (0.22 + i * 0.12), 1.0, w - 1.0);
        eq.z = clamp(b.baseDepth * 0.30, 0.85, Math.max(0.95, this.depthAtX(eq.x) - 0.9));
        eq.facingDeg = 8;
      });

      const bAmps = byType("bass_amp");
      bAmps.forEach((eq, i) => {
        eq.x = clamp(w * (0.78 - i * 0.12), 1.0, w - 1.0);
        eq.z = clamp(b.baseDepth * 0.30, 0.85, Math.max(0.95, this.depthAtX(eq.x) - 0.9));
        eq.facingDeg = -8;
      });

      const smokes = byType("smoke_machine");
      smokes.forEach((eq, i) => {
        const isLeft = i % 2 === 0;
        eq.x = clamp(isLeft ? w * 0.14 : w * 0.86, 0.9, w - 0.9);
        eq.z = clamp(this.depthAtX(eq.x) - 0.75, 1.0, d - 0.8);
        eq.facingDeg = isLeft ? 35 : -35;
      });

      const pillars = byType("truss_pillar");
      pillars.forEach((eq, i) => {
        const u = pillars.length === 1 ? 0.14 : i / (pillars.length - 1);
        eq.x = clamp(w * (0.12 + u * 0.76), 0.9, w - 0.9);
        eq.z = clamp(b.baseDepth * 0.24, 0.85, Math.max(0.95, this.depthAtX(eq.x) - 0.9));
      });

      const others = this.equipment.filter(
        (e) => !["pa_speaker", "monitor", "guitar_amp", "bass_amp", "smoke_machine", "truss_pillar"].includes(e.equipType)
      );
      others.forEach((eq, i) => {
        const u = (i + 0.5) / others.length;
        eq.x = clamp(w * (0.25 + u * 0.5), 0.9, w - 0.9);
        eq.z = clamp(this.depthAtX(eq.x) * 0.55, 0.9, d - 0.8);
      });
    }

    // 3. Fit Spotlights across overhead stage truss & aim onto fitted stage area
    if (this.spotlights.length > 0) {
      const count = this.spotlights.length;
      const frontTrussZ = clamp(b.baseDepth - 0.35, 1.3, d - 1.3);
      const autoSpread = Number(clamp(w * 0.09, 0.85, 2.3).toFixed(2));
      this.spotlights.forEach((sp, i) => {
        const u = (i + 0.5) / count;
        sp.x = clamp(0.9 + u * Math.max(1.0, w - 1.8), 0.5, w - 0.5);
        sp.z = frontTrussZ;
        sp.targetX = clamp(sp.x + (cx - sp.x) * 0.16, 0.6, w - 0.6);
        const edgeAtTarget = this.depthAtX(sp.targetX);
        sp.targetZ = clamp(edgeAtTarget * 0.58, 0.9, Math.max(1.0, edgeAtTarget - 0.65));
        sp.spread = autoSpread;
      });
    }

    // 4. Re-center audience camera cleanly in the updated audience area
    this.resetAudienceViewpoint("center");
    this.clampAll();
  }

  get theme() {
    return LIGHTING_THEMES[this.venue.themeKey] || LIGHTING_THEMES.concert_blue;
  }

  clampBoundary() {
    const v = this.venue;
    const b = this.boundary;
    const minStage = Math.min(2.0, v.depth * 0.2);
    const maxStage = Math.max(minStage + 0.5, v.depth - 2.5);
    b.baseDepth = clamp(b.baseDepth, minStage, maxStage);
    const maxExt = Math.max(0.5, v.depth - b.baseDepth - 1.5);
    b.thrustLength = clamp(b.thrustLength, 0.5, maxExt);
    b.curveBulge = clamp(b.curveBulge, -Math.min(2.0, b.baseDepth - 1.2), maxExt);
    b.thrustWidthRatio = clamp(b.thrustWidthRatio, 0.10, 0.75);

    if (!Array.isArray(b.customPoints) || b.customPoints.length < 2) {
      b.customPoints = [
        [0.0, b.baseDepth],
        [1.0, b.baseDepth],
      ];
    }
    b.customPoints = b.customPoints
      .map(([u, z]) => [clamp(u, 0, 1), clamp(z, minStage, v.depth - 1.5)])
      .sort((a, c) => a[0] - c[0]);
    b.customPoints[0][0] = 0.0;
    b.customPoints[b.customPoints.length - 1][0] = 1.0;
  }

  getBoundaryPolyline(curveSegments = 24) {
    const v = this.venue;
    const b = this.boundary;
    const w = v.width;
    const maxZ = v.depth - 1.0;
    const baseZ = clamp(b.baseDepth, 1.5, maxZ);

    if (b.style === "straight") {
      return [
        [0, baseZ],
        [w, baseZ],
      ];
    }
    if (b.style === "thrust") {
      const halfTw = w * b.thrustWidthRatio * 0.5;
      const cx = w * 0.5;
      const x1 = Math.max(0.4, cx - halfTw);
      const x2 = Math.min(w - 0.4, cx + halfTw);
      const extZ = Math.min(maxZ, baseZ + b.thrustLength);
      return [
        [0, baseZ],
        [x1, baseZ],
        [x1, extZ],
        [x2, extZ],
        [x2, baseZ],
        [w, baseZ],
      ];
    }
    if (b.style === "curved") {
      const pts = [];
      for (let i = 0; i <= curveSegments; i++) {
        const u = i / curveSegments;
        const x = u * w;
        const z = clamp(baseZ + Math.sin(u * Math.PI) * b.curveBulge, 1.2, maxZ);
        pts.push([x, z]);
      }
      return pts;
    }
    return b.customPoints.map(([u, z]) => [u * w, clamp(z, 1.2, maxZ)]);
  }

  depthAtX(x) {
    const pts = this.getBoundaryPolyline();
    if (x <= pts[0][0]) return pts[0][1];
    if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      if (Math.abs(x1 - x0) < 1e-6) {
        if (Math.abs(x - x0) < 1e-6) return Math.max(z0, z1);
        continue;
      }
      if (x >= x0 && x <= x1) {
        const t = (x - x0) / (x1 - x0);
        return z0 + t * (z1 - z0);
      }
    }
    return this.boundary.baseDepth;
  }

  isOnStage(x, z, margin = 0) {
    if (x < margin || x > this.venue.width - margin || z < margin) return false;
    return z <= this.depthAtX(x) - margin;
  }

  getStagePolygon() {
    const poly = [
      [0, 0],
      [this.venue.width, 0],
    ];
    const bPts = this.getBoundaryPolyline();
    for (let i = bPts.length - 1; i >= 0; i--) poly.push(bPts[i]);
    return poly;
  }

  getAudiencePolygon() {
    const poly = [...this.getBoundaryPolyline()];
    poly.push([this.venue.width, this.venue.depth]);
    poly.push([0, this.venue.depth]);
    return poly;
  }

  stageArea() {
    const pts = this.getBoundaryPolyline();
    let area = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      area += (pts[i + 1][0] - pts[i][0]) * 0.5 * (pts[i][1] + pts[i + 1][1]);
    }
    return Math.max(0, area);
  }

  audienceArea() {
    return Math.max(0, this.venue.width * this.venue.depth - this.stageArea());
  }

  estimateCapacity() {
    const mult = this.venue.audienceMode === "seated" ? 1.05 : 2.2;
    return Math.max(1, Math.round(this.audienceArea() * 0.82 * mult));
  }

  maxStageDepth() {
    return Math.max(...this.getBoundaryPolyline().map((p) => p[1]));
  }

  addMember(role, x, z, name = null, facingDeg = 0, bodyType = "standard") {
    const info = ROLE_DEFAULTS[role] || ROLE_DEFAULTS.Other;
    const sameRole = this.members.filter((m) => m.role === role).length;
    const item = {
      id: this._nextMemberId++,
      name: name || (sameRole === 0 ? role : `${info.short}${sameRole + 1}`),
      role,
      x,
      z,
      facingDeg,
      height: info.height,
      bodyType,
      color: info.color,
    };
    this.members.push(item);
    this.selectedMemberId = item.id;
    return item;
  }

  addSpotlight(x, z, targetX = null, targetZ = null, color = null, name = null, spread = 1.25, intensity = 0.85) {
    const id = this._nextLightId++;
    const themeCols = this.theme.spotColors;
    const defaultColor = themeCols[(id - 1) % themeCols.length];
    const item = {
      id,
      name: name || `Spot ${id}`,
      x,
      z,
      targetX: targetX !== null ? targetX : x + (this.venue.width * 0.5 - x) * 0.18,
      targetZ: targetZ !== null ? targetZ : clamp(this.boundary.baseDepth * 0.52, 1.0, this.venue.depth - 1.0),
      color: color || defaultColor,
      spread,
      intensity,
    };
    this.spotlights.push(item);
    this.selectedLightId = item.id;
    return item;
  }

  addEquipment(equipType, x, z, name = null, facingDeg = 0, scale = 1.0) {
    const id = this._nextEquipId++;
    const info = EQUIPMENT_DEFAULTS[equipType] || EQUIPMENT_DEFAULTS.monitor;
    const same = this.equipment.filter((e) => e.equipType === equipType).length;
    const item = {
      id,
      name: name || (same === 0 ? info.labelJa : `${info.labelJa} ${same + 1}`),
      equipType,
      x,
      z,
      facingDeg,
      scale,
    };
    this.equipment.push(item);
    this.selectedEquipId = item.id;
    return item;
  }

  applyBandPreset(presetKey) {
    this.members = [];
    if (presetKey === "clear") {
      this.selectedMemberId = null;
      return;
    }
    const w = this.venue.width;
    const cx = w * 0.5;
    const edgeC = this.depthAtX(cx);
    const frontZ = Math.max(1.2, edgeC - Math.max(1.1, edgeC * 0.22));
    const midZ = Math.max(1.1, edgeC * 0.58);
    const backZ = Math.max(1.0, edgeC * 0.34);
    const spread = Math.min(w * 0.28, 3.6);

    if (presetKey === "3piece") {
      this.addMember("Guitar", cx, frontZ, "Vo/Gt", 0, "slim");
      this.addMember("Bass", cx - spread, midZ, "Bass", 10, "athletic");
      this.addMember("Drums", cx, backZ, "Drums", 0, "standard");
    } else if (presetKey === "5piece") {
      this.addMember("Vocal", cx, frontZ, "Vocal", 0, "slim");
      this.addMember("Guitar", cx - spread * 0.95, frontZ - 0.4, "Guitar", 10, "standard");
      this.addMember("Bass", cx + spread * 0.95, frontZ - 0.4, "Bass", -10, "athletic");
      this.addMember("Keyboard", cx + spread * 0.72, backZ + 0.5, "Keyboard", -15, "slim");
      this.addMember("Drums", cx - spread * 0.15, backZ, "Drums", 0, "sturdy");
    } else {
      this.addMember("Vocal", cx, frontZ, "Vocal", 0, "standard");
      this.addMember("Guitar", cx - spread, frontZ - 0.5, "Guitar", 10, "slim");
      this.addMember("Bass", cx + spread, frontZ - 0.5, "Bass", -10, "athletic");
      this.addMember("Drums", cx, backZ, "Drums", 0, "standard");
    }
    this.clampAll();
    this.selectedMemberId = this.members[0]?.id ?? null;
  }

  applySpotlightPreset(presetKey = "standard") {
    if (presetKey === "sync_theme") {
      this.syncSpotlightsToTheme();
      return;
    }
    this.spotlights = [];
    if (presetKey === "clear") {
      this.selectedLightId = null;
      return;
    }
    const w = this.venue.width;
    const b = this.boundary;
    const frontZ = clamp(b.baseDepth - 0.35, 1.4, this.venue.depth - 1.4);
    const rearZ = Math.max(0.8, b.baseDepth * 0.25);
    const cols = this.theme.spotColors;

    if (presetKey === "front_and_back") {
      for (let i = 0; i < 4; i++) {
        const u = (i + 0.5) / 4;
        const lx = 1.0 + u * Math.max(1.0, w - 2.0);
        const tx = lx + (w * 0.5 - lx) * 0.15;
        const tz = Math.max(1.0, this.depthAtX(tx) - 1.2);
        this.addSpotlight(lx, frontZ, tx, tz, cols[i % cols.length], `Front ${i + 1}`);
      }
      for (let i = 0; i < 2; i++) {
        const lx = w * (i === 0 ? 0.3 : 0.7);
        this.addSpotlight(lx, rearZ, w * 0.5, b.baseDepth * 0.72, cols[(i + 1) % cols.length], `Back ${i + 1}`, 1.55);
      }
    } else if (presetKey === "center_focus") {
      const cx = w * 0.5;
      const tz = Math.max(1.2, this.depthAtX(cx) - 1.1);
      const focusCols = ["#38b6ff", "#ffe047", "#ff4d94", "#c350ff"];
      [0.16, 0.38, 0.62, 0.84].forEach((u, i) => {
        this.addSpotlight(w * u, frontZ, cx, tz, focusCols[i], `Center ${i + 1}`, 1.1);
      });
    } else {
      for (let i = 0; i < 5; i++) {
        const u = (i + 0.5) / 5;
        const lx = 0.9 + u * Math.max(1.0, w - 1.8);
        const tx = lx + (w * 0.5 - lx) * 0.18;
        const tz = Math.max(1.0, Math.min(this.depthAtX(tx) - 0.7, b.baseDepth * 0.54));
        this.addSpotlight(lx, frontZ, tx, tz, cols[i % cols.length], `Spot ${i + 1}`);
      }
    }
    this.selectedLightId = this.spotlights[0]?.id ?? null;
  }

  syncSpotlightsToTheme() {
    const cols = this.theme.spotColors;
    this.spotlights.forEach((sp, i) => {
      sp.color = cols[i % cols.length];
    });
  }

  applyEquipmentPreset(presetKey = "standard") {
    this.equipment = [];
    if (presetKey === "clear") {
      this.selectedEquipId = null;
      return;
    }
    const w = this.venue.width;
    const b = this.boundary;
    const paMargin = clamp(w * 0.06, 0.65, 1.0);
    this.addEquipment("pa_speaker", paMargin, Math.max(1.0, this.depthAtX(paMargin) - 0.45), "PA Left", 8);
    this.addEquipment("pa_speaker", w - paMargin, Math.max(1.0, this.depthAtX(w - paMargin) - 0.45), "PA Right", -8);

    const monCount = w < 18 ? 3 : 4;
    for (let i = 0; i < monCount; i++) {
      const u = (i + 0.5) / monCount;
      const mx = 1.6 + u * Math.max(1.0, w - 3.2);
      const mz = Math.max(0.9, this.depthAtX(mx) - 0.36);
      this.addEquipment("monitor", mx, mz, `モニター ${i + 1}`, 180);
    }

    const ampZ = Math.max(0.9, b.baseDepth * 0.32);
    this.addEquipment("guitar_amp", Math.max(1.8, w * 0.24), ampZ, "ギターアンプ", 8);
    this.addEquipment("bass_amp", Math.min(w - 1.8, w * 0.76), ampZ, "ベースアンプ", -8);

    if (presetKey === "full_rock") {
      const smkZ = Math.max(1.2, b.baseDepth - 0.8);
      this.addEquipment("smoke_machine", Math.max(1.2, w * 0.14), smkZ, "スモーク L", 35);
      this.addEquipment("smoke_machine", Math.min(w - 1.2, w * 0.86), smkZ, "スモーク R", -35);
      this.addEquipment("truss_pillar", Math.max(1.2, w * 0.15), Math.max(1.2, b.baseDepth * 0.25), "照明タワー L", 0);
      this.addEquipment("truss_pillar", Math.min(w - 1.2, w * 0.85), Math.max(1.2, b.baseDepth * 0.25), "照明タワー R", 0);
    }
    this.selectedEquipId = this.equipment[0]?.id ?? null;
  }

  clampAll() {
    this.clampBoundary();
    const w = this.venue.width;
    const d = this.venue.depth;
    for (const m of this.members) {
      m.x = clamp(m.x, 0.6, w - 0.6);
      const maxZ = Math.max(1.0, this.depthAtX(m.x) - 0.55);
      m.z = clamp(m.z, 0.7, maxZ);
    }
    for (const sp of this.spotlights) {
      sp.x = clamp(sp.x, 0.4, w - 0.4);
      sp.z = clamp(sp.z, 0.4, d - 0.4);
      sp.targetX = clamp(sp.targetX, 0.3, w - 0.3);
      sp.targetZ = clamp(sp.targetZ, 0.3, d - 0.3);
    }
    for (const eq of this.equipment) {
      eq.x = clamp(eq.x, 0.45, w - 0.45);
      eq.z = clamp(eq.z, 0.45, d - 0.45);
    }
    this.audienceViewX = clamp(this.audienceViewX, 0.8, w - 0.8);
    const minAudZ = Math.min(d - 0.8, this.depthAtX(this.audienceViewX) + 1.0);
    this.audienceViewZ = clamp(this.audienceViewZ, minAudZ, d - 0.8);
  }

  resetAudienceViewpoint(preset = "center") {
    const w = this.venue.width;
    const d = this.venue.depth;
    const cx = w * 0.5;
    const frontZ = this.depthAtX(cx);
    const audD = Math.max(2.0, d - frontZ);

    if (preset === "front") {
      this.audienceViewX = cx;
      this.audienceViewZ = Math.min(d - 0.8, frontZ + Math.min(2.2, audD * 0.2));
    } else if (preset === "back") {
      this.audienceViewX = cx;
      this.audienceViewZ = Math.max(frontZ + 1.5, d - Math.min(2.0, audD * 0.15));
    } else if (preset === "left") {
      this.audienceViewX = Math.max(1.2, w * 0.22);
      const fz = this.depthAtX(this.audienceViewX);
      this.audienceViewZ = fz + (d - fz) * 0.42;
    } else if (preset === "right") {
      this.audienceViewX = Math.min(w - 1.2, w * 0.78);
      const fz = this.depthAtX(this.audienceViewX);
      this.audienceViewZ = fz + (d - fz) * 0.42;
    } else {
      this.audienceViewX = cx;
      this.audienceViewZ = frontZ + audD * 0.48;
    }
  }

  getMember(id) {
    return this.members.find((m) => m.id === id) || this.members[0] || null;
  }

  getSpotlight(id) {
    return this.spotlights.find((s) => s.id === id) || this.spotlights[0] || null;
  }

  getEquipment(id) {
    return this.equipment.find((e) => e.id === id) || this.equipment[0] || null;
  }

  memberEyeOffset(member) {
    if (member.role === "Drums") return Math.max(1.15, member.height - 0.15);
    return Math.max(1.25, member.height - 0.12);
  }

  toJSON() {
    return {
      venue: this.venue,
      boundary: this.boundary,
      members: this.members,
      spotlights: this.spotlights,
      equipment: this.equipment,
      audienceViewX: this.audienceViewX,
      audienceViewZ: this.audienceViewZ,
      hasManualLayoutEdits: this.hasManualLayoutEdits,
    };
  }

  loadFromJSON(data) {
    if (!data || !data.venue) return false;
    Object.assign(this.venue, data.venue);
    if (data.boundary) Object.assign(this.boundary, data.boundary);
    if (Array.isArray(data.members)) this.members = data.members;
    if (Array.isArray(data.spotlights)) this.spotlights = data.spotlights;
    if (Array.isArray(data.equipment)) this.equipment = data.equipment;
    if (typeof data.audienceViewX === "number") this.audienceViewX = data.audienceViewX;
    if (typeof data.audienceViewZ === "number") this.audienceViewZ = data.audienceViewZ;
    this.hasManualLayoutEdits = Boolean(data.hasManualLayoutEdits);

    this._nextMemberId = Math.max(1, ...this.members.map((m) => m.id + 1));
    this._nextLightId = Math.max(1, ...this.spotlights.map((s) => s.id + 1));
    this._nextEquipId = Math.max(1, ...this.equipment.map((e) => e.id + 1));
    this.selectedMemberId = this.members[0]?.id ?? null;
    this.selectedLightId = this.spotlights[0]?.id ?? null;
    this.selectedEquipId = this.equipment[0]?.id ?? null;
    this.clampAll();
    return true;
  }

  saveToLocalStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.toJSON()));
    } catch {
      // Ignore private browsing quota errors
    }
  }

  loadFromLocalStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      return this.loadFromJSON(JSON.parse(raw));
    } catch {
      return false;
    }
  }

  clearLocalStorage() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}
