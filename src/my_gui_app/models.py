from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Literal

BoundaryStyle = Literal["straight", "thrust", "curved", "custom"]
MemberRole = Literal["Vocal", "Guitar", "Bass", "Drums", "Keyboard", "Other"]
BodyType = Literal["slim", "standard", "athletic", "sturdy"]
EquipmentType = Literal[
    "pa_speaker",
    "monitor",
    "guitar_amp",
    "bass_amp",
    "mic_stand",
    "dj_booth",
    "smoke_machine",
    "truss_pillar",
]


ROLE_DEFAULTS: dict[MemberRole, dict[str, object]] = {
    "Vocal": {"label_ja": "ボーカル", "color": "#ff4d6d", "height": 1.70, "short": "Vo"},
    "Guitar": {"label_ja": "ギター", "color": "#ff9f1c", "height": 1.72, "short": "Gt"},
    "Bass": {"label_ja": "ベース", "color": "#2ec4b6", "height": 1.74, "short": "Ba"},
    "Drums": {"label_ja": "ドラム", "color": "#4ea8de", "height": 1.50, "short": "Dr"},
    "Keyboard": {"label_ja": "キーボード", "color": "#b5179e", "height": 1.66, "short": "Key"},
    "Other": {"label_ja": "その他", "color": "#80ed99", "height": 1.70, "short": "Etc"},
}


BODY_TYPE_DEFAULTS: dict[BodyType, dict[str, object]] = {
    "slim": {
        "label_ja": "スリム (細身)",
        "torso_w": 0.80,
        "torso_d": 0.80,
        "limb": 0.82,
        "head": 0.96,
        "radius_2d": 13.0,
    },
    "standard": {
        "label_ja": "標準",
        "torso_w": 1.00,
        "torso_d": 1.00,
        "limb": 1.00,
        "head": 1.00,
        "radius_2d": 14.5,
    },
    "athletic": {
        "label_ja": "ガッチリ (筋肉質)",
        "torso_w": 1.22,
        "torso_d": 1.12,
        "limb": 1.18,
        "head": 1.02,
        "radius_2d": 16.0,
    },
    "sturdy": {
        "label_ja": "大柄 (ふくよか)",
        "torso_w": 1.38,
        "torso_d": 1.36,
        "limb": 1.24,
        "head": 1.06,
        "radius_2d": 17.5,
    },
}


EQUIPMENT_DEFAULTS: dict[EquipmentType, dict[str, object]] = {
    "pa_speaker": {"label_ja": "PAスピーカー", "short": "PA", "color": "#64748b"},
    "monitor": {"label_ja": "モニター (返し)", "short": "Mon", "color": "#475569"},
    "guitar_amp": {"label_ja": "ギターアンプ", "short": "GAmp", "color": "#d97706"},
    "bass_amp": {"label_ja": "ベースアンプ", "short": "BAmp", "color": "#0d9488"},
    "mic_stand": {"label_ja": "マイクスタンド", "short": "Mic", "color": "#94a3b8"},
    "dj_booth": {"label_ja": "DJ / シンセ卓", "short": "DJ", "color": "#7c3aed"},
    "smoke_machine": {"label_ja": "スモークマシン", "short": "Smk", "color": "#38bdf8"},
    "truss_pillar": {"label_ja": "照明タワー柱", "short": "Trs", "color": "#cbd5e1"},
}


SPOTLIGHT_SWATCHES: list[tuple[str, str]] = [
    ("シアン", "#38b6ff"),
    ("パープル", "#c350ff"),
    ("ピンク", "#ff4d94"),
    ("レッド", "#ff3b5c"),
    ("アンバー", "#ffae33"),
    ("イエロー", "#ffe047"),
    ("グリーン", "#38e88c"),
    ("ホワイト", "#f4f8ff"),
]


@dataclass
class LightingTheme:
    name: str
    key: str
    sky_top: tuple[int, int, int]
    sky_bottom: tuple[int, int, int]
    wall_color: tuple[int, int, int]
    floor_color: tuple[int, int, int]
    stage_color: tuple[int, int, int]
    stage_edge_glow: tuple[int, int, int]
    spot_colors: list[tuple[int, int, int]]
    ambient: float
    glowstick_color: tuple[int, int, int]


