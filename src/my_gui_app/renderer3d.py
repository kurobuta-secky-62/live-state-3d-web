from __future__ import annotations

import math
import random
from dataclasses import dataclass, field
from typing import Literal

from PySide6.QtCore import QPointF, QRectF, Qt, Signal
from PySide6.QtGui import (
    QColor,
    QFont,
    QLinearGradient,
    QMouseEvent,
    QPainter,
    QPainterPath,
    QPen,
    QPixmap,
    QPolygonF,
    QRadialGradient,
    QWheelEvent,
)
from PySide6.QtWidgets import QWidget

from .models import (
    BODY_TYPE_DEFAULTS,
    BandMember,
    EquipmentItem,
    SimulationState,
    SpotlightItem,
    VenueConfig,
)

Vec3 = tuple[float, float, float]
RGB = tuple[int, int, int]
CameraMode = Literal["fps", "orbit"]


def _sub(a: Vec3, b: Vec3) -> Vec3:
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def _dot(a: Vec3, b: Vec3) -> float:
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def _cross(a: Vec3, b: Vec3) -> Vec3:
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def _norm(v: Vec3) -> Vec3:
    l = math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
    if l < 1e-8:
        return (0.0, 1.0, 0.0)
    return (v[0] / l, v[1] / l, v[2] / l)


def _hex_to_rgb(hex_color: str) -> RGB:
    c = QColor(hex_color)
    return (c.red(), c.green(), c.blue())


def _scale_rgb(rgb: RGB, factor: float) -> RGB:
    return (
        max(0, min(255, int(rgb[0] * factor))),
        max(0, min(255, int(rgb[1] * factor))),
        max(0, min(255, int(rgb[2] * factor))),
    )


def _blend_rgb(a: RGB, b: RGB, t: float) -> RGB:
    t = max(0.0, min(1.0, t))
    return (
        int(a[0] + (b[0] - a[0]) * t),
        int(a[1] + (b[1] - a[1]) * t),
        int(a[2] + (b[2] - a[2]) * t),
    )


@dataclass
class Face3D:
    verts: list[Vec3]
    color: RGB
    alpha: int = 255
    layer: int = 2          # 0=room shell, 1=stage, 2=objects, 3=volumetric beams
    unlit: bool = False
    double_sided: bool = False
    edge_color: RGB | None = None
    edge_alpha: int = 90
    sort_bias: float = 0.0


@dataclass
class Line3D:
    p0: Vec3
    p1: Vec3
    color: RGB
    alpha: int = 160
    width: float = 1.2
    layer: int = 1


@dataclass
class Label3D:
    pos: Vec3
    text: str
    color: RGB
    subtext: str = ""


@dataclass
class LightHalo3D:
    pos: Vec3
    color: RGB
    radius_m: float = 0.55


@dataclass
class Sphere3D:
    center: Vec3
    radius: float
    color: RGB
    alpha: int = 255
    layer: int = 2
    unlit: bool = False
    sort_bias: float = 0.0


@dataclass
class Capsule3D:
    p0: Vec3
    p1: Vec3
    r0: float
    r1: float
    color: RGB
    alpha: int = 255
    layer: int = 2
    unlit: bool = False
    sort_bias: float = 0.0


@dataclass
class Camera3D:
    mode: CameraMode = "fps"
    pos: Vec3 = (7.0, 1.65, 13.0)
    target: Vec3 = (7.0, 1.8, 3.0)
    yaw: float = math.pi       # 0 = +Z (audience), pi = -Z (stage)
    pitch: float = 0.05        # radians, positive = looking up
    distance: float = 14.0     # orbit distance from target
    fov_y: float = 58.0        # vertical FOV degrees

    def get_vectors(self) -> tuple[Vec3, Vec3, Vec3, Vec3]:
        """Return (eye_pos, forward, right, up)."""
        cp = math.cos(self.pitch)
        sp = math.sin(self.pitch)
        sy = math.sin(self.yaw)
        cy = math.cos(self.yaw)
        fwd: Vec3 = (sy * cp, sp, cy * cp)
        right: Vec3 = (-cy, 0.0, sy)
        up: Vec3 = _norm(_cross(right, fwd))
        if self.mode == "orbit":
            eye = (
                self.target[0] - fwd[0] * self.distance,
                self.target[1] - fwd[1] * self.distance,
                self.target[2] - fwd[2] * self.distance,
            )
            return (eye, fwd, right, up)
        return (self.pos, fwd, right, up)


def _rot_y(x: float, z: float, rad: float) -> tuple[float, float]:
    c = math.cos(rad)
    s = math.sin(rad)
    return (x * c + z * s, -x * s + z * c)


def _add_box(
    faces: list[Face3D],
    cx: float,
    cy: float,
    cz: float,
    sx: float,
    sy: float,
    sz: float,
    color: RGB,
    yaw_rad: float = 0.0,
    layer: int = 2,
    alpha: int = 255,
    unlit: bool = False,
    edge_color: RGB | None = None,
    double_sided: bool = False,
) -> None:
    hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
    local_pts = [
        (-hx, -hy, -hz),
        (hx, -hy, -hz),
        (hx, hy, -hz),
        (-hx, hy, -hz),
        (-hx, -hy, hz),
        (hx, -hy, hz),
        (hx, hy, hz),
        (-hx, hy, hz),
    ]
    pts: list[Vec3] = []
    for lx, ly, lz in local_pts:
        rx, rz = _rot_y(lx, lz, yaw_rad)
        pts.append((cx + rx, cy + ly, cz + rz))

    # Outward-facing winding (in right-handed system where normal = (v1-v0)x(v2-v0))
    quads = [
        [0, 3, 2, 1],  # -Z
        [4, 5, 6, 7],  # +Z
        [0, 4, 7, 3],  # -X
        [1, 2, 6, 5],  # +X
        [3, 7, 6, 2],  # +Y (top)
        [0, 1, 5, 4],  # -Y (bottom)
    ]
    for q in quads:
        faces.append(
            Face3D(
                verts=[pts[i] for i in q],
                color=color,
                alpha=alpha,
                layer=layer,
                unlit=unlit,
                edge_color=edge_color,
                double_sided=double_sided,
            )
        )


def _add_cylinder(
    faces: list[Face3D],
    cx: float,
    y_bottom: float,
    cz: float,
    radius: float,
    height: float,
    color: RGB,
    segments: int = 8,
    layer: int = 2,
    unlit: bool = False,
    top_color: RGB | None = None,
) -> None:
    top_y = y_bottom + height
    ring_b: list[Vec3] = []
    ring_t: list[Vec3] = []
    for i in range(segments):
        a = (2.0 * math.pi * i) / segments
        px = cx + math.cos(a) * radius
        pz = cz + math.sin(a) * radius
        ring_b.append((px, y_bottom, pz))
        ring_t.append((px, top_y, pz))

    for i in range(segments):
        j = (i + 1) % segments
        faces.append(
            Face3D(
                verts=[ring_b[i], ring_b[j], ring_t[j], ring_t[i]],
                color=color,
                layer=layer,
                unlit=unlit,
                double_sided=True,
            )
        )
    # Top cap
    faces.append(
        Face3D(
            verts=list(reversed(ring_t)),
            color=top_color or color,
            layer=layer,
            unlit=unlit,
            double_sided=True,
        )
    )


def _add_horizontal_drum(
    faces: list[Face3D],
    cx: float,
    cy: float,
    cz: float,
    radius: float,
    depth: float,
    yaw_rad: float,
    shell_color: RGB,
    head_color: RGB,
    segments: int = 10,
) -> None:
    hd = depth * 0.5
    front_ring: list[Vec3] = []
    back_ring: list[Vec3] = []
    for i in range(segments):
        a = (2.0 * math.pi * i) / segments
        lx = math.cos(a) * radius
        ly = math.sin(a) * radius
        fx, fz = _rot_y(lx, hd, yaw_rad)
        bx, bz = _rot_y(lx, -hd, yaw_rad)
        front_ring.append((cx + fx, cy + ly, cz + fz))
        back_ring.append((cx + bx, cy + ly, cz + bz))
    for i in range(segments):
        j = (i + 1) % segments
        faces.append(
            Face3D(
                verts=[back_ring[i], back_ring[j], front_ring[j], front_ring[i]],
                color=shell_color,
                layer=2,
                double_sided=True,
            )
        )
    faces.append(Face3D(verts=front_ring, color=head_color, layer=2, double_sided=True, edge_color=(40, 40, 45)))
    faces.append(Face3D(verts=list(reversed(back_ring)), color=_scale_rgb(head_color, 0.85), layer=2, double_sided=True))


def _add_equipment_model(
    faces: list[Face3D],
    lines: list[Line3D],
    halos: list[LightHalo3D],
    eq: EquipmentItem,
    floor_y: float,
    ceiling_h: float,
    accent_glow: RGB,
) -> None:
    ex, ez = eq.x, eq.z
    yaw = math.radians(eq.facing_deg)
    sc = max(0.55, min(2.0, eq.scale))

    def wp(lx: float, ly: float, lz: float) -> Vec3:
        rx, rz = _rot_y(lx * sc, lz * sc, yaw)
        return (ex + rx, floor_y + ly * sc, ez + rz)

    et = eq.equip_type
    if et == "pa_speaker":
        # Heavy PA Subwoofer + Top Line-Array Cabinet
        p1 = wp(0.0, 0.50, 0.0)
        _add_box(faces, p1[0], p1[1], p1[2], 0.92 * sc, 1.00 * sc, 0.78 * sc, (26, 28, 36), yaw_rad=yaw, edge_color=(78, 86, 102))
        p2 = wp(0.0, 1.48, 0.0)
        _add_box(faces, p2[0], p2[1], p2[2], 0.82 * sc, 0.92 * sc, 0.66 * sc, (34, 38, 48), yaw_rad=yaw, edge_color=(96, 106, 126))
        pg = wp(0.0, 1.48, 0.34)
        _add_box(faces, pg[0], pg[1], pg[2], 0.68 * sc, 0.76 * sc, 0.03 * sc, (54, 60, 74), yaw_rad=yaw)

    elif et == "monitor":
        # Wedge floor monitor
        p = wp(0.0, 0.16, 0.0)
        _add_box(faces, p[0], p[1], p[2], 0.58 * sc, 0.30 * sc, 0.38 * sc, (30, 34, 42), yaw_rad=yaw, edge_color=(82, 92, 110))
        pg = wp(0.0, 0.22, 0.19)
        _add_box(faces, pg[0], pg[1], pg[2], 0.48 * sc, 0.18 * sc, 0.02 * sc, (52, 58, 70), yaw_rad=yaw)

    elif et == "guitar_amp":
        # Classic 4x12 guitar stack (cab + head with gold control panel)
        cab = wp(0.0, 0.44, 0.0)
        _add_box(faces, cab[0], cab[1], cab[2], 0.78 * sc, 0.88 * sc, 0.38 * sc, (28, 30, 36), yaw_rad=yaw, edge_color=(88, 90, 98))
        head = wp(0.0, 1.04, 0.0)
        _add_box(faces, head[0], head[1], head[2], 0.74 * sc, 0.30 * sc, 0.32 * sc, (34, 34, 40), yaw_rad=yaw, edge_color=(120, 100, 62))
        panel = wp(0.0, 1.00, 0.17)
        _add_box(faces, panel[0], panel[1], panel[2], 0.66 * sc, 0.12 * sc, 0.02 * sc, (215, 172, 68), yaw_rad=yaw)

    elif et == "bass_amp":
        # Tall 8x10 bass cabinet + amp head
        cab = wp(0.0, 0.62, 0.0)
        _add_box(faces, cab[0], cab[1], cab[2], 0.70 * sc, 1.24 * sc, 0.46 * sc, (26, 30, 38), yaw_rad=yaw, edge_color=(72, 108, 118))
        grill = wp(0.0, 0.60, 0.24)
        _add_box(faces, grill[0], grill[1], grill[2], 0.60 * sc, 1.04 * sc, 0.02 * sc, (56, 66, 76), yaw_rad=yaw)
        head = wp(0.0, 1.36, 0.0)
        _add_box(faces, head[0], head[1], head[2], 0.64 * sc, 0.22 * sc, 0.36 * sc, (36, 42, 52), yaw_rad=yaw, edge_color=(56, 182, 200))

    elif et == "mic_stand":
        base = wp(0.0, 0.0, 0.0)
        top = wp(0.0, 1.44, 0.0)
        tip = wp(0.0, 1.50, 0.16)
        _add_cylinder(faces, base[0], floor_y, base[2], 0.16 * sc, 0.035 * sc, (45, 48, 56), segments=6)
        lines.append(Line3D(base, top, (180, 190, 206), 235, 2.2, layer=2))
        lines.append(Line3D(top, tip, (200, 210, 224), 235, 2.0, layer=2))
        _add_box(faces, tip[0], tip[1], tip[2], 0.06 * sc, 0.06 * sc, 0.11 * sc, (160, 168, 182), yaw_rad=yaw)

    elif et == "dj_booth":
        # DJ / Synth Console Table with glowing deck
        desk = wp(0.0, 0.52, 0.0)
        _add_box(faces, desk[0], desk[1], desk[2], 1.55 * sc, 1.04 * sc, 0.70 * sc, (30, 32, 46), yaw_rad=yaw, edge_color=accent_glow)
        top_p = wp(0.0, 1.06, 0.0)
        _add_box(faces, top_p[0], top_p[1], top_p[2], 1.36 * sc, 0.07 * sc, 0.50 * sc, (44, 48, 66), yaw_rad=yaw, edge_color=(160, 120, 255))
        # Dual jog wheels / screens
        for sx in (-0.36, 0.36):
            jp = wp(sx, 1.10, 0.0)
            _add_cylinder(faces, jp[0], jp[1], jp[2], 0.16 * sc, 0.03 * sc, (175, 110, 255), segments=8, unlit=True)

    elif et == "smoke_machine":
        # Smoke / Haze generator unit + soft rising mist cones
        body = wp(0.0, 0.16, 0.0)
        _add_box(faces, body[0], body[1], body[2], 0.36 * sc, 0.28 * sc, 0.50 * sc, (36, 44, 56), yaw_rad=yaw, edge_color=(90, 195, 240))
        noz = wp(0.0, 0.18, 0.26)
        _add_box(faces, noz[0], noz[1], noz[2], 0.10 * sc, 0.10 * sc, 0.06 * sc, (110, 210, 255), yaw_rad=yaw, unlit=True)
        # Translucent volumetric haze puff rising forward
        p_a = wp(0.0, 0.22, 0.28)
        p_b = wp(-0.65, 0.95, 1.75)
        p_c = wp(0.65, 0.95, 1.75)
        p_d = wp(0.0, 1.45, 1.55)
        haze_col = _blend_rgb((210, 225, 245), accent_glow, 0.35)
        faces.append(Face3D([p_a, p_b, p_c], haze_col, alpha=34, layer=3, unlit=True, double_sided=True))
        faces.append(Face3D([p_a, p_b, p_d], haze_col, alpha=26, layer=3, unlit=True, double_sided=True))
        faces.append(Face3D([p_a, p_c, p_d], haze_col, alpha=26, layer=3, unlit=True, double_sided=True))

    elif et == "truss_pillar":
        # Vertical aluminum lighting tower
        tower_h = max(2.2, min(ceiling_h - floor_y - 0.35, 3.4 * sc))
        base = wp(0.0, 0.05, 0.0)
        _add_box(faces, base[0], base[1], base[2], 0.65 * sc, 0.10 * sc, 0.65 * sc, (56, 62, 74), yaw_rad=yaw)
        col_mid = (ex, floor_y + tower_h * 0.5, ez)
        _add_box(faces, col_mid[0], col_mid[1], col_mid[2], 0.28 * sc, tower_h, 0.28 * sc, (148, 158, 176), yaw_rad=yaw, edge_color=(96, 106, 126))
        top_light = (ex, floor_y + tower_h + 0.12, ez)
        _add_box(faces, top_light[0], top_light[1], top_light[2], 0.34 * sc, 0.22 * sc, 0.26 * sc, (34, 38, 48), yaw_rad=yaw, edge_color=accent_glow)
        halos.append(LightHalo3D(pos=(ex, floor_y + tower_h + 0.16, ez), color=accent_glow, radius_m=0.42 * sc))