LIGHTING_THEMES: dict[str, LightingTheme] = {
    "concert_blue": LightingTheme(
        name="ライブブルー (定番)",
        key="concert_blue",
        sky_top=(10, 14, 30),
        sky_bottom=(22, 30, 58),
        wall_color=(34, 40, 62),
        floor_color=(26, 28, 38),
        stage_color=(48, 44, 56),
        stage_edge_glow=(72, 202, 228),
        spot_colors=[(56, 182, 255), (170, 90, 255), (255, 80, 170), (56, 182, 255)],
        ambient=0.42,
        glowstick_color=(90, 220, 255),
    ),
    "rock_red": LightingTheme(
        name="ロックレッド (情熱)",
        key="rock_red",
        sky_top=(24, 10, 14),
        sky_bottom=(46, 18, 24),
        wall_color=(52, 28, 34),
        floor_color=(30, 24, 28),
        stage_color=(54, 42, 46),
        stage_edge_glow=(255, 77, 109),
        spot_colors=[(255, 65, 95), (255, 165, 40), (255, 65, 95), (255, 195, 70)],
        ambient=0.40,
        glowstick_color=(255, 110, 90),
    ),
    "cyber_purple": LightingTheme(
        name="サイバーパープル",
        key="cyber_purple",
        sky_top=(16, 10, 32),
        sky_bottom=(36, 18, 66),
        wall_color=(44, 30, 68),
        floor_color=(24, 20, 38),
        stage_color=(48, 38, 68),
        stage_edge_glow=(210, 95, 255),
        spot_colors=[(195, 80, 255), (50, 235, 215), (255, 70, 190), (50, 235, 215)],
        ambient=0.42,
        glowstick_color=(215, 120, 255),
    ),
    "warm_amber": LightingTheme(
        name="アコースティック・アンバー",
        key="warm_amber",
        sky_top=(26, 20, 14),
        sky_bottom=(50, 38, 24),
        wall_color=(64, 52, 40),
        floor_color=(42, 34, 28),
        stage_color=(82, 60, 42),
        stage_edge_glow=(255, 200, 105),
        spot_colors=[(255, 205, 115), (255, 165, 75), (255, 225, 150), (255, 175, 85)],
        ambient=0.52,
        glowstick_color=(255, 215, 130),
    ),
    "rehearsal_bright": LightingTheme(
        name="リハーサル (明るい)",
        key="rehearsal_bright",
        sky_top=(155, 172, 196),
        sky_bottom=(190, 202, 218),
        wall_color=(142, 148, 158),
        floor_color=(98, 102, 110),
        stage_color=(122, 106, 92),
        stage_edge_glow=(250, 210, 75),
        spot_colors=[(255, 250, 230), (235, 245, 255), (255, 250, 230), (235, 245, 255)],
        ambient=0.78,
        glowstick_color=(255, 235, 150),
    ),
}


def rgb_to_hex(rgb: tuple[int, int, int]) -> str:
    return f"#{rgb[0]:02x}{rgb[1]:02x}{rgb[2]:02x}"


VENUE_PRESETS: list[dict[str, object]] = [
    {
        "name": "小規模ライブハウス (約100人)",
        "width": 9.0,
        "depth": 14.0,
        "height": 4.2,
        "stage_height": 0.6,
        "stage_depth": 4.2,
    },
    {
        "name": "中規模ライブハウス (約300人)",
        "width": 14.0,
        "depth": 22.0,
        "height": 6.0,
        "stage_height": 0.9,
        "stage_depth": 6.0,
    },
    {
        "name": "Zepp / 大規模ライブハウス",
        "width": 22.0,
        "depth": 32.0,
        "height": 9.5,
        "stage_height": 1.2,
        "stage_depth": 8.5,
    },
    {
        "name": "コンサートホール風",
        "width": 28.0,
        "depth": 40.0,
        "height": 13.0,
        "stage_height": 1.3,
        "stage_depth": 10.5,
    },
]