def _add_member_model(
    faces: list[Face3D],
    lines: list[Line3D],
    spheres: list[Sphere3D],
    capsules: list[Capsule3D],
    labels: list[Label3D],
    member: BandMember,
    stage_y: float,
    exclude_body: bool = False,
) -> None:
    mx, mz = member.x, member.z
    yaw = math.radians(member.facing_deg)
    accent = _hex_to_rgb(member.color)
    h = member.height
    scale = h / 1.72
    bt = BODY_TYPE_DEFAULTS.get(member.body_type, BODY_TYPE_DEFAULTS["standard"])
    tw_s = float(bt["torso_w"])
    td_s = float(bt["torso_d"])
    limb_s = float(bt["limb"])
    head_s = float(bt["head"])

    skin: RGB = (238, 200, 172)
    hair: RGB = (38, 34, 46)
    pants: RGB = (36, 42, 58)
    shoes: RGB = (28, 30, 38)
    jacket = _blend_rgb(accent, (36, 38, 52), 0.28)
    sleeve = _scale_rgb(jacket, 0.92)

    def world_pt(lx: float, ly: float, lz: float) -> Vec3:
        rx, rz = _rot_y(lx, lz, yaw)
        return (mx + rx, stage_y + ly, mz + rz)

    # Role-specific instruments & gear (always rendered so member sees own gear in FPS!)
    if member.role == "Vocal":
        stand_base = world_pt(0.0, 0.0, 0.56)
        stand_top = world_pt(0.0, 1.32 * scale, 0.56)
        mic_tip = world_pt(0.0, 1.36 * scale, 0.44)
        _add_cylinder(faces, stand_base[0], stage_y, stand_base[2], 0.14, 0.03, (45, 48, 56), segments=8)
        lines.append(Line3D(stand_base, stand_top, (165, 175, 190), 210, 2.0, layer=2))
        lines.append(Line3D(stand_top, mic_tip, (180, 190, 205), 210, 1.8, layer=2))
        if not exclude_body:
            spheres.append(Sphere3D(mic_tip, 0.042, (165, 174, 192), layer=2))

    elif member.role == "Guitar":
        if not exclude_body:
            gz = 0.16 + 0.09 * td_s
            g_l = world_pt(-0.04, 0.92 * scale, gz)
            g_r = world_pt(0.18, 1.00 * scale, gz)
            capsules.append(Capsule3D(g_l, g_r, 0.125, 0.105, accent, layer=2, sort_bias=-0.03))
            g_neck0 = world_pt(0.18, 1.00 * scale, gz)
            g_neck1 = world_pt(0.64, 1.19 * scale, gz + 0.04)
            lines.append(Line3D(g_neck0, g_neck1, (220, 190, 150), 255, 3.8, layer=2))

    elif member.role == "Bass":
        if not exclude_body:
            bz = 0.16 + 0.09 * td_s
            b_l = world_pt(-0.05, 0.92 * scale, bz)
            b_r = world_pt(0.19, 1.01 * scale, bz)
            capsules.append(Capsule3D(b_l, b_r, 0.13, 0.11, accent, layer=2, sort_bias=-0.03))
            b_neck0 = world_pt(0.19, 1.01 * scale, bz)
            b_neck1 = world_pt(0.78, 1.25 * scale, bz + 0.04)
            lines.append(Line3D(b_neck0, b_neck1, (210, 180, 138), 255, 4.0, layer=2))

    elif member.role == "Drums":
        rug_p = world_pt(0.0, 0.015, 0.25)
        _add_box(faces, rug_p[0], rug_p[1], rug_p[2], 2.1, 0.02, 1.75, (42, 34, 48), yaw_rad=yaw, layer=1)
        kick_p = world_pt(0.0, 0.34, 0.58)
        _add_horizontal_drum(faces, kick_p[0], kick_p[1], kick_p[2], 0.33, 0.46, yaw, accent, (238, 236, 228))
        snare_p = world_pt(-0.34, 0.68, 0.32)
        _add_cylinder(faces, snare_p[0], snare_p[1] - 0.08, snare_p[2], 0.19, 0.14, (195, 200, 210), top_color=(242, 242, 236))
        tom1_p = world_pt(-0.18, 0.80, 0.56)
        _add_cylinder(faces, tom1_p[0], tom1_p[1] - 0.11, tom1_p[2], 0.16, 0.20, accent, top_color=(240, 240, 234))
        tom2_p = world_pt(0.20, 0.78, 0.56)
        _add_cylinder(faces, tom2_p[0], tom2_p[1] - 0.12, tom2_p[2], 0.18, 0.22, accent, top_color=(240, 240, 234))
        ftom_p = world_pt(0.50, 0.42, 0.28)
        _add_cylinder(faces, ftom_p[0], ftom_p[1] - 0.18, ftom_p[2], 0.22, 0.38, accent, top_color=(240, 240, 234))
        cymbal_gold: RGB = (224, 188, 76)
        for lx, ly, lz, rad in [(-0.62, 1.02, 0.35, 0.21), (-0.52, 1.32, 0.68, 0.24), (0.64, 1.24, 0.58, 0.27)]:
            cp = world_pt(lx, ly, lz)
            bp = world_pt(lx, 0.0, lz)
            lines.append(Line3D(bp, cp, (170, 178, 190), 220, 1.8, layer=2))
            _add_cylinder(faces, cp[0], cp[1], cp[2], rad, 0.02, cymbal_gold, segments=10, top_color=(246, 214, 102))

    elif member.role == "Keyboard":
        kb_p = world_pt(0.0, 0.90, 0.44)
        _add_box(faces, kb_p[0], kb_p[1], kb_p[2], 1.28, 0.10, 0.34, (32, 34, 42), yaw_rad=yaw, edge_color=accent)
        keys_p = world_pt(0.0, 0.955, 0.40)
        _add_box(faces, keys_p[0], keys_p[1], keys_p[2], 1.14, 0.02, 0.15, (242, 244, 248), yaw_rad=yaw)
        l0, l1 = world_pt(-0.42, 0.0, 0.44), world_pt(0.42, 0.86, 0.44)
        r0, r1 = world_pt(0.42, 0.0, 0.44), world_pt(-0.42, 0.86, 0.44)
        lines.append(Line3D(l0, l1, (150, 158, 172), 230, 2.4, layer=2))
        lines.append(Line3D(r0, r1, (150, 158, 172), 230, 2.4, layer=2))

    if exclude_body:
        return

    # Smooth rounded 3D human figure scaled by height & body_type
    is_seated = member.role == "Drums"
    y_hip = (0.58 if is_seated else 0.82) * scale
    y_shoulder = y_hip + 0.50 * scale
    head_y = y_shoulder + 0.21 * scale

    # Rounded legs + shoes
    leg_off = 0.105 * max(0.88, tw_s)
    leg_r_top = 0.088 * limb_s
    leg_r_bot = 0.068 * limb_s
    for side in (-leg_off, leg_off):
        hip_p = world_pt(side, y_hip, 0.0)
        if is_seated:
            knee_p = world_pt(side, y_hip - 0.06 * scale, 0.26)
            foot_p = world_pt(side, 0.07, 0.30)
            capsules.append(Capsule3D(hip_p, knee_p, leg_r_top, leg_r_bot * 1.05, pants, layer=2))
            capsules.append(Capsule3D(knee_p, foot_p, leg_r_bot * 1.05, leg_r_bot, pants, layer=2))
        else:
            foot_p = world_pt(side * 1.08, 0.07, 0.0)
            capsules.append(Capsule3D(hip_p, foot_p, leg_r_top, leg_r_bot, pants, layer=2))
            spheres.append(Sphere3D(world_pt(side * 1.08, 0.055, 0.05), 0.072 * limb_s, shoes, layer=2))

    # Rounded sculptural torso (center + left/right shoulder lobes for realistic front/side proportions & body build)
    r_chest = 0.125 * td_s
    r_waist = (0.145 if member.body_type == "sturdy" else (0.102 if member.body_type == "athletic" else 0.112)) * td_s
    sh_off = 0.115 * tw_s
    capsules.append(
        Capsule3D(
            world_pt(0.0, y_hip + 0.06 * scale, 0.0),
            world_pt(0.0, y_shoulder - 0.02 * scale, 0.0),
            r_waist,
            r_chest,
            jacket,
            layer=2,
        )
    )
    # Smooth shoulder bar capsule giving rounded shoulders & clear body_type silhouette
    sh_cap_r = 0.108 * max(0.85, (tw_s + td_s) * 0.5)
    capsules.append(
        Capsule3D(
            world_pt(-sh_off, y_shoulder - 0.03 * scale, 0.0),
            world_pt(sh_off, y_shoulder - 0.03 * scale, 0.0),
            sh_cap_r,
            sh_cap_r,
            jacket,
            layer=2,
        )
    )
    if member.body_type == "sturdy":
        # Fuller rounded midsection for sturdy build
        spheres.append(Sphere3D(world_pt(0.0, y_hip + 0.18 * scale, 0.03), 0.175 * td_s, jacket, layer=2))

    # Neck
    capsules.append(
        Capsule3D(
            world_pt(0.0, y_shoulder + 0.02 * scale, 0.0),
            world_pt(0.0, head_y - 0.08 * scale, 0.0),
            0.055 * head_s,
            0.052 * head_s,
            skin,
            layer=2,
        )
    )

    # Rounded arms & hands (lightly posed per role!)
    arm_r_top = 0.068 * limb_s
    arm_r_bot = 0.052 * limb_s
    arm_x = sh_off + sh_cap_r * 0.78
    if member.role == "Vocal":
        # Left arm relaxed, right arm raised slightly toward mic
        l_sh, l_ha = world_pt(-arm_x, y_shoulder - 0.04 * scale, 0.0), world_pt(-arm_x * 1.06, y_hip + 0.02 * scale, 0.08)
        r_sh, r_ha = world_pt(arm_x, y_shoulder - 0.04 * scale, 0.0), world_pt(arm_x * 0.42, y_shoulder - 0.06 * scale, 0.32)
    elif member.role in ("Guitar", "Bass"):
        # Left hand strumming, right hand reaching neck
        l_sh, l_ha = world_pt(-arm_x, y_shoulder - 0.04 * scale, 0.0), world_pt(-0.02, y_hip + 0.12 * scale, 0.24)
        r_sh, r_ha = world_pt(arm_x, y_shoulder - 0.04 * scale, 0.0), world_pt(0.40, y_hip + 0.28 * scale, 0.24)
    elif member.role in ("Drums", "Keyboard"):
        l_sh, l_ha = world_pt(-arm_x, y_shoulder - 0.04 * scale, 0.0), world_pt(-0.24, y_hip + 0.16 * scale, 0.34)
        r_sh, r_ha = world_pt(arm_x, y_shoulder - 0.04 * scale, 0.0), world_pt(0.24, y_hip + 0.16 * scale, 0.34)
    else:
        l_sh, l_ha = world_pt(-arm_x, y_shoulder - 0.04 * scale, 0.0), world_pt(-arm_x * 1.05, y_hip + 0.02 * scale, 0.10)
        r_sh, r_ha = world_pt(arm_x, y_shoulder - 0.04 * scale, 0.0), world_pt(arm_x * 1.05, y_hip + 0.02 * scale, 0.10)

    capsules.append(Capsule3D(l_sh, l_ha, arm_r_top, arm_r_bot, sleeve, layer=2))
    capsules.append(Capsule3D(r_sh, r_ha, arm_r_top, arm_r_bot, sleeve, layer=2))
    spheres.append(Sphere3D(l_ha, 0.054 * limb_s, skin, layer=2))
    spheres.append(Sphere3D(r_ha, 0.054 * limb_s, skin, layer=2))

    # Smooth rounded head sphere + back/top rounded hair dome (looks natural from both front & behind!)
    head_r = 0.132 * head_s
    spheres.append(Sphere3D(world_pt(0.0, head_y, 0.0), head_r, skin, layer=2))
    spheres.append(Sphere3D(world_pt(0.0, head_y + 0.032 * head_s, -0.028 * head_s), head_r * 1.04, hair, layer=2))

    # Colored stage spot ring under feet
    _add_cylinder(faces, mx, stage_y + 0.008, mz, 0.36 * max(0.9, tw_s * 0.92), 0.012, accent, segments=14, layer=1, unlit=True)

    # Floating label above head
    labels.append(
        Label3D(
            pos=(mx, stage_y + head_y + 0.36, mz),
            text=member.name,
            subtext=member.role,
            color=accent,
        )
    )


def build_venue_scene(
    state: SimulationState,
    exclude_member_id: int | None = None,
    camera_clearance_xz: tuple[float, float] | None = None,
    show_spotlights: bool = True,
    show_audience: bool = True,
) -> tuple[list[Face3D], list[Line3D], list[Sphere3D], list[Capsule3D], list[Label3D], list[LightHalo3D]]:
    venue = state.venue
    boundary = state.boundary
    theme = venue.theme
    w, d, h = venue.width, venue.depth, venue.height
    sh = venue.stage_height

    faces: list[Face3D] = []
    lines: list[Line3D] = []
    spheres: list[Sphere3D] = []
    capsules: list[Capsule3D] = []
    labels: list[Label3D] = []
    halos: list[LightHalo3D] = []

    # ---------------------------------------------------------
    # LAYER 0: Room Shell (inward-facing so exterior orbit sees inside!)
    # ---------------------------------------------------------
    # Audience & full venue floor (subdivided for cleaner depth/lighting)
    nx_f = max(4, min(10, int(w / 2.5)))
    nz_f = max(5, min(12, int(d / 3.0)))
    dx_f = w / nx_f
    dz_f = d / nz_f
    for ix in range(nx_f):
        for iz in range(nz_f):
            x0, x1 = ix * dx_f, (ix + 1) * dx_f
            z0, z1 = iz * dz_f, (iz + 1) * dz_f
            shade = 0.96 if (ix + iz) % 2 == 0 else 1.04
            faces.append(
                Face3D(
                    verts=[(x0, 0.0, z0), (x0, 0.0, z1), (x1, 0.0, z1), (x1, 0.0, z0)],
                    color=_scale_rgb(theme.floor_color, shade),
                    layer=0,
                )
            )

    # Floor perspective grid lines
    grid_col = _blend_rgb(theme.floor_color, (130, 145, 175), 0.22)
    step = 2.0 if max(w, d) <= 26 else 4.0
    gx = step
    while gx < w - 0.1:
        lines.append(Line3D((gx, 0.01, 0.0), (gx, 0.01, d), grid_col, 90, 1.0, layer=0))
        gx += step
    gz = step
    while gz < d - 0.1:
        lines.append(Line3D((0.0, 0.01, gz), (w, 0.01, gz), grid_col, 90, 1.0, layer=0))
        gz += step

    # Ceiling (inward normal = (0, -1, 0))
    ceil_col = _scale_rgb(theme.wall_color, 0.68)
    faces.append(
        Face3D(
            verts=[(0.0, h, 0.0), (w, h, 0.0), (w, h, d), (0.0, h, d)],
            color=ceil_col,
            layer=0,
        )
    )

    # Stage backdrop wall at z = 0 (inward normal = (0, 0, +1))
    backdrop_col = _scale_rgb(theme.wall_color, 0.78)
    faces.append(
        Face3D(
            verts=[(0.0, 0.0, 0.0), (w, 0.0, 0.0), (w, h, 0.0), (0.0, h, 0.0)],
            color=backdrop_col,
            layer=0,
        )
    )
    # Acoustic curtain / LED backdrop banner on stage back wall
    banner_margin = max(0.8, w * 0.10)
    banner_b = min(h - 1.2, sh + 0.6)
    banner_t = min(h - 0.45, max(banner_b + 1.4, h * 0.80))
    faces.append(
        Face3D(
            verts=[
                (banner_margin, banner_b, 0.04),
                (w - banner_margin, banner_b, 0.04),
                (w - banner_margin, banner_t, 0.04),
                (banner_margin, banner_t, 0.04),
            ],
            color=_blend_rgb(backdrop_col, theme.stage_edge_glow, 0.24),
            layer=0,
            edge_color=theme.stage_edge_glow,
            edge_alpha=145,
        )
    )

    # Rear audience wall at z = d (inward normal = (0, 0, -1))
    faces.append(
        Face3D(
            verts=[(w, 0.0, d), (0.0, 0.0, d), (0.0, h, d), (w, h, d)],
            color=_scale_rgb(theme.wall_color, 0.88),
            layer=0,
        )
    )
    # Glowing green EXIT sign & rear doors on audience rear wall
    door_w = min(2.4, w * 0.22)
    door_h = min(2.3, h * 0.55)
    cx = w * 0.5
    faces.append(
        Face3D(
            verts=[
                (cx + door_w * 0.5, 0.02, d - 0.04),
                (cx - door_w * 0.5, 0.02, d - 0.04),
                (cx - door_w * 0.5, door_h, d - 0.04),
                (cx + door_w * 0.5, door_h, d - 0.04),
            ],
            color=(26, 30, 38),
            layer=0,
            edge_color=(90, 100, 118),
        )
    )
    faces.append(
        Face3D(
            verts=[
                (cx + 0.42, door_h + 0.16, d - 0.05),
                (cx - 0.42, door_h + 0.16, d - 0.05),
                (cx - 0.42, door_h + 0.46, d - 0.05),
                (cx + 0.42, door_h + 0.46, d - 0.05),
            ],
            color=(40, 225, 115),
            layer=0,
            unlit=True,
        )
    )

    # Left wall at x = 0 (inward normal = (+1, 0, 0))
    faces.append(
        Face3D(
            verts=[(0.0, 0.0, d), (0.0, 0.0, 0.0), (0.0, h, 0.0), (0.0, h, d)],
            color=theme.wall_color,
            layer=0,
        )
    )
    # Right wall at x = w (inward normal = (-1, 0, 0))
    faces.append(
        Face3D(
            verts=[(w, 0.0, 0.0), (w, 0.0, d), (w, h, d), (w, h, 0.0)],
            color=theme.wall_color,
            layer=0,
        )
    )
    # Acoustic ribs along side walls for depth perception
    rib_z = 2.0
    rib_col = _scale_rgb(theme.wall_color, 0.72)
    while rib_z < d - 1.2:
        lines.append(Line3D((0.03, 0.0, rib_z), (0.03, h, rib_z), rib_col, 130, 1.5, layer=0))
        lines.append(Line3D((w - 0.03, 0.0, rib_z), (w - 0.03, h, rib_z), rib_col, 130, 1.5, layer=0))
        rib_z += 3.0

    # ---------------------------------------------------------
    # LAYER 1: Elevated Stage Platform + Boundary Skirt + LED Strip
    # ---------------------------------------------------------
    b_pts = boundary.get_boundary_polyline(venue, curve_segments=20)
    skirt_col = _scale_rgb(theme.stage_color, 0.52)

    for i in range(len(b_pts) - 1):
        x0, z0 = b_pts[i]
        x1, z1 = b_pts[i + 1]
        # Stage deck strip from z=0 to boundary segment (only when x1 > x0)
        if abs(x1 - x0) > 1e-4:
            # Subdivide depth into 2 strips for smoother perspective
            zm0, zm1 = z0 * 0.5, z1 * 0.5
            faces.append(
                Face3D(
                    verts=[(x0, sh, 0.0), (x0, sh, zm0), (x1, sh, zm1), (x1, sh, 0.0)],
                    color=_scale_rgb(theme.stage_color, 0.96),
                    layer=1,
                    double_sided=True,
                )
            )
            faces.append(
                Face3D(
                    verts=[(x0, sh, zm0), (x0, sh, z0), (x1, sh, z1), (x1, sh, zm1)],
                    color=_scale_rgb(theme.stage_color, 1.04),
                    layer=1,
                    double_sided=True,
                )
            )

        # Stage vertical front/side skirt
        if sh > 0.02:
            faces.append(
                Face3D(
                    verts=[(x0, 0.0, z0), (x1, 0.0, z1), (x1, sh, z1), (x0, sh, z0)],
                    color=skirt_col,
                    layer=1,
                    double_sided=True,
                    edge_color=(20, 22, 30),
                )
            )
            # Glowing LED trim strip along top edge of stage boundary
            led_h = min(0.08, sh * 0.25)
            faces.append(
                Face3D(
                    verts=[(x0, sh - led_h, z0), (x1, sh - led_h, z1), (x1, sh, z1), (x0, sh, z0)],
                    color=theme.stage_edge_glow,
                    layer=1,
                    unlit=True,
                    double_sided=True,
                )
            )
        else:
            lines.append(Line3D((x0, 0.02, z0), (x1, 0.02, z1), theme.stage_edge_glow, 240, 3.0, layer=1))

    # Stage floor subtle grid lines
    st_grid = _blend_rgb(theme.stage_color, theme.stage_edge_glow, 0.18)
    gx = 2.0
    while gx < w - 0.2:
        zb = boundary.depth_at_x(gx, venue)
        lines.append(Line3D((gx, sh + 0.01, 0.0), (gx, sh + 0.01, zb), st_grid, 80, 1.0, layer=1))
        gx += 2.0

    # ---------------------------------------------------------
    # LAYER 2: Overhead Truss, User Spotlights, User Equipment, FOH Desk
    # ---------------------------------------------------------
    truss_y = max(sh + 2.4, h - 0.72)
    front_truss_z = max(1.5, min(d - 1.5, boundary.base_depth - 0.35))
    rear_truss_z = max(0.8, boundary.base_depth * 0.28)
    truss_col: RGB = (140, 148, 165)

    for tz in (front_truss_z, rear_truss_z):
        _add_box(faces, w * 0.5, truss_y, tz, w - 0.6, 0.24, 0.24, truss_col, layer=2, edge_color=(90, 96, 112))
        for rx in (0.8, w * 0.33, w * 0.67, w - 0.8):
            lines.append(Line3D((rx, truss_y + 0.12, tz), (rx, h, tz), (110, 118, 132), 180, 1.6, layer=2))

    # User-placed Spotlights (custom position, target, color, spread, intensity)
    for sp in state.spotlights:
        lcol = _hex_to_rgb(sp.color)
        ly = truss_y - 0.20
        # Suspension mount if away from main trusses
        if min(abs(sp.z - front_truss_z), abs(sp.z - rear_truss_z)) > 0.35:
            lines.append(Line3D((sp.x, ly + 0.12, sp.z), (sp.x, h, sp.z), (105, 112, 128), 160, 1.5, layer=2))
        # Lamp housing + colored lens
        _add_box(faces, sp.x, ly, sp.z, 0.24, 0.22, 0.28, (32, 34, 42), layer=2, edge_color=(84, 90, 108))
        _add_box(faces, sp.x, ly - 0.06, sp.z, 0.15, 0.06, 0.15, lcol, layer=2, unlit=True)

        if show_spotlights:
            halos.append(LightHalo3D(pos=(sp.x, ly - 0.08, sp.z), color=lcol, radius_m=0.58 * max(0.5, sp.intensity)))
            target_on_stage = boundary.is_on_stage(sp.target_x, sp.target_z, venue)
            target_y = sh if target_on_stage else 0.0
            top_p = (sp.x, ly - 0.08, sp.z)
            sr = max(0.45, sp.spread)
            p_l = (sp.target_x - sr, target_y + 0.02, sp.target_z)
            p_r = (sp.target_x + sr, target_y + 0.02, sp.target_z)
            p_f = (sp.target_x, target_y + 0.02, sp.target_z + sr * 0.85)
            p_b = (sp.target_x, target_y + 0.02, sp.target_z - sr * 0.85)
            base_alpha = 34 if theme.key != "rehearsal_bright" else 16
            beam_alpha = max(8, min(68, int(base_alpha * sp.intensity)))
            faces.append(Face3D([top_p, p_l, p_r], lcol, alpha=beam_alpha, layer=3, unlit=True, double_sided=True))
            faces.append(Face3D([top_p, p_b, p_f], lcol, alpha=beam_alpha, layer=3, unlit=True, double_sided=True))

            # Glowing floor light pool disc where spotlight hits
            pool_pts: list[Vec3] = []
            for seg in range(10):
                ang = (2.0 * math.pi * seg) / 10
                pool_pts.append((sp.target_x + math.cos(ang) * sr * 0.85, target_y + 0.018, sp.target_z + math.sin(ang) * sr * 0.85))
            faces.append(Face3D(pool_pts, lcol, alpha=min(75, int(48 * sp.intensity)), layer=1, unlit=True, double_sided=True))

    # User-placed Stage & Venue Equipment (PA, Monitors, Amps, DJ, Smoke, Truss Pillars)
    for eq in state.equipment:
        eq_y = sh if boundary.is_on_stage(eq.x, eq.z, venue) else 0.0
        _add_equipment_model(faces, lines, halos, eq, floor_y=eq_y, ceiling_h=h, accent_glow=theme.stage_edge_glow)

    # Rear FOH (PA/Lighting control booth) near back of audience if room is deep enough
    if d - boundary.max_stage_depth(venue) > 6.0:
        foh_z = d - 2.1
        foh_w = min(3.2, w * 0.26)
        _add_box(faces, w * 0.5, 0.52, foh_z, foh_w, 1.04, 1.1, (32, 36, 46), layer=2, edge_color=(90, 100, 120))
        # Glowing console buttons/monitors
        _add_box(faces, w * 0.5, 1.07, foh_z, foh_w * 0.8, 0.06, 0.62, (46, 54, 72), layer=2, edge_color=theme.stage_edge_glow)
        _add_box(faces, w * 0.5 - 0.4, 1.24, foh_z - 0.25, 0.45, 0.28, 0.04, (58, 170, 235), layer=2, unlit=True)
        _add_box(faces, w * 0.5 + 0.4, 1.24, foh_z - 0.25, 0.45, 0.28, 0.04, (140, 110, 245), layer=2, unlit=True)

    # ---------------------------------------------------------
    # Band Members (smooth rounded 3D figures)
    # ---------------------------------------------------------
    for m in state.members:
        _add_member_model(
            faces,
            lines,
            spheres,
            capsules,
            labels,
            m,
            stage_y=sh,
            exclude_body=(exclude_member_id is not None and m.member_id == exclude_member_id),
        )

    # ---------------------------------------------------------
    # Audience Crowd (smooth rounded 3D silhouettes + lightsticks)
    # ---------------------------------------------------------
    if show_audience and venue.audience_density > 0.02:
        rng = random.Random(int(w * 100) * 997 + int(d * 100) * 31 + int(boundary.base_depth * 10))
        aud_area = boundary.audience_area(venue)
        target_count = int(min(92, max(6, aud_area * 0.50 * venue.audience_density)))
        shirt_palette: list[RGB] = [
            (46, 52, 74),
            (64, 48, 70),
            (42, 62, 78),
            (74, 54, 58),
            (54, 62, 72),
            (78, 66, 92),
        ]
        skin_tone: RGB = (224, 188, 160)
        hair_palette: list[RGB] = [(32, 30, 40), (48, 38, 34), (26, 28, 36), (62, 46, 38)]
        glow_c = theme.glowstick_color
        show_sticks = theme.key != "rehearsal_bright"

        placed = 0
        attempts = 0
        max_attempts = target_count * 7
        while placed < target_count and attempts < max_attempts:
            attempts += 1
            ax = rng.uniform(0.7, w - 0.7)
            front_z = boundary.depth_at_x(ax, venue) + 0.75
            back_z = d - 2.9 if (d - boundary.max_stage_depth(venue) > 6.5 and abs(ax - w * 0.5) < 2.2) else d - 0.85
            if front_z >= back_z:
                continue
            t_bias = rng.random() ** 1.25
            az = front_z + t_bias * (back_z - front_z)

            if camera_clearance_xz is not None:
                dx = ax - camera_clearance_xz[0]
                dz = az - camera_clearance_xz[1]
                if dx * dx + dz * dz < 2.2 * 2.2:
                    continue
                if -3.2 < dz < 0.0 and abs(dx) < 1.35:
                    continue

            ph = rng.uniform(1.56, 1.80)
            build_w = rng.uniform(0.88, 1.16)
            shirt = shirt_palette[placed % len(shirt_palette)]
            hair_c = hair_palette[placed % len(hair_palette)]

            y_sh = ph - 0.34
            # Smooth rounded standing torso + curved shoulder bar
            capsules.append(
                Capsule3D(
                    (ax, 0.14, az),
                    (ax, y_sh, az),
                    0.15 * build_w,
                    0.18 * build_w,
                    shirt,
                    layer=2,
                )
            )
            capsules.append(
                Capsule3D(
                    (ax - 0.11 * build_w, y_sh - 0.02, az),
                    (ax + 0.11 * build_w, y_sh - 0.02, az),
                    0.115 * build_w,
                    0.115 * build_w,
                    shirt,
                    layer=2,
                )
            )
            # Rounded head facing stage (-Z): face sphere slightly toward -Z, hair sphere slightly toward +Z (rear)
            head_y = ph - 0.13
            spheres.append(Sphere3D((ax, head_y, az - 0.012), 0.125, skin_tone, layer=2))
            spheres.append(Sphere3D((ax, head_y + 0.026, az + 0.024), 0.130, hair_c, layer=2))

            # Occasional raised rounded arm with glowing concert lightstick!
            if show_sticks and rng.random() < 0.36:
                side = 0.22 * build_w if rng.random() < 0.5 else -0.22 * build_w
                sh_pt = (ax + side, y_sh - 0.02, az)
                hand_pt = (ax + side * 1.15, ph + rng.uniform(0.06, 0.18), az - 0.08)
                stick_top = (hand_pt[0] + rng.uniform(-0.07, 0.07), hand_pt[1] + rng.uniform(0.22, 0.34), az - 0.12)
                capsules.append(Capsule3D(sh_pt, hand_pt, 0.055, 0.044, shirt, layer=2))
                c_stick = glow_c if rng.random() < 0.62 else theme.spot_colors[placed % len(theme.spot_colors)]
                lines.append(Line3D(hand_pt, stick_top, c_stick, 240, 3.4, layer=2))

            placed += 1

    return faces, lines, spheres, capsules, labels, halos