@dataclass
class VenueConfig:
    width: float = 14.0
    depth: float = 22.0
    height: float = 6.0
    stage_height: float = 0.9
    audience_density: float = 0.75
    theme_key: str = "concert_blue"

    @property
    def theme(self) -> LightingTheme:
        return LIGHTING_THEMES.get(self.theme_key, LIGHTING_THEMES["concert_blue"])


@dataclass
class StageBoundary:
    style: BoundaryStyle = "straight"
    base_depth: float = 6.0
    thrust_width_ratio: float = 0.28
    thrust_length: float = 3.5
    curve_bulge: float = 2.2
    custom_points: list[tuple[float, float]] = field(
        default_factory=lambda: [
            (0.0, 5.5),
            (0.25, 6.2),
            (0.5, 7.2),
            (0.75, 6.2),
            (1.0, 5.5),
        ]
    )

    def clamp_to_venue(self, venue: VenueConfig) -> None:
        min_stage = min(2.0, venue.depth * 0.2)
        max_stage = max(min_stage + 0.5, venue.depth - 2.5)
        self.base_depth = max(min_stage, min(self.base_depth, max_stage))
        max_ext = max(0.5, venue.depth - self.base_depth - 1.5)
        self.thrust_length = max(0.5, min(self.thrust_length, max_ext))
        self.curve_bulge = max(-min(2.0, self.base_depth - 1.2), min(self.curve_bulge, max_ext))
        self.thrust_width_ratio = max(0.10, min(0.75, self.thrust_width_ratio))
        if len(self.custom_points) < 2:
            self.custom_points = [(0.0, self.base_depth), (1.0, self.base_depth)]
        clamped: list[tuple[float, float]] = []
        for u, z in self.custom_points:
            clamped.append((max(0.0, min(1.0, u)), max(min_stage, min(z, venue.depth - 1.5))))
        clamped.sort(key=lambda p: p[0])
        clamped[0] = (0.0, clamped[0][1])
        clamped[-1] = (1.0, clamped[-1][1])
        self.custom_points = clamped

    def get_boundary_polyline(self, venue: VenueConfig, curve_segments: int = 24) -> list[tuple[float, float]]:
        w = venue.width
        max_z = venue.depth - 1.0
        base_z = max(1.5, min(self.base_depth, max_z))

        if self.style == "straight":
            return [(0.0, base_z), (w, base_z)]

        if self.style == "thrust":
            half_tw = (w * self.thrust_width_ratio) * 0.5
            cx = w * 0.5
            x1 = max(0.4, cx - half_tw)
            x2 = min(w - 0.4, cx + half_tw)
            ext_z = min(max_z, base_z + self.thrust_length)
            return [
                (0.0, base_z),
                (x1, base_z),
                (x1, ext_z),
                (x2, ext_z),
                (x2, base_z),
                (w, base_z),
            ]

        if self.style == "curved":
            pts: list[tuple[float, float]] = []
            for i in range(curve_segments + 1):
                u = i / curve_segments
                x = u * w
                bulge = math.sin(u * math.pi) * self.curve_bulge
                z = max(1.2, min(max_z, base_z + bulge))
                pts.append((x, z))
            return pts

        pts = [(u * w, max(1.2, min(max_z, z))) for u, z in self.custom_points]
        if len(pts) < 2:
            return [(0.0, base_z), (w, base_z)]
        return pts

    def depth_at_x(self, x: float, venue: VenueConfig) -> float:
        pts = self.get_boundary_polyline(venue)
        if x <= pts[0][0]:
            return pts[0][1]
        if x >= pts[-1][0]:
            return pts[-1][1]
        for i in range(len(pts) - 1):
            x0, z0 = pts[i]
            x1, z1 = pts[i + 1]
            if abs(x1 - x0) < 1e-6:
                if abs(x - x0) < 1e-6:
                    return max(z0, z1)
                continue
            if x0 <= x <= x1:
                t = (x - x0) / (x1 - x0)
                return z0 + t * (z1 - z0)
        return self.base_depth

    def is_on_stage(self, x: float, z: float, venue: VenueConfig, margin: float = 0.0) -> bool:
        if x < margin or x > venue.width - margin or z < margin:
            return False
        return z <= self.depth_at_x(x, venue) - margin

    def get_stage_polygon(self, venue: VenueConfig) -> list[tuple[float, float]]:
        poly = [(0.0, 0.0), (venue.width, 0.0)]
        boundary = self.get_boundary_polyline(venue)
        poly.extend(reversed(boundary))
        return poly

    def get_audience_polygon(self, venue: VenueConfig) -> list[tuple[float, float]]:
        boundary = self.get_boundary_polyline(venue)
        poly = list(boundary)
        poly.append((venue.width, venue.depth))
        poly.append((0.0, venue.depth))
        return poly

    def stage_area(self, venue: VenueConfig) -> float:
        pts = self.get_boundary_polyline(venue)
        area = 0.0
        for i in range(len(pts) - 1):
            x0, z0 = pts[i]
            x1, z1 = pts[i + 1]
            area += (x1 - x0) * 0.5 * (z0 + z1)
        return max(0.0, area)

    def audience_area(self, venue: VenueConfig) -> float:
        return max(0.0, venue.width * venue.depth - self.stage_area(venue))

    def estimate_capacity(self, venue: VenueConfig) -> int:
        usable = self.audience_area(venue) * 0.82
        return max(1, int(round(usable * 2.2)))

    def max_stage_depth(self, venue: VenueConfig) -> float:
        pts = self.get_boundary_polyline(venue)
        return max(z for _, z in pts)