def _clip_poly_near(cam_verts: list[Vec3], near: float = 0.16) -> list[Vec3]:
    """Sutherland-Hodgman clip against z >= near in camera space."""
    if not cam_verts:
        return []
    out: list[Vec3] = []
    n = len(cam_verts)
    for i in range(n):
        a = cam_verts[i]
        b = cam_verts[(i + 1) % n]
        a_in = a[2] >= near
        b_in = b[2] >= near
        if a_in and b_in:
            out.append(b)
        elif a_in and not b_in:
            t = (near - a[2]) / (b[2] - a[2])
            out.append((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), near))
        elif not a_in and b_in:
            t = (near - a[2]) / (b[2] - a[2])
            out.append((a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), near))
            out.append(b)
    return out


class Scene3DWidget(QWidget):
    """Interactive PySide6 3D viewport with mouse look/orbit, pan, zoom, and PNG export."""

    camera_changed = Signal()

    def __init__(self, title: str, subtitle: str = "", parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.title = title
        self.subtitle = subtitle
        self.state: SimulationState | None = None
        self.camera = Camera3D()
        self._default_camera = Camera3D()
        self.exclude_member_id: int | None = None
        self.camera_clearance_xz: tuple[float, float] | None = None
        self.show_labels: bool = True
        self.show_spotlights: bool = True
        self.show_audience: bool = True

        self._faces: list[Face3D] = []
        self._lines: list[Line3D] = []
        self._spheres: list[Sphere3D] = []
        self._capsules: list[Capsule3D] = []
        self._labels: list[Label3D] = []
        self._halos: list[LightHalo3D] = []

        self._drag_button: Qt.MouseButton | None = None
        self._last_mouse: QPointF | None = None

        self.setMinimumSize(320, 280)
        self.setMouseTracking(True)
        self.setCursor(Qt.CursorShape.OpenHandCursor)

    def set_scene(
        self,
        state: SimulationState,
        exclude_member_id: int | None = None,
        camera_clearance_xz: tuple[float, float] | None = None,
    ) -> None:
        self.state = state
        self.exclude_member_id = exclude_member_id
        self.camera_clearance_xz = camera_clearance_xz
        self.rebuild_geometry()

    def rebuild_geometry(self) -> None:
        if self.state is None:
            return
        eff_exclude = self.exclude_member_id if self.camera.mode == "fps" else None
        eff_clear = self.camera_clearance_xz if self.camera.mode == "fps" else None
        self._faces, self._lines, self._spheres, self._capsules, self._labels, self._halos = build_venue_scene(
            self.state,
            exclude_member_id=eff_exclude,
            camera_clearance_xz=eff_clear,
            show_spotlights=self.show_spotlights,
            show_audience=self.show_audience,
        )
        self.update()

    def configure_camera(
        self,
        mode: CameraMode,
        pos: Vec3,
        look_at: Vec3,
        fov_y: float = 58.0,
        save_as_default: bool = True,
    ) -> None:
        dx = look_at[0] - pos[0]
        dy = look_at[1] - pos[1]
        dz = look_at[2] - pos[2]
        horiz = math.hypot(dx, dz)
        dist = max(0.5, math.sqrt(dx * dx + dy * dy + dz * dz))
        yaw = math.atan2(dx, dz)
        pitch = math.atan2(dy, max(1e-5, horiz))
        self.camera = Camera3D(
            mode=mode,
            pos=pos,
            target=look_at,
            yaw=yaw,
            pitch=max(-1.42, min(1.42, pitch)),
            distance=dist,
            fov_y=fov_y,
        )
        if save_as_default:
            self._default_camera = Camera3D(
                mode=self.camera.mode,
                pos=self.camera.pos,
                target=self.camera.target,
                yaw=self.camera.yaw,
                pitch=self.camera.pitch,
                distance=self.camera.distance,
                fov_y=self.camera.fov_y,
            )
        self.rebuild_geometry()
        self.camera_changed.emit()

    def set_camera_mode(self, mode: CameraMode) -> None:
        if self.camera.mode == mode:
            return
        eye, fwd, _, _ = self.camera.get_vectors()
        if mode == "orbit":
            if self.state is not None:
                v = self.state.venue
                cx = v.width * 0.5
                cz = v.depth * 0.45
                self.camera.target = (cx, v.stage_height + 1.0, cz)
                self.camera.distance = max(v.width, v.depth) * 0.95
                self.camera.yaw = math.pi * 0.80
                self.camera.pitch = -0.42
            self.camera.mode = "orbit"
        else:
            self.camera.pos = self._default_camera.pos
            self.camera.yaw = self._default_camera.yaw
            self.camera.pitch = self._default_camera.pitch
            self.camera.mode = "fps"
        self.rebuild_geometry()
        self.camera_changed.emit()

    def reset_view(self) -> None:
        self.camera = Camera3D(
            mode=self._default_camera.mode,
            pos=self._default_camera.pos,
            target=self._default_camera.target,
            yaw=self._default_camera.yaw,
            pitch=self._default_camera.pitch,
            distance=self._default_camera.distance,
            fov_y=self._default_camera.fov_y,
        )
        self.rebuild_geometry()
        self.camera_changed.emit()

    def render_to_pixmap(self, width: int = 1280, height: int = 720) -> QPixmap:
        pix = QPixmap(width, height)
        painter = QPainter(pix)
        self._paint_scene(painter, width, height)
        painter.end()
        return pix

    # ---------------------------------------------------------
    # Mouse Controls
    # ---------------------------------------------------------
    def mousePressEvent(self, event: QMouseEvent) -> None:
        if event.button() in (Qt.MouseButton.LeftButton, Qt.MouseButton.RightButton, Qt.MouseButton.MiddleButton):
            self._drag_button = event.button()
            self._last_mouse = event.position()
            self.setCursor(Qt.CursorShape.ClosedHandCursor)
            event.accept()

    def mouseReleaseEvent(self, event: QMouseEvent) -> None:
        self._drag_button = None
        self._last_mouse = None
        self.setCursor(Qt.CursorShape.OpenHandCursor)
        event.accept()

    def mouseDoubleClickEvent(self, event: QMouseEvent) -> None:
        self.reset_view()
        event.accept()

    def mouseMoveEvent(self, event: QMouseEvent) -> None:
        if self._drag_button is None or self._last_mouse is None:
            return
        pos = event.position()
        dx = pos.x() - self._last_mouse.x()
        dy = pos.y() - self._last_mouse.y()
        self._last_mouse = pos

        shift_held = bool(event.modifiers() & Qt.KeyboardModifier.ShiftModifier)
        is_pan = (
            self._drag_button in (Qt.MouseButton.RightButton, Qt.MouseButton.MiddleButton)
            or (self._drag_button == Qt.MouseButton.LeftButton and shift_held)
        )

        if not is_pan:
            # Rotate camera (Left Drag)
            sens = 0.0055
            if self.camera.mode == "fps":
                self.camera.yaw += dx * sens
                self.camera.pitch = max(-1.35, min(1.35, self.camera.pitch + dy * sens))
            else:
                self.camera.yaw += dx * sens * 1.15
                self.camera.pitch = max(-1.45, min(0.45, self.camera.pitch - dy * sens))
        else:
            # Pan / walk horizontally
            _, fwd, right, _ = self.camera.get_vectors()
            fwd_xz = _norm((fwd[0], 0.0, fwd[2]))
            move_scale = 0.028 if self.camera.mode == "fps" else max(0.02, self.camera.distance * 0.0025)
            move_x = (-right[0] * dx + fwd_xz[0] * dy) * move_scale
            move_z = (-right[2] * dx + fwd_xz[2] * dy) * move_scale
            if self.camera.mode == "fps":
                nx = self.camera.pos[0] + move_x
                nz = self.camera.pos[2] + move_z
                if self.state is not None:
                    v = self.state.venue
                    nx = max(0.4, min(v.width - 0.4, nx))
                    nz = max(0.4, min(v.depth - 0.4, nz))
                self.camera.pos = (nx, self.camera.pos[1], nz)
            else:
                self.camera.target = (
                    self.camera.target[0] + move_x,
                    self.camera.target[1],
                    self.camera.target[2] + move_z,
                )

        self.update()
        self.camera_changed.emit()
        event.accept()

    def wheelEvent(self, event: QWheelEvent) -> None:
        delta = event.angleDelta().y()
        if delta == 0:
            return
        steps = delta / 120.0
        if self.camera.mode == "orbit":
            self.camera.distance = max(2.0, min(95.0, self.camera.distance * (0.88 ** steps)))
        else:
            if event.modifiers() & Qt.KeyboardModifier.ControlModifier:
                # Zoom FOV
                self.camera.fov_y = max(28.0, min(92.0, self.camera.fov_y - steps * 3.5))
            else:
                # Dolly forward/backward along horizontal view direction
                _, fwd, _, _ = self.camera.get_vectors()
                fwd_xz = _norm((fwd[0], 0.0, fwd[2]))
                step_m = 0.85 * steps
                nx = self.camera.pos[0] + fwd_xz[0] * step_m
                nz = self.camera.pos[2] + fwd_xz[2] * step_m
                if self.state is not None:
                    v = self.state.venue
                    nx = max(0.4, min(v.width - 0.4, nx))
                    nz = max(0.4, min(v.depth - 0.4, nz))
                self.camera.pos = (nx, self.camera.pos[1], nz)
        self.update()
        self.camera_changed.emit()
        event.accept()

    # ---------------------------------------------------------
    # Rendering Pipeline
    # ---------------------------------------------------------
    def paintEvent(self, event) -> None:  # type: ignore[override]
        painter = QPainter(self)
        self._paint_scene(painter, self.width(), self.height())
        painter.end()

    def _paint_scene(self, painter: QPainter, width: int, height: int) -> None:
        painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)

        theme = self.state.venue.theme if self.state else None
        top_c = QColor(*theme.sky_top) if theme else QColor(14, 18, 32)
        bot_c = QColor(*theme.sky_bottom) if theme else QColor(28, 34, 56)

        bg_grad = QLinearGradient(0, 0, 0, height)
        bg_grad.setColorAt(0.0, top_c)
        bg_grad.setColorAt(1.0, bot_c)
        painter.fillRect(0, 0, width, height, bg_grad)

        if self.state is None:
            return

        eye, fwd, right, up = self.camera.get_vectors()
        focal = (0.5 * height) / math.tan(math.radians(self.camera.fov_y) * 0.5)
        half_w = width * 0.5
        half_h = height * 0.5
        near = 0.16

        # Primary directional light (overhead stage rig lighting)
        light_dir = _norm((0.28, 0.86, 0.42))
        ambient = theme.ambient if theme else 0.45

        def to_cam(p: Vec3) -> Vec3:
            dx = p[0] - eye[0]
            dy = p[1] - eye[1]
            dz = p[2] - eye[2]
            return (
                dx * right[0] + dy * right[1] + dz * right[2],
                dx * up[0] + dy * up[1] + dz * up[2],
                dx * fwd[0] + dy * fwd[1] + dz * fwd[2],
            )

        def project_cam(c: Vec3) -> QPointF:
            inv_z = focal / c[2]
            return QPointF(half_w + c[0] * inv_z, half_h - c[1] * inv_z)

        # Unified depth-sorted draw items per layer: (avg_z, kind, payload)
        # kind: 0=poly, 1=line, 2=sphere, 3=capsule
        layered_items: list[list[tuple[float, int, object]]] = [[], [], [], []]

        for face in self._faces:
            verts = face.verts
            if len(verts) < 3:
                continue

            v0, v1, v2 = verts[0], verts[1], verts[2]
            normal = _norm(_cross(_sub(v1, v0), _sub(v2, v0)))

            if not face.double_sided:
                to_eye = _sub(eye, v0)
                if _dot(normal, to_eye) <= 0.0:
                    continue

            cam_pts = [to_cam(v) for v in verts]
            if all(p[2] < near for p in cam_pts):
                continue
            clipped = _clip_poly_near(cam_pts, near)
            if len(clipped) < 3:
                continue

            avg_z = sum(p[2] for p in clipped) / len(clipped) + face.sort_bias

            poly = QPolygonF([project_cam(p) for p in clipped])
            br = poly.boundingRect()
            if br.right() < -20 or br.left() > width + 20 or br.bottom() < -20 or br.top() > height + 20:
                continue

            if face.unlit:
                sr, sg, sb = face.color
            else:
                ndotl = abs(_dot(normal, light_dir)) if face.double_sided else max(0.0, _dot(normal, light_dir))
                dist_fade = max(0.62, 1.0 - avg_z * 0.0085)
                intensity = (ambient + (1.0 - ambient) * (0.25 + 0.75 * ndotl)) * dist_fade
                sr, sg, sb = _scale_rgb(face.color, intensity)

            fill_q = QColor(sr, sg, sb, face.alpha)
            edge_q = QColor(*face.edge_color, face.edge_alpha) if face.edge_color else None
            layered_items[face.layer].append((avg_z, 0, (poly, fill_q, edge_q)))

        for ln in self._lines:
            c0 = to_cam(ln.p0)
            c1 = to_cam(ln.p1)
            if c0[2] < near and c1[2] < near:
                continue
            if c0[2] < near:
                t = (near - c0[2]) / (c1[2] - c0[2])
                c0 = (c0[0] + t * (c1[0] - c0[0]), c0[1] + t * (c1[1] - c0[1]), near)
            elif c1[2] < near:
                t = (near - c1[2]) / (c0[2] - c1[2])
                c1 = (c1[0] + t * (c0[0] - c1[0]), c1[1] + t * (c0[1] - c1[1]), near)
            p0 = project_cam(c0)
            p1 = project_cam(c1)
            avg_z = 0.5 * (c0[2] + c1[2])
            layered_items[ln.layer].append((avg_z, 1, (p0, p1, QColor(*ln.color, ln.alpha), ln.width)))

        for sp in self._spheres:
            sc = to_cam(sp.center)
            if sc[2] < near + 0.05:
                continue
            pt = project_cam(sc)
            r_px = (sp.radius / sc[2]) * focal
            if r_px < 1.0:
                continue
            if pt.x() + r_px < -10 or pt.x() - r_px > width + 10 or pt.y() + r_px < -10 or pt.y() - r_px > height + 10:
                continue
            dist_fade = max(0.62, 1.0 - sc[2] * 0.0085)
            base_rgb = sp.color if sp.unlit else _scale_rgb(sp.color, dist_fade)
            layered_items[sp.layer].append((sc[2] + sp.sort_bias, 2, (pt, r_px, base_rgb, sp.alpha, sp.unlit)))

        for cap in self._capsules:
            c0 = to_cam(cap.p0)
            c1 = to_cam(cap.p1)
            if c0[2] < near + 0.05 and c1[2] < near + 0.05:
                continue
            r0_w, r1_w = cap.r0, cap.r1
            if c0[2] < near + 0.05:
                t = (near + 0.05 - c0[2]) / (c1[2] - c0[2])
                c0 = (c0[0] + t * (c1[0] - c0[0]), c0[1] + t * (c1[1] - c0[1]), near + 0.05)
                r0_w = cap.r0 + t * (cap.r1 - cap.r0)
            elif c1[2] < near + 0.05:
                t = (near + 0.05 - c1[2]) / (c0[2] - c1[2])
                c1 = (c1[0] + t * (c0[0] - c1[0]), c1[1] + t * (c0[1] - c1[1]), near + 0.05)
                r1_w = cap.r1 + t * (cap.r0 - cap.r1)
            p0 = project_cam(c0)
            p1 = project_cam(c1)
            r0_px = max(1.0, (r0_w / c0[2]) * focal)
            r1_px = max(1.0, (r1_w / c1[2]) * focal)
            max_r = max(r0_px, r1_px)
            if max(p0.x(), p1.x()) + max_r < -15 or min(p0.x(), p1.x()) - max_r > width + 15:
                continue
            if max(p0.y(), p1.y()) + max_r < -15 or min(p0.y(), p1.y()) - max_r > height + 15:
                continue
            avg_z = 0.5 * (c0[2] + c1[2])
            dist_fade = max(0.62, 1.0 - avg_z * 0.0085)
            base_rgb = cap.color if cap.unlit else _scale_rgb(cap.color, dist_fade)
            layered_items[cap.layer].append((avg_z + cap.sort_bias, 3, (p0, p1, r0_px, r1_px, base_rgb, cap.alpha, cap.unlit)))

        # Draw Layer 0 (Room Shell) -> Layer 1 (Stage) -> Layer 2 (Props/Band/Audience) -> Layer 3 (Spotlights)
        for layer_idx in range(4):
            items = layered_items[layer_idx]
            items.sort(key=lambda item: item[0], reverse=True)
            for _, kind, payload in items:
                if kind == 0:
                    poly, fill_q, edge_q = payload  # type: ignore[misc]
                    painter.setBrush(fill_q)
                    if edge_q is not None:
                        painter.setPen(QPen(edge_q, 1.0))
                    else:
                        painter.setPen(QPen(fill_q, 0.5))
                    painter.drawPolygon(poly)

                elif kind == 1:
                    p0, p1, col, w_px = payload  # type: ignore[misc]
                    painter.setPen(QPen(col, w_px, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
                    painter.drawLine(p0, p1)

                elif kind == 2:
                    pt, r_px, base_rgb, alpha, unlit = payload  # type: ignore[misc]
                    painter.setPen(Qt.PenStyle.NoPen)
                    if unlit:
                        painter.setBrush(QColor(*base_rgb, alpha))
                    else:
                        hi = _scale_rgb(base_rgb, 1.24)
                        sh_c = _scale_rgb(base_rgb, max(0.45, ambient * 0.85))
                        focal_pt = QPointF(pt.x() - r_px * 0.28, pt.y() - r_px * 0.30)
                        rg = QRadialGradient(pt, r_px, focal_pt)
                        rg.setColorAt(0.0, QColor(*hi, alpha))
                        rg.setColorAt(0.55, QColor(*base_rgb, alpha))
                        rg.setColorAt(1.0, QColor(*sh_c, alpha))
                        painter.setBrush(rg)
                    painter.drawEllipse(pt, r_px, r_px)

                elif kind == 3:
                    p0, p1, r0_px, r1_px, base_rgb, alpha, unlit = payload  # type: ignore[misc]
                    dx = p1.x() - p0.x()
                    dy = p1.y() - p0.y()
                    dist_2d = math.hypot(dx, dy)
                    painter.setPen(Qt.PenStyle.NoPen)

                    if dist_2d <= abs(r0_px - r1_px) + 0.5:
                        big_p = p0 if r0_px >= r1_px else p1
                        big_r = max(r0_px, r1_px)
                        hi = _scale_rgb(base_rgb, 1.22)
                        sh_c = _scale_rgb(base_rgb, max(0.48, ambient * 0.85))
                        rg = QRadialGradient(big_p, big_r, QPointF(big_p.x() - big_r * 0.25, big_p.y() - big_r * 0.28))
                        rg.setColorAt(0.0, QColor(*hi, alpha))
                        rg.setColorAt(0.6, QColor(*base_rgb, alpha))
                        rg.setColorAt(1.0, QColor(*sh_c, alpha))
                        painter.setBrush(rg)
                        painter.drawEllipse(big_p, big_r, big_r)
                    else:
                        ux, uy = dx / dist_2d, dy / dist_2d
                        nx, ny = -uy, ux
                        sin_a = max(-0.98, min(0.98, (r0_px - r1_px) / dist_2d))
                        cos_a = math.sqrt(max(0.0, 1.0 - sin_a * sin_a))
                        n1x, n1y = ux * sin_a + nx * cos_a, uy * sin_a + ny * cos_a
                        n2x, n2y = ux * sin_a - nx * cos_a, uy * sin_a - ny * cos_a
                        a1 = QPointF(p0.x() + n1x * r0_px, p0.y() + n1y * r0_px)
                        a2 = QPointF(p0.x() + n2x * r0_px, p0.y() + n2y * r0_px)
                        b1 = QPointF(p1.x() + n1x * r1_px, p1.y() + n1y * r1_px)
                        b2 = QPointF(p1.x() + n2x * r1_px, p1.y() + n2y * r1_px)

                        if unlit:
                            painter.setBrush(QColor(*base_rgb, alpha))
                        else:
                            # Soft 3D cylindrical cross-shading across the capsule width (canvas coordinates)
                            mid_x = 0.5 * (p0.x() + p1.x())
                            mid_y = 0.5 * (p0.y() + p1.y())
                            avg_r = 0.5 * (r0_px + r1_px)
                            gx, gy = (nx, ny) if (nx - ny) < 0 else (-nx, -ny)
                            hi = _scale_rgb(base_rgb, 1.24)
                            sh_c = _scale_rgb(base_rgb, max(0.48, ambient * 0.86))
                            lg = QLinearGradient(
                                mid_x - gx * avg_r,
                                mid_y - gy * avg_r,
                                mid_x + gx * avg_r,
                                mid_y + gy * avg_r,
                            )
                            lg.setColorAt(0.0, QColor(*hi, alpha))
                            lg.setColorAt(0.45, QColor(*base_rgb, alpha))
                            lg.setColorAt(1.0, QColor(*sh_c, alpha))
                            painter.setBrush(lg)

                        painter.drawEllipse(p0, r0_px, r0_px)
                        painter.drawEllipse(p1, r1_px, r1_px)
                        painter.drawPolygon(QPolygonF([a1, b1, b2, a2]))

            # Draw light fixture glow halos right after Layer 2
            if layer_idx == 2 and self.show_spotlights:
                painter.setPen(Qt.PenStyle.NoPen)
                for halo in self._halos:
                    hc = to_cam(halo.pos)
                    if hc[2] < 0.35:
                        continue
                    sp = project_cam(hc)
                    rad_px = max(6.0, min(62.0, (halo.radius_m / hc[2]) * focal))
                    if sp.x() < -rad_px or sp.x() > width + rad_px or sp.y() < -rad_px or sp.y() > height + rad_px:
                        continue
                    rg = QRadialGradient(sp, rad_px)
                    r, g, b = halo.color
                    rg.setColorAt(0.0, QColor(255, 255, 255, 210))
                    rg.setColorAt(0.32, QColor(r, g, b, 130))
                    rg.setColorAt(1.0, QColor(r, g, b, 0))
                    painter.setBrush(rg)
                    painter.drawEllipse(sp, rad_px, rad_px)

        # Layer 4: Floating 3D-projected Member Labels
        if self.show_labels and self._labels:
            font = QFont("Yu Gothic UI", 9, QFont.Weight.DemiBold)
            painter.setFont(font)
            fm = painter.fontMetrics()
            projected_labels: list[tuple[float, QPointF, Label3D]] = []
            for lb in self._labels:
                lc = to_cam(lb.pos)
                if lc[2] < 0.4:
                    continue
                sp = project_cam(lc)
                if 0 <= sp.x() <= width and 0 <= sp.y() <= height:
                    projected_labels.append((lc[2], sp, lb))
            projected_labels.sort(key=lambda item: item[0], reverse=True)
            for _, sp, lb in projected_labels:
                tw = fm.horizontalAdvance(lb.text)
                pad_x = 8
                box_w = tw + pad_x * 2
                box_h = 20
                rect = QRectF(sp.x() - box_w * 0.5, sp.y() - box_h, box_w, box_h)
                path = QPainterPath()
                path.addRoundedRect(rect, 6, 6)
                painter.fillPath(path, QColor(14, 18, 28, 212))
                painter.setBrush(Qt.BrushStyle.NoBrush)
                painter.setPen(QPen(QColor(*lb.color, 230), 1.3))
                painter.drawPath(path)
                painter.setPen(QColor(245, 248, 255))
                painter.drawText(rect, Qt.AlignmentFlag.AlignCenter, lb.text)

        # HUD Overlay
        self._draw_hud(painter, width, height, eye)

    def _draw_hud(self, painter: QPainter, width: int, height: int, eye: Vec3) -> None:
        # Top-left title badge
        badge_rect = QRectF(12, 10, min(350, width - 24), 48)
        badge_path = QPainterPath()
        badge_path.addRoundedRect(badge_rect, 8, 8)
        painter.fillPath(badge_path, QColor(12, 16, 26, 200))
        painter.setBrush(Qt.BrushStyle.NoBrush)
        painter.setPen(QPen(QColor(90, 140, 210, 140), 1.0))
        painter.drawPath(badge_path)

        painter.setPen(QColor(240, 246, 255))
        painter.setFont(QFont("Yu Gothic UI", 10, QFont.Weight.Bold))
        painter.drawText(QRectF(22, 14, badge_rect.width() - 20, 20), Qt.AlignmentFlag.AlignLeft | Qt.AlignmentFlag.AlignVCenter, self.title)

        mode_text = "一人称目線" if self.camera.mode == "fps" else "俯瞰オービット"
        sub = f"{self.subtitle}  |  {mode_text}  (X:{eye[0]:.1f}m, Y:{eye[1]:.1f}m, Z:{eye[2]:.1f}m)"
        painter.setPen(QColor(170, 195, 225))
        painter.setFont(QFont("Yu Gothic UI", 8))
        painter.drawText(QRectF(22, 34, badge_rect.width() - 20, 18), Qt.AlignmentFlag.AlignLeft | Qt.AlignmentFlag.AlignVCenter, sub)

        # Bottom controls hint bar
        hint = "左ドラッグ: 視点回転   |   右ドラッグ / Shift+左: 移動   |   ホイール: ズーム/前後   |   ダブルクリック: リセット"
        hint_rect = QRectF(12, height - 30, width - 24, 22)
        hint_path = QPainterPath()
        hint_path.addRoundedRect(hint_rect, 5, 5)
        painter.fillPath(hint_path, QColor(12, 16, 26, 155))
        painter.setPen(QColor(190, 205, 225, 220))
        painter.setFont(QFont("Yu Gothic UI", 8))
        painter.drawText(hint_rect, Qt.AlignmentFlag.AlignCenter, hint)