@dataclass
class BandMember:
    member_id: int
    name: str
    role: MemberRole
    x: float
    z: float
    facing_deg: float = 0.0
    height: float = 1.70
    body_type: BodyType = "standard"
    color: str = "#ff4d6d"

    @property
    def eye_height_offset(self) -> float:
        if self.role == "Drums":
            return max(1.15, self.height - 0.15)
        return max(1.25, self.height - 0.12)


@dataclass
class SpotlightItem:
    light_id: int
    name: str
    x: float            # Mounting X (meters)
    z: float            # Mounting Z (meters)
    target_x: float     # Aim point X on stage/floor
    target_z: float     # Aim point Z on stage/floor
    color: str = "#38b6ff"
    spread: float = 1.25
    intensity: float = 0.85


@dataclass
class EquipmentItem:
    equip_id: int
    name: str
    equip_type: EquipmentType
    x: float
    z: float
    facing_deg: float = 0.0
    scale: float = 1.0


@dataclass
class SimulationState:
    venue: VenueConfig = field(default_factory=VenueConfig)
    boundary: StageBoundary = field(default_factory=StageBoundary)
    members: list[BandMember] = field(default_factory=list)
    spotlights: list[SpotlightItem] = field(default_factory=list)
    equipment: list[EquipmentItem] = field(default_factory=list)
    audience_view_x: float = 7.0
    audience_view_z: float = 13.0
    audience_eye_height: float = 1.65
    selected_member_id: int | None = None
    selected_light_id: int | None = None
    selected_equip_id: int | None = None
    _next_member_id: int = 1
    _next_light_id: int = 1
    _next_equip_id: int = 1

    def __post_init__(self) -> None:
        if not self.members:
            self.apply_band_preset("4piece")
        if not self.spotlights:
            self.apply_spotlight_preset("standard")
        if not self.equipment:
            self.apply_equipment_preset("standard")
        self.reset_audience_viewpoint("center")

    def allocate_member_id(self) -> int:
        mid = self._next_member_id
        self._next_member_id += 1
        return mid

    def allocate_light_id(self) -> int:
        lid = self._next_light_id
        self._next_light_id += 1
        return lid

    def allocate_equip_id(self) -> int:
        eid = self._next_equip_id
        self._next_equip_id += 1
        return eid

    def add_member(
        self,
        role: MemberRole,
        x: float,
        z: float,
        name: str | None = None,
        facing_deg: float = 0.0,
        body_type: BodyType = "standard",
    ) -> BandMember:
        info = ROLE_DEFAULTS[role]
        if name is None:
            same_role = sum(1 for m in self.members if m.role == role)
            short = str(info["short"])
            name = f"{role}" if same_role == 0 else f"{short}{same_role + 1}"
        member = BandMember(
            member_id=self.allocate_member_id(),
            name=name,
            role=role,
            x=x,
            z=z,
            facing_deg=facing_deg,
            height=float(info["height"]),
            body_type=body_type,
            color=str(info["color"]),
        )
        self.members.append(member)
        self.selected_member_id = member.member_id
        return member

    def add_spotlight(
        self,
        x: float,
        z: float,
        target_x: float | None = None,
        target_z: float | None = None,
        color: str | None = None,
        name: str | None = None,
        spread: float = 1.25,
        intensity: float = 0.85,
    ) -> SpotlightItem:
        lid = self.allocate_light_id()
        theme_cols = self.venue.theme.spot_colors
        default_hex = rgb_to_hex(theme_cols[(lid - 1) % len(theme_cols)])
        if target_x is None:
            target_x = x + (self.venue.width * 0.5 - x) * 0.18
        if target_z is None:
            target_z = max(1.0, min(self.venue.depth - 1.0, self.boundary.base_depth * 0.52))
        light = SpotlightItem(
            light_id=lid,
            name=name or f"Spot {lid}",
            x=x,
            z=z,
            target_x=target_x,
            target_z=target_z,
            color=color or default_hex,
            spread=spread,
            intensity=intensity,
        )
        self.spotlights.append(light)
        self.selected_light_id = light.light_id
        return light

    def add_equipment(
        self,
        equip_type: EquipmentType,
        x: float,
        z: float,
        name: str | None = None,
        facing_deg: float = 0.0,
        scale: float = 1.0,
    ) -> EquipmentItem:
        eid = self.allocate_equip_id()
        info = EQUIPMENT_DEFAULTS[equip_type]
        if name is None:
            same = sum(1 for e in self.equipment if e.equip_type == equip_type)
            base_lbl = str(info["label_ja"])
            name = base_lbl if same == 0 else f"{base_lbl} {same + 1}"
        item = EquipmentItem(
            equip_id=eid,
            name=name,
            equip_type=equip_type,
            x=x,
            z=z,
            facing_deg=facing_deg,
            scale=scale,
        )
        self.equipment.append(item)
        self.selected_equip_id = item.equip_id
        return item

    def apply_spotlight_preset(self, preset_key: str = "standard") -> None:
        self.spotlights.clear()
        w = self.venue.width
        b = self.boundary
        front_z = max(1.4, min(self.venue.depth - 1.4, b.base_depth - 0.35))
        rear_z = max(0.8, b.base_depth * 0.25)
        theme_cols = self.venue.theme.spot_colors

        if preset_key == "front_and_back":
            count = 4
            for i in range(count):
                u = (i + 0.5) / count
                lx = 1.0 + u * max(1.0, w - 2.0)
                col = rgb_to_hex(theme_cols[i % len(theme_cols)])
                tx = lx + (w * 0.5 - lx) * 0.15
                tz = max(1.0, b.depth_at_x(tx, self.venue) - 1.2)
                self.add_spotlight(lx, front_z, tx, tz, col, f"Front {i + 1}")
            for i in range(2):
                lx = w * (0.30 if i == 0 else 0.70)
                col = rgb_to_hex(theme_cols[(i + 1) % len(theme_cols)])
                self.add_spotlight(lx, rear_z, w * 0.5, b.base_depth * 0.72, col, f"Back {i + 1}", spread=1.55)
        elif preset_key == "center_focus":
            cx = w * 0.5
            tz = max(1.2, b.depth_at_x(cx, self.venue) - 1.1)
            colors = ["#38b6ff", "#ffe047", "#ff4d94", "#c350ff"]
            for i, u in enumerate([0.16, 0.38, 0.62, 0.84]):
                self.add_spotlight(w * u, front_z, cx, tz, colors[i], f"Center {i + 1}", spread=1.1)
        else:  # standard 5-light truss rig
            count = 5
            for i in range(count):
                u = (i + 0.5) / count
                lx = 0.9 + u * max(1.0, w - 1.8)
                col = rgb_to_hex(theme_cols[i % len(theme_cols)])
                tx = lx + (w * 0.5 - lx) * 0.18
                tz = max(1.0, min(b.depth_at_x(tx, self.venue) - 0.7, b.base_depth * 0.54))
                self.add_spotlight(lx, front_z, tx, tz, col, f"Spot {i + 1}")

        if self.spotlights:
            self.selected_light_id = self.spotlights[0].light_id

    def sync_spotlights_to_theme(self) -> None:
        theme_cols = self.venue.theme.spot_colors
        for idx, sp in enumerate(self.spotlights):
            sp.color = rgb_to_hex(theme_cols[idx % len(theme_cols)])

    def apply_equipment_preset(self, preset_key: str = "standard") -> None:
        self.equipment.clear()
        w = self.venue.width
        b = self.boundary
        pa_margin = min(1.0, max(0.65, w * 0.06))
        left_pa_z = max(1.0, b.depth_at_x(pa_margin, self.venue) - 0.45)
        right_pa_z = max(1.0, b.depth_at_x(w - pa_margin, self.venue) - 0.45)

        # Left & Right PA stacks
        self.add_equipment("pa_speaker", pa_margin, left_pa_z, "PA Left", facing_deg=8.0)
        self.add_equipment("pa_speaker", w - pa_margin, right_pa_z, "PA Right", facing_deg=-8.0)

        # Front floor monitors
        mon_count = 3 if w < 18 else 4
        for i in range(mon_count):
            u = (i + 0.5) / mon_count
            mx = 1.6 + u * max(1.0, w - 3.2)
            mz = max(0.9, b.depth_at_x(mx, self.venue) - 0.36)
            self.add_equipment("monitor", mx, mz, f"モニター {i + 1}", facing_deg=180.0)

        if preset_key == "full_rock":
            amp_z = max(0.9, b.base_depth * 0.30)
            self.add_equipment("guitar_amp", max(1.8, w * 0.22), amp_z, "ギターアンプ L", facing_deg=10.0)
            self.add_equipment("bass_amp", min(w - 1.8, w * 0.78), amp_z, "ベースアンプ R", facing_deg=-10.0)
            self.add_equipment("smoke_machine", max(1.2, w * 0.14), max(1.2, b.base_depth - 0.8), "スモーク L", facing_deg=35.0)
            self.add_equipment("smoke_machine", min(w - 1.2, w * 0.86), max(1.2, b.base_depth - 0.8), "スモーク R", facing_deg=-35.0)
        else:
            amp_z = max(0.9, b.base_depth * 0.32)
            self.add_equipment("guitar_amp", max(1.8, w * 0.24), amp_z, "ギターアンプ", facing_deg=8.0)
            self.add_equipment("bass_amp", min(w - 1.8, w * 0.76), amp_z, "ベースアンプ", facing_deg=-8.0)

        if self.equipment:
            self.selected_equip_id = self.equipment[0].equip_id

    def clamp_all_to_venue(self) -> None:
        self.boundary.clamp_to_venue(self.venue)
        w = self.venue.width
        d = self.venue.depth
        for m in self.members:
            m.x = max(0.6, min(w - 0.6, m.x))
            max_z = max(1.0, self.boundary.depth_at_x(m.x, self.venue) - 0.55)
            m.z = max(0.7, min(max_z, m.z))

        for sp in self.spotlights:
            sp.x = max(0.4, min(w - 0.4, sp.x))
            sp.z = max(0.4, min(d - 0.4, sp.z))
            sp.target_x = max(0.3, min(w - 0.3, sp.target_x))
            sp.target_z = max(0.3, min(d - 0.3, sp.target_z))

        for eq in self.equipment:
            eq.x = max(0.45, min(w - 0.45, eq.x))
            eq.z = max(0.45, min(d - 0.45, eq.z))

        self.audience_view_x = max(0.8, min(w - 0.8, self.audience_view_x))
        min_aud_z = min(d - 0.8, self.boundary.depth_at_x(self.audience_view_x, self.venue) + 1.0)
        self.audience_view_z = max(min_aud_z, min(d - 0.8, self.audience_view_z))

    def reset_audience_viewpoint(self, preset: str = "center") -> None:
        w = self.venue.width
        d = self.venue.depth
        cx = w * 0.5
        front_z = self.boundary.depth_at_x(cx, self.venue)
        aud_depth = max(2.0, d - front_z)

        if preset == "front":
            self.audience_view_x = cx
            self.audience_view_z = min(d - 0.8, front_z + min(2.2, aud_depth * 0.2))
        elif preset == "back":
            self.audience_view_x = cx
            self.audience_view_z = max(front_z + 1.5, d - min(2.0, aud_depth * 0.15))
        elif preset == "left":
            self.audience_view_x = max(1.2, w * 0.22)
            fz = self.boundary.depth_at_x(self.audience_view_x, self.venue)
            self.audience_view_z = fz + (d - fz) * 0.42
        elif preset == "right":
            self.audience_view_x = min(w - 1.2, w * 0.78)
            fz = self.boundary.depth_at_x(self.audience_view_x, self.venue)
            self.audience_view_z = fz + (d - fz) * 0.42
        else:
            self.audience_view_x = cx
            self.audience_view_z = front_z + aud_depth * 0.48

    def apply_band_preset(self, preset_key: str) -> None:
        self.members.clear()
        w = self.venue.width
        cx = w * 0.5
        edge_c = self.boundary.depth_at_x(cx, self.venue)
        front_z = max(1.2, edge_c - max(1.1, edge_c * 0.22))
        mid_z = max(1.1, edge_c * 0.58)
        back_z = max(1.0, edge_c * 0.34)
        spread = min(w * 0.28, 3.6)

        if preset_key == "3piece":
            self.add_member("Guitar", cx, front_z, "Vo/Gt", body_type="slim")
            self.add_member("Bass", cx - spread, mid_z, "Bass", body_type="athletic")
            self.add_member("Drums", cx, back_z, "Drums", body_type="standard")
        elif preset_key == "5piece":
            self.add_member("Vocal", cx, front_z, "Vocal", body_type="slim")
            self.add_member("Guitar", cx - spread * 0.95, front_z - 0.4, "Guitar", body_type="standard")
            self.add_member("Bass", cx + spread * 0.95, front_z - 0.4, "Bass", body_type="athletic")
            self.add_member("Keyboard", cx + spread * 0.72, back_z + 0.5, "Keyboard", facing_deg=-15.0, body_type="slim")
            self.add_member("Drums", cx - spread * 0.15, back_z, "Drums", body_type="sturdy")
        else:
            self.add_member("Vocal", cx, front_z, "Vocal", body_type="standard")
            self.add_member("Guitar", cx - spread, front_z - 0.5, "Guitar", facing_deg=10.0, body_type="slim")
            self.add_member("Bass", cx + spread, front_z - 0.5, "Bass", facing_deg=-10.0, body_type="athletic")
            self.add_member("Drums", cx, back_z, "Drums", body_type="standard")

        self.clamp_all_to_venue()
        if self.members:
            self.selected_member_id = self.members[0].member_id

    def get_member(self, member_id: int | None) -> BandMember | None:
        if member_id is None:
            return self.members[0] if self.members else None
        for m in self.members:
            if m.member_id == member_id:
                return m
        return self.members[0] if self.members else None

    def get_spotlight(self, light_id: int | None) -> SpotlightItem | None:
        if light_id is None:
            return self.spotlights[0] if self.spotlights else None
        for sp in self.spotlights:
            if sp.light_id == light_id:
                return sp
        return self.spotlights[0] if self.spotlights else None

    def get_equipment(self, equip_id: int | None) -> EquipmentItem | None:
        if equip_id is None:
            return self.equipment[0] if self.equipment else None
        for eq in self.equipment:
            if eq.equip_id == equip_id:
                return eq
        return self.equipment[0] if self.equipment else None
