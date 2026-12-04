from __future__ import annotations

import math
from pathlib import Path

from PySide6.QtCore import QPointF, QRectF, Qt, Signal
from PySide6.QtGui import (
    QColor,
    QFont,
    QLinearGradient,
    QMouseEvent,
    QPainter,
    QPainterPath,
    QPen,
    QPolygonF,
)
from PySide6.QtWidgets import (
    QButtonGroup,
    QCheckBox,
    QColorDialog,
    QComboBox,
    QDoubleSpinBox,
    QFileDialog,
    QFormLayout,
    QFrame,
    QGridLayout,
    QGroupBox,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QListWidget,
    QListWidgetItem,
    QMessageBox,
    QPushButton,
    QRadioButton,
    QScrollArea,
    QSlider,
    QSplitter,
    QTabWidget,
    QVBoxLayout,
    QWidget,
)

from .models import (
    BODY_TYPE_DEFAULTS,
    EQUIPMENT_DEFAULTS,
    LIGHTING_THEMES,
    ROLE_DEFAULTS,
    SPOTLIGHT_SWATCHES,
    VENUE_PRESETS,
    BandMember,
    BodyType,
    BoundaryStyle,
    EquipmentItem,
    EquipmentType,
    MemberRole,
    SimulationState,
    SpotlightItem,
)
from .renderer3d import Scene3DWidget


# =====================================================================
# Step 1: Venue Size Setup + Live Isometric Venue Schematic Preview
# =====================================================================
class VenueSchematicPreview(QWidget):
    """Lightweight isometric 3D-like box schematic for Step 1 feedback."""

    def __init__(self, state: SimulationState, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.state = state
        self.setMinimumSize(320, 280)

    def paintEvent(self, event) -> None:  # type: ignore[override]
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        w_px, h_px = self.width(), self.height()

        v = self.state.venue
        theme = v.theme

        grad = QLinearGradient(0, 0, 0, h_px)
        grad.setColorAt(0.0, QColor(*theme.sky_top))
        grad.setColorAt(1.0, QColor(*theme.sky_bottom))
        p.fillRect(0, 0, w_px, h_px, grad)

        # Isometric projection of venue box (x: 0..W, y: 0..H, z: 0..D)
        # Normalize scale to fit nicely inside viewport
        iso_x_span = (v.width + v.depth) * 0.866
        iso_y_span = (v.width + v.depth) * 0.45 + v.height * 1.05
        scale = min((w_px - 90) / max(1.0, iso_x_span), (h_px - 105) / max(1.0, iso_y_span))

        # Center calculation
        cx = w_px * 0.5 + (v.depth - v.width) * 0.433 * scale * 0.45
        cy = h_px * 0.56 + (v.height * 0.35 - (v.width + v.depth) * 0.16) * scale

        def proj(x: float, y: float, z: float) -> QPointF:
            sx = cx + (x - z) * 0.866 * scale
            sy = cy + (x + z) * 0.42 * scale - y * scale
            return QPointF(sx, sy)

        # Floor
        floor_poly = QPolygonF([proj(0, 0, 0), proj(v.width, 0, 0), proj(v.width, 0, v.depth), proj(0, 0, v.depth)])
        p.setBrush(QColor(*theme.floor_color, 230))
        p.setPen(QPen(QColor(130, 155, 195, 180), 1.4))
        p.drawPolygon(floor_poly)

        # Back walls (z=0 and x=0)
        back_z0 = QPolygonF([proj(0, 0, 0), proj(v.width, 0, 0), proj(v.width, v.height, 0), proj(0, v.height, 0)])
        p.setBrush(QColor(*theme.wall_color, 180))
        p.drawPolygon(back_z0)

        back_x0 = QPolygonF([proj(0, 0, 0), proj(0, 0, v.depth), proj(0, v.height, v.depth), proj(0, v.height, 0)])
        p.setBrush(QColor(*theme.wall_color, 130))
        p.drawPolygon(back_x0)

        # Stage block preview
        sd = min(self.state.boundary.base_depth, v.depth - 1.5)
        sh = v.stage_height
        st_top = QPolygonF([proj(0, sh, 0), proj(v.width, sh, 0), proj(v.width, sh, sd), proj(0, sh, sd)])
        st_front = QPolygonF([proj(0, 0, sd), proj(v.width, 0, sd), proj(v.width, sh, sd), proj(0, sh, sd)])
        p.setBrush(QColor(*theme.stage_color, 235))
        p.setPen(QPen(QColor(*theme.stage_edge_glow), 1.8))
        p.drawPolygon(st_top)
        p.setBrush(QColor(*theme.stage_edge_glow, 145))
        p.drawPolygon(st_front)

        # Front roof wireframe edges
        p.setPen(QPen(QColor(180, 205, 240, 115), 1.1, Qt.PenStyle.DashLine))
        p.drawLine(proj(v.width, v.height, 0), proj(v.width, v.height, v.depth))
        p.drawLine(proj(0, v.height, v.depth), proj(v.width, v.height, v.depth))
        p.drawLine(proj(v.width, 0, v.depth), proj(v.width, v.height, v.depth))

        # Dimension annotations
        p.setFont(QFont("Yu Gothic UI", 9, QFont.Weight.Bold))
        p.setPen(QColor(235, 245, 255))

        def draw_dim_tag(pt: QPointF, text: str, color: QColor) -> None:
            fm = p.fontMetrics()
            tw = fm.horizontalAdvance(text) + 14
            r = QRectF(pt.x() - tw * 0.5, pt.y() - 11, tw, 22)
            path = QPainterPath()
            path.addRoundedRect(r, 6, 6)
            p.fillPath(path, QColor(12, 16, 26, 215))
            p.setBrush(Qt.BrushStyle.NoBrush)
            p.setPen(QPen(color, 1.4))
            p.drawPath(path)
            p.setPen(QColor(245, 248, 255))
            p.drawText(r, Qt.AlignmentFlag.AlignCenter, text)

        draw_dim_tag(proj(v.width * 0.5, 0, v.depth) + QPointF(0, 16), f"幅 {v.width:.1f} m", QColor(72, 202, 228))
        draw_dim_tag(proj(0, 0, v.depth * 0.5) + QPointF(-24, 14), f"奥行 {v.depth:.1f} m", QColor(255, 159, 28))
        draw_dim_tag(proj(0, v.height * 0.5, 0) + QPointF(-26, 0), f"高さ {v.height:.1f} m", QColor(181, 120, 255))

        # Summary header overlay
        p.setPen(QColor(225, 236, 250))
        p.setFont(QFont("Yu Gothic UI", 10, QFont.Weight.Bold))
        p.drawText(16, 26, "ライブ会場サイズ プレビュー")
        p.setFont(QFont("Yu Gothic UI", 8))
        p.setPen(QColor(175, 195, 220))
        vol = v.width * v.depth * v.height
        cap = self.state.boundary.estimate_capacity(v)
        p.drawText(16, 44, f"床面積: {v.width * v.depth:.1f} m²  |  容積: {vol:.0f} m³  |  収容目安: 約 {cap} 人")
        p.end()


class VenueSizeWidget(QWidget):
    state_changed = Signal()

    def __init__(self, state: SimulationState, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.state = state
        self._syncing = False
        self._build_ui()
        self.sync_from_state()

    def _build_ui(self) -> None:
        root = QHBoxLayout(self)
        root.setContentsMargins(16, 12, 16, 12)
        root.setSpacing(18)

        # Left form column
        left_panel = QWidget()
        left_panel.setMaximumWidth(450)
        left_layout = QVBoxLayout(left_panel)
        left_layout.setContentsMargins(0, 0, 0, 0)
        left_layout.setSpacing(12)

        intro = QLabel("Step 1: ライブ会場のサイズと雰囲気を設定")
        intro.setObjectName("sectionTitle")
        left_layout.addWidget(intro)

        desc = QLabel(
            "会場の幅・奥行・天井高さ・ステージ高さを入力してください。\n"
            "よく使う規模のプリセットから素早く設定することもできます。"
        )
        desc.setWordWrap(True)
        desc.setObjectName("sectionSub")
        left_layout.addWidget(desc)

        # Venue presets
        preset_box = QGroupBox("会場規模プリセット")
        pg = QGridLayout(preset_box)
        pg.setSpacing(8)
        for idx, preset in enumerate(VENUE_PRESETS):
            btn = QPushButton(str(preset["name"]))
            btn.setObjectName("presetButton")
            btn.clicked.connect(lambda _checked=False, p=preset: self._apply_preset(p))
            pg.addWidget(btn, idx // 2, idx % 2)
        left_layout.addWidget(preset_box)

        # Numeric dimensions
        dim_box = QGroupBox("会場寸法 (メートル)")
        form = QFormLayout(dim_box)
        form.setSpacing(10)

        self.spin_width = QDoubleSpinBox()
        self.spin_width.setRange(4.0, 60.0)
        self.spin_width.setSingleStep(0.5)
        self.spin_width.setSuffix(" m")
        self.spin_width.valueChanged.connect(self._on_value_changed)

        self.spin_depth = QDoubleSpinBox()
        self.spin_depth.setRange(6.0, 80.0)
        self.spin_depth.setSingleStep(0.5)
        self.spin_depth.setSuffix(" m")
        self.spin_depth.valueChanged.connect(self._on_value_changed)

        self.spin_height = QDoubleSpinBox()
        self.spin_height.setRange(2.8, 25.0)
        self.spin_height.setSingleStep(0.2)
        self.spin_height.setSuffix(" m")
        self.spin_height.valueChanged.connect(self._on_value_changed)

        self.spin_stage_h = QDoubleSpinBox()
        self.spin_stage_h.setRange(0.0, 2.5)
        self.spin_stage_h.setSingleStep(0.1)
        self.spin_stage_h.setSuffix(" m")
        self.spin_stage_h.valueChanged.connect(self._on_value_changed)

        form.addRow("会場の幅 (横・X):", self.spin_width)
        form.addRow("会場の奥行 (縦・Z):", self.spin_depth)
        form.addRow("天井の高さ (Y):", self.spin_height)
        form.addRow("ステージの高さ:", self.spin_stage_h)
        left_layout.addWidget(dim_box)

        # Atmosphere / lighting
        mood_box = QGroupBox("ライブ演出・客席の入り具合")
        mform = QFormLayout(mood_box)
        mform.setSpacing(10)

        self.combo_theme = QComboBox()
        for key, theme in LIGHTING_THEMES.items():
            self.combo_theme.addItem(theme.name, key)
        self.combo_theme.currentIndexChanged.connect(self._on_value_changed)

        dens_row = QHBoxLayout()
        self.slider_density = QSlider(Qt.Orientation.Horizontal)
        self.slider_density.setRange(0, 100)
        self.slider_density.valueChanged.connect(self._on_value_changed)
        self.lbl_density = QLabel("75%")
        self.lbl_density.setMinimumWidth(42)
        dens_row.addWidget(self.slider_density)
        dens_row.addWidget(self.lbl_density)

        mform.addRow("照明テーマ:", self.combo_theme)
        mform.addRow("観客の入り具合:", dens_row)
        left_layout.addWidget(mood_box)
        left_layout.addStretch(1)

        # Right live schematic preview
        self.preview = VenueSchematicPreview(self.state)
        preview_frame = QFrame()
        preview_frame.setObjectName("canvasCard")
        pf_lay = QVBoxLayout(preview_frame)
        pf_lay.setContentsMargins(6, 6, 6, 6)
        pf_lay.addWidget(self.preview)

        root.addWidget(left_panel, 0)
        root.addWidget(preview_frame, 1)

    def _apply_preset(self, preset: dict[str, object]) -> None:
        v = self.state.venue
        v.width = float(preset["width"])
        v.depth = float(preset["depth"])
        v.height = float(preset["height"])
        v.stage_height = float(preset["stage_height"])
        self.state.boundary.base_depth = float(preset["stage_depth"])
        self.state.clamp_all_to_venue()
        self.state.reset_audience_viewpoint("center")
        self.sync_from_state()
        self.state_changed.emit()

    def sync_from_state(self) -> None:
        self._syncing = True
        v = self.state.venue
        self.spin_width.setValue(v.width)
        self.spin_depth.setValue(v.depth)
        self.spin_height.setValue(v.height)
        self.spin_stage_h.setValue(v.stage_height)
        self.slider_density.setValue(int(round(v.audience_density * 100)))
        self.lbl_density.setText(f"{int(round(v.audience_density * 100))}%")
        idx = self.combo_theme.findData(v.theme_key)
        if idx >= 0:
            self.combo_theme.setCurrentIndex(idx)
        self._syncing = False
        self.preview.update()

    def _on_value_changed(self) -> None:
        if self._syncing:
            return
        v = self.state.venue
        v.width = self.spin_width.value()
        v.depth = self.spin_depth.value()
        v.height = max(self.spin_stage_h.value() + 2.2, self.spin_height.value())
        v.stage_height = self.spin_stage_h.value()
        v.audience_density = self.slider_density.value() / 100.0
        self.lbl_density.setText(f"{self.slider_density.value()}%")
        v.theme_key = str(self.combo_theme.currentData())
        self.state.clamp_all_to_venue()
        self.preview.update()
        self.state_changed.emit()


# =====================================================================
# Step 2: Interactive 2D Stage & Audience Boundary Selector
# =====================================================================
class BoundaryCanvas(QWidget):
    boundary_changed = Signal()

    def __init__(self, state: SimulationState, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.state = state
        self._dragging_handle: str | int | None = None
        self.setMinimumSize(420, 420)
        self.setMouseTracking(True)

    def _get_mapping(self) -> tuple[QRectF, float]:
        margin_l, margin_t, margin_r, margin_b = 58.0, 42.0, 28.0, 32.0
        avail_w = max(80.0, self.width() - margin_l - margin_r)
        avail_h = max(80.0, self.height() - margin_t - margin_b)
        v = self.state.venue
        scale = min(avail_w / v.width, avail_h / v.depth)
        rw = v.width * scale
        rh = v.depth * scale
        ox = margin_l + (avail_w - rw) * 0.5
        oy = margin_t + (avail_h - rh) * 0.5
        return QRectF(ox, oy, rw, rh), scale

    def _world_to_screen(self, x: float, z: float) -> QPointF:
        rect, scale = self._get_mapping()
        return QPointF(rect.left() + x * scale, rect.top() + z * scale)

    def _screen_to_world(self, pt: QPointF) -> tuple[float, float]:
        rect, scale = self._get_mapping()
        x = (pt.x() - rect.left()) / scale
        z = (pt.y() - rect.top()) / scale
        return x, z

    def _get_handles(self) -> list[tuple[str | int, QPointF, str]]:
        v = self.state.venue
        b = self.state.boundary
        handles: list[tuple[str | int, QPointF, str]] = []
        if b.style == "straight":
            handles.append(("base", self._world_to_screen(v.width * 0.5, b.base_depth), "ドラッグで境目を移動"))
        elif b.style == "thrust":
            handles.append(("base", self._world_to_screen(v.width * 0.16, b.base_depth), "基本ライン"))
            ext_z = min(v.depth - 1.0, b.base_depth + b.thrust_length)
            handles.append(("thrust_tip", self._world_to_screen(v.width * 0.5, ext_z), "花道の長さ"))
            hw = v.width * b.thrust_width_ratio * 0.5
            handles.append(("thrust_width", self._world_to_screen(v.width * 0.5 + hw, (b.base_depth + ext_z) * 0.5), "花道の幅"))
        elif b.style == "curved":
            handles.append(("base", self._world_to_screen(v.width * 0.08, b.base_depth), "両端の位置"))
            handles.append(("bulge", self._world_to_screen(v.width * 0.5, b.base_depth + b.curve_bulge), "アーチの膨らみ"))
        else:
            for idx, (u, z) in enumerate(b.custom_points):
                handles.append((idx, self._world_to_screen(u * v.width, z), f"P{idx + 1}"))
        return handles

    def mousePressEvent(self, event: QMouseEvent) -> None:
        pos = event.position()
        v = self.state.venue
        b = self.state.boundary

        if event.button() == Qt.MouseButton.RightButton and b.style == "custom":
            # Right click deletes an interior custom point
            for key, hpt, _ in self._get_handles():
                if isinstance(key, int) and 0 < key < len(b.custom_points) - 1:
                    if math.hypot(pos.x() - hpt.x(), pos.y() - hpt.y()) <= 14.0:
                        b.custom_points.pop(key)
                        self.state.clamp_all_to_venue()
                        self.update()
                        self.boundary_changed.emit()
                        return
            return

        if event.button() != Qt.MouseButton.LeftButton:
            return

        for key, hpt, _ in self._get_handles():
            if math.hypot(pos.x() - hpt.x(), pos.y() - hpt.y()) <= 16.0:
                self._dragging_handle = key
                return

        # Clicking anywhere inside venue in straight/thrust/curved adjusts base line directly!
        rect, _ = self._get_mapping()
        if rect.contains(pos):
            wx, wz = self._screen_to_world(pos)
            if b.style == "straight":
                b.base_depth = wz
                self._dragging_handle = "base"
                self.state.clamp_all_to_venue()
                self.update()
                self.boundary_changed.emit()
            elif b.style == "custom":
                # Add a new control point on click if far from existing points
                u = max(0.05, min(0.95, wx / v.width))
                b.custom_points.append((u, wz))
                b.clamp_to_venue(v)
                self.state.clamp_all_to_venue()
                # Find index of closest point to drag immediately
                best_i = min(range(len(b.custom_points)), key=lambda i: abs(b.custom_points[i][0] - u))
                self._dragging_handle = best_i
                self.update()
                self.boundary_changed.emit()

    def mouseMoveEvent(self, event: QMouseEvent) -> None:
        pos = event.position()
        if self._dragging_handle is None:
            over = any(math.hypot(pos.x() - hpt.x(), pos.y() - hpt.y()) <= 15.0 for _, hpt, _ in self._get_handles())
            self.setCursor(Qt.CursorShape.SizeAllCursor if over else Qt.CursorShape.CrossCursor)
            return

        v = self.state.venue
        b = self.state.boundary
        wx, wz = self._screen_to_world(pos)

        if self._dragging_handle == "base":
            b.base_depth = wz
        elif self._dragging_handle == "thrust_tip":
            b.thrust_length = max(0.5, wz - b.base_depth)
        elif self._dragging_handle == "thrust_width":
            b.thrust_width_ratio = abs(wx - v.width * 0.5) * 2.0 / max(1.0, v.width)
        elif self._dragging_handle == "bulge":
            b.curve_bulge = wz - b.base_depth
        elif isinstance(self._dragging_handle, int):
            idx = self._dragging_handle
            if 0 <= idx < len(b.custom_points):
                if idx == 0:
                    b.custom_points[idx] = (0.0, wz)
                elif idx == len(b.custom_points) - 1:
                    b.custom_points[idx] = (1.0, wz)
                else:
                    left_u = b.custom_points[idx - 1][0] + 0.03
                    right_u = b.custom_points[idx + 1][0] - 0.03
                    u = max(left_u, min(right_u, wx / v.width))
                    b.custom_points[idx] = (u, wz)

        self.state.clamp_all_to_venue()
        self.update()
        self.boundary_changed.emit()

    def mouseReleaseEvent(self, event: QMouseEvent) -> None:
        self._dragging_handle = None

    def paintEvent(self, event) -> None:  # type: ignore[override]
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        p.fillRect(self.rect(), QColor(15, 19, 30))

        rect, scale = self._get_mapping()
        v = self.state.venue
        b = self.state.boundary
        theme = v.theme

        # Audience polygon fill
        aud_poly = QPolygonF([self._world_to_screen(x, z) for x, z in b.get_audience_polygon(v)])
        p.setBrush(QColor(24, 30, 48))
        p.setPen(Qt.PenStyle.NoPen)
        p.drawPolygon(aud_poly)

        # Stage polygon fill
        st_poly = QPolygonF([self._world_to_screen(x, z) for x, z in b.get_stage_polygon(v)])
        st_grad = QLinearGradient(rect.left(), rect.top(), rect.left(), rect.top() + b.max_stage_depth(v) * scale)
        st_grad.setColorAt(0.0, QColor(58, 44, 88))
        st_grad.setColorAt(1.0, QColor(42, 62, 98))
        p.setBrush(st_grad)
        p.drawPolygon(st_poly)

        # Metric grid lines
        step = 1.0 if max(v.width, v.depth) <= 16 else (2.0 if max(v.width, v.depth) <= 32 else 4.0)
        p.setPen(QPen(QColor(120, 145, 190, 40), 1.0))
        gx = step
        while gx < v.width:
            sx = rect.left() + gx * scale
            p.drawLine(QPointF(sx, rect.top()), QPointF(sx, rect.bottom()))
            gx += step
        gz = step
        while gz < v.depth:
            sy = rect.top() + gz * scale
            p.drawLine(QPointF(rect.left(), sy), QPointF(rect.right(), sy))
            gz += step

        # Venue outer border
        p.setBrush(Qt.BrushStyle.NoBrush)
        p.setPen(QPen(QColor(145, 170, 210, 200), 2.0))
        p.drawRect(rect)

        # Ruler ticks & meter labels
        p.setFont(QFont("Yu Gothic UI", 8))
        p.setPen(QColor(150, 170, 200))
        gx = 0.0
        while gx <= v.width + 0.01:
            sx = rect.left() + gx * scale
            p.drawText(QRectF(sx - 20, rect.top() - 22, 40, 16), Qt.AlignmentFlag.AlignCenter, f"{gx:.0f}m")
            gx += step * 2
        gz = 0.0
        while gz <= v.depth + 0.01:
            sy = rect.top() + gz * scale
            p.drawText(QRectF(4, sy - 8, rect.left() - 10, 16), Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter, f"{gz:.0f}m")
            gz += step * 2

        # Watermarks for STAGE and AUDIENCE
        p.setFont(QFont("Yu Gothic UI", 13, QFont.Weight.Bold))
        st_center_y = rect.top() + b.base_depth * 0.45 * scale
        p.setPen(QColor(180, 220, 255, 160))
        p.drawText(QRectF(rect.left(), st_center_y - 16, rect.width(), 32), Qt.AlignmentFlag.AlignCenter, "STAGE  (ステージ)")

        aud_center_y = rect.top() + (b.max_stage_depth(v) + v.depth) * 0.5 * scale
        p.setPen(QColor(160, 175, 210, 130))
        p.drawText(QRectF(rect.left(), aud_center_y - 16, rect.width(), 32), Qt.AlignmentFlag.AlignCenter, "AUDIENCE  (客席)")

        # Glowing stage boundary polyline
        b_pts = [self._world_to_screen(x, z) for x, z in b.get_boundary_polyline(v)]
        glow_c = QColor(*theme.stage_edge_glow)
        p.setPen(QPen(QColor(glow_c.red(), glow_c.green(), glow_c.blue(), 80), 9.0, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
        for i in range(len(b_pts) - 1):
            p.drawLine(b_pts[i], b_pts[i + 1])
        p.setPen(QPen(glow_c, 3.0, Qt.PenStyle.SolidLine, Qt.PenCapStyle.RoundCap))
        for i in range(len(b_pts) - 1):
            p.drawLine(b_pts[i], b_pts[i + 1])

        # Draggable handles
        p.setFont(QFont("Yu Gothic UI", 8, QFont.Weight.Bold))
        for key, hpt, label in self._get_handles():
            active = key == self._dragging_handle
            rad = 9.0 if active else 7.5
            p.setBrush(QColor(255, 209, 102) if active else QColor(255, 255, 255))
            p.setPen(QPen(QColor(14, 20, 34), 2.2))
            p.drawEllipse(hpt, rad, rad)
            # Label pill next to handle
            tw = p.fontMetrics().horizontalAdvance(label) + 12
            lr = QRectF(hpt.x() - tw * 0.5, hpt.y() + 12, tw, 19)
            path = QPainterPath()
            path.addRoundedRect(lr, 5, 5)
            p.fillPath(path, QColor(12, 16, 28, 215))
            p.setPen(QColor(235, 244, 255))
            p.drawText(lr, Qt.AlignmentFlag.AlignCenter, label)

        p.end()


class BoundaryEditorWidget(QWidget):
    state_changed = Signal()

    def __init__(self, state: SimulationState, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.state = state
        self._syncing = False
        self._build_ui()
        self.sync_from_state()

    def _build_ui(self) -> None:
        root = QHBoxLayout(self)
        root.setContentsMargins(16, 12, 16, 12)
        root.setSpacing(16)

        # Left Interactive 2D Floor Plan Canvas
        self.canvas = BoundaryCanvas(self.state)
        self.canvas.boundary_changed.connect(self._on_canvas_changed)

        canvas_frame = QFrame()
        canvas_frame.setObjectName("canvasCard")
        cf_lay = QVBoxLayout(canvas_frame)
        cf_lay.setContentsMargins(6, 6, 6, 6)
        cf_lay.addWidget(self.canvas)

        # Right Inspector Panel
        right = QWidget()
        right.setFixedWidth(340)
        rl = QVBoxLayout(right)
        rl.setContentsMargins(0, 0, 0, 0)
        rl.setSpacing(12)

        title = QLabel("Step 2: ステージと客席の境目を選択")
        title.setObjectName("sectionTitle")
        rl.addWidget(title)

        hint = QLabel(
            "左の会場見取り図上で白いハンドル（または境目ライン）をドラッグして、"
            "ステージと客席の境目を自由に設定してください。"
        )
        hint.setWordWrap(True)
        hint.setObjectName("sectionSub")
        rl.addWidget(hint)

        style_box = QGroupBox("ステージ境目の形状")
        sl = QVBoxLayout(style_box)
        self.style_group = QButtonGroup(self)
        styles: list[tuple[BoundaryStyle, str]] = [
            ("straight", "直線 (標準ライブハウス)"),
            ("thrust", "中央張り出し / 花道 (T字ステージ)"),
            ("curved", "曲線 / アーチ張り出し"),
            ("custom", "カスタム自由線 (クリックで頂点追加・右クリック削除)"),
        ]
        self.style_radios: dict[BoundaryStyle, QRadioButton] = {}
        for key, label in styles:
            rb = QRadioButton(label)
            self.style_group.addButton(rb)
            self.style_radios[key] = rb
            rb.toggled.connect(lambda checked, k=key: self._on_style_toggled(k, checked))
            sl.addWidget(rb)
        rl.addWidget(style_box)

        # Numeric fine-tuning
        param_box = QGroupBox("数値で微調整")
        pf = QFormLayout(param_box)
        self.spin_base = QDoubleSpinBox()
        self.spin_base.setRange(1.5, 60.0)
        self.spin_base.setSingleStep(0.25)
        self.spin_base.setSuffix(" m")
        self.spin_base.valueChanged.connect(self._on_spin_changed)

        self.spin_thrust_len = QDoubleSpinBox()
        self.spin_thrust_len.setRange(0.5, 30.0)
        self.spin_thrust_len.setSingleStep(0.25)
        self.spin_thrust_len.setSuffix(" m")
        self.spin_thrust_len.valueChanged.connect(self._on_spin_changed)

        self.spin_thrust_w = QDoubleSpinBox()
        self.spin_thrust_w.setRange(10.0, 75.0)
        self.spin_thrust_w.setSingleStep(2.0)
        self.spin_thrust_w.setSuffix(" %")
        self.spin_thrust_w.valueChanged.connect(self._on_spin_changed)

        self.spin_bulge = QDoubleSpinBox()
        self.spin_bulge.setRange(-3.0, 15.0)
        self.spin_bulge.setSingleStep(0.25)
        self.spin_bulge.setSuffix(" m")
        self.spin_bulge.valueChanged.connect(self._on_spin_changed)

        pf.addRow("基本ステージ奥行:", self.spin_base)
        pf.addRow("張り出し長さ:", self.spin_thrust_len)
        pf.addRow("張り出し幅比率:", self.spin_thrust_w)
        pf.addRow("アーチ膨らみ:", self.spin_bulge)
        rl.addWidget(param_box)

        # Live area metrics
        stat_box = QGroupBox("エリア計算 (リアルタイム)")
        st_lay = QVBoxLayout(stat_box)
        self.lbl_stats = QLabel()
        self.lbl_stats.setWordWrap(True)
        self.lbl_stats.setObjectName("statsLabel")
        st_lay.addWidget(self.lbl_stats)
        rl.addWidget(stat_box)

        rl.addStretch(1)

        root.addWidget(canvas_frame, 1)
        root.addWidget(right, 0)

    def _on_style_toggled(self, key: BoundaryStyle, checked: bool) -> None:
        if not checked or self._syncing:
            return
        self.state.boundary.style = key
        self.state.clamp_all_to_venue()
        self.sync_from_state()
        self.state_changed.emit()

    def _on_spin_changed(self) -> None:
        if self._syncing:
            return
        b = self.state.boundary
        b.base_depth = self.spin_base.value()
        b.thrust_length = self.spin_thrust_len.value()
        b.thrust_width_ratio = self.spin_thrust_w.value() / 100.0
        b.curve_bulge = self.spin_bulge.value()
        self.state.clamp_all_to_venue()
        self.canvas.update()
        self._update_stats()
        self.state_changed.emit()

    def _on_canvas_changed(self) -> None:
        self.sync_from_state()
        self.state_changed.emit()

    def sync_from_state(self) -> None:
        self._syncing = True
        v = self.state.venue
        b = self.state.boundary
        b.clamp_to_venue(v)
        self.style_radios[b.style].setChecked(True)

        self.spin_base.setMaximum(max(2.0, v.depth - 2.0))
        self.spin_base.setValue(b.base_depth)
        self.spin_thrust_len.setValue(b.thrust_length)
        self.spin_thrust_w.setValue(b.thrust_width_ratio * 100.0)
        self.spin_bulge.setValue(b.curve_bulge)

        self.spin_thrust_len.setEnabled(b.style == "thrust")
        self.spin_thrust_w.setEnabled(b.style == "thrust")
        self.spin_bulge.setEnabled(b.style == "curved")
        self._syncing = False
        self._update_stats()
        self.canvas.update()

    def _update_stats(self) -> None:
        v = self.state.venue
        b = self.state.boundary
        st_a = b.stage_area(v)
        aud_a = b.audience_area(v)
        cap = b.estimate_capacity(v)
        ratio = (st_a / max(0.1, v.width * v.depth)) * 100.0
        self.lbl_stats.setText(
            f"• ステージ面積:  <b>{st_a:.1f} m²</b> ({ratio:.0f}%)<br>"
            f"• 客席エリア面積:  <b>{aud_a:.1f} m²</b><br>"
            f"• ステージ最大奥行:  <b>{b.max_stage_depth(v):.1f} m</b><br>"
            f"• 推定スタンディング収容人数:  <b>約 {cap} 人</b>"
        )


# =====================================================================
# Step 3: Interactive 2D Band, Equipment & Spotlight Placement Editor
# =====================================================================
class PlacementCanvas(QWidget):
    selection_changed = Signal(str)  # "member" | "equipment" | "spotlight"
    scene_items_changed = Signal()

    def __init__(self, state: SimulationState, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.state = state
        self.active_tab: str = "member"  # "member" | "equipment" | "spotlight"
        self.active_place_role: MemberRole | None = "Vocal"
        self.active_place_equip: EquipmentType | None = "pa_speaker"
        self.active_light_color: str = "#38b6ff"
        self.place_light_mode: bool = True

        self._drag_mode: str | None = None  # "member" | "member_facing" | "equip" | "equip_facing" | "light_pos" | "light_target" | "audience_cam"
        self._drag_item_id: int | None = None
        self.setMinimumSize(460, 440)
        self.setMouseTracking(True)

    def _get_mapping(self) -> tuple[QRectF, float]:
        margin_l, margin_t, margin_r, margin_b = 54.0, 38.0, 24.0, 28.0
        avail_w = max(80.0, self.width() - margin_l - margin_r)
        avail_h = max(80.0, self.height() - margin_t - margin_b)
        v = self.state.venue
        scale = min(avail_w / v.width, avail_h / v.depth)
        rw = v.width * scale
        rh = v.depth * scale
        ox = margin_l + (avail_w - rw) * 0.5
        oy = margin_t + (avail_h - rh) * 0.5
        return QRectF(ox, oy, rw, rh), scale

    def _w2s(self, x: float, z: float) -> QPointF:
        rect, scale = self._get_mapping()
        return QPointF(rect.left() + x * scale, rect.top() + z * scale)

    def _s2w(self, pt: QPointF) -> tuple[float, float]:
        rect, scale = self._get_mapping()
        return (pt.x() - rect.left()) / scale, (pt.y() - rect.top()) / scale

    def _facing_handle_pt(self, x: float, z: float, facing_deg: float, length: float = 30.0) -> QPointF:
        c = self._w2s(x, z)
        rad = math.radians(facing_deg)
        return QPointF(c.x() + math.sin(rad) * length, c.y() + math.cos(rad) * length)

    def mousePressEvent(self, event: QMouseEvent) -> None:
        pos = event.position()
        v = self.state.venue
        b = self.state.boundary

        # Right click deletes item under cursor (priority: spotlight -> equipment -> member)
        if event.button() == Qt.MouseButton.RightButton:
            for sp in reversed(self.state.spotlights):
                lp = self._w2s(sp.x, sp.z)
                if math.hypot(pos.x() - lp.x(), pos.y() - lp.y()) <= 14.0:
                    self.state.spotlights.remove(sp)
                    if self.state.selected_light_id == sp.light_id:
                        self.state.selected_light_id = self.state.spotlights[0].light_id if self.state.spotlights else None
                    self.update()
                    self.scene_items_changed.emit()
                    self.selection_changed.emit("spotlight")
                    return
            for eq in reversed(self.state.equipment):
                ep = self._w2s(eq.x, eq.z)
                if math.hypot(pos.x() - ep.x(), pos.y() - ep.y()) <= 16.0:
                    self.state.equipment.remove(eq)
                    if self.state.selected_equip_id == eq.equip_id:
                        self.state.selected_equip_id = self.state.equipment[0].equip_id if self.state.equipment else None
                    self.update()
                    self.scene_items_changed.emit()
                    self.selection_changed.emit("equipment")
                    return
            for m in reversed(self.state.members):
                mp = self._w2s(m.x, m.z)
                if math.hypot(pos.x() - mp.x(), pos.y() - mp.y()) <= 18.0:
                    self.state.members.remove(m)
                    if self.state.selected_member_id == m.member_id:
                        self.state.selected_member_id = self.state.members[0].member_id if self.state.members else None
                    self.update()
                    self.scene_items_changed.emit()
                    self.selection_changed.emit("member")
                    return
            return

        if event.button() != Qt.MouseButton.LeftButton:
            return

        # 1. Check active selection handles first (facing knob or spotlight target)
        if self.active_tab == "spotlight":
            sel_l = self.state.get_spotlight(self.state.selected_light_id)
            if sel_l is not None:
                tp = self._w2s(sel_l.target_x, sel_l.target_z)
                if math.hypot(pos.x() - tp.x(), pos.y() - tp.y()) <= 14.0:
                    self._drag_mode = "light_target"
                    self._drag_item_id = sel_l.light_id
                    return

        if self.active_tab == "member":
            sel_m = self.state.get_member(self.state.selected_member_id)
            if sel_m is not None:
                fh = self._facing_handle_pt(sel_m.x, sel_m.z, sel_m.facing_deg, 30.0)
                if math.hypot(pos.x() - fh.x(), pos.y() - fh.y()) <= 11.0:
                    self._drag_mode = "member_facing"
                    self._drag_item_id = sel_m.member_id
                    return

        if self.active_tab == "equipment":
            sel_e = self.state.get_equipment(self.state.selected_equip_id)
            if sel_e is not None:
                fh = self._facing_handle_pt(sel_e.x, sel_e.z, sel_e.facing_deg, 26.0)
                if math.hypot(pos.x() - fh.x(), pos.y() - fh.y()) <= 11.0:
                    self._drag_mode = "equip_facing"
                    self._drag_item_id = sel_e.equip_id
                    return

        # 2. Hit test existing items (prioritize active tab first, then other categories)
        def hit_spotlights() -> bool:
            for sp in reversed(self.state.spotlights):
                lp = self._w2s(sp.x, sp.z)
                if math.hypot(pos.x() - lp.x(), pos.y() - lp.y()) <= 13.5:
                    self.state.selected_light_id = sp.light_id
                    self._drag_mode = "light_pos"
                    self._drag_item_id = sp.light_id
                    self.update()
                    self.selection_changed.emit("spotlight")
                    return True
                tp = self._w2s(sp.target_x, sp.target_z)
                if self.active_tab == "spotlight" and math.hypot(pos.x() - tp.x(), pos.y() - tp.y()) <= 13.5:
                    self.state.selected_light_id = sp.light_id
                    self._drag_mode = "light_target"
                    self._drag_item_id = sp.light_id
                    self.update()
                    self.selection_changed.emit("spotlight")
                    return True
            return False

        def hit_equipment() -> bool:
            for eq in reversed(self.state.equipment):
                ep = self._w2s(eq.x, eq.z)
                if math.hypot(pos.x() - ep.x(), pos.y() - ep.y()) <= 15.0:
                    self.state.selected_equip_id = eq.equip_id
                    self._drag_mode = "equip"
                    self._drag_item_id = eq.equip_id
                    self.update()
                    self.selection_changed.emit("equipment")
                    return True
            return False

        def hit_members() -> bool:
            for m in reversed(self.state.members):
                mp = self._w2s(m.x, m.z)
                if math.hypot(pos.x() - mp.x(), pos.y() - mp.y()) <= 18.0:
                    self.state.selected_member_id = m.member_id
                    self._drag_mode = "member"
                    self._drag_item_id = m.member_id
                    self.update()
                    self.selection_changed.emit("member")
                    return True
            return False

        order = {
            "member": (hit_members, hit_equipment, hit_spotlights),
            "equipment": (hit_equipment, hit_members, hit_spotlights),
            "spotlight": (hit_spotlights, hit_members, hit_equipment),
        }[self.active_tab]
        for fn in order:
            if fn():
                return

        # 3. Check audience camera marker
        cam_p = self._w2s(self.state.audience_view_x, self.state.audience_view_z)
        if math.hypot(pos.x() - cam_p.x(), pos.y() - cam_p.y()) <= 16.0:
            self._drag_mode = "audience_cam"
            return

        # 4. Place new item according to active tab
        rect, _ = self._get_mapping()
        if not rect.contains(pos):
            return
        wx, wz = self._s2w(pos)

        if self.active_tab == "spotlight":
            if self.place_light_mode:
                tx = wx + (v.width * 0.5 - wx) * 0.12
                tz = min(v.depth - 0.6, max(0.8, wz + 0.8 if wz < b.base_depth else b.base_depth * 0.55))
                sp = self.state.add_spotlight(wx, wz, tx, tz, color=self.active_light_color)
                self.state.clamp_all_to_venue()
                self._drag_mode = "light_pos"
                self._drag_item_id = sp.light_id
                self.update()
                self.scene_items_changed.emit()
                self.selection_changed.emit("spotlight")
                return

        elif self.active_tab == "equipment":
            if self.active_place_equip is not None:
                facing = 180.0 if self.active_place_equip == "monitor" else 0.0
                eq = self.state.add_equipment(self.active_place_equip, wx, wz, facing_deg=facing)
                self.state.clamp_all_to_venue()
                self._drag_mode = "equip"
                self._drag_item_id = eq.equip_id
                self.update()
                self.scene_items_changed.emit()
                self.selection_changed.emit("equipment")
                return

        elif self.active_tab == "member":
            if b.is_on_stage(wx, wz, v, margin=0.35) and self.active_place_role is not None:
                m = self.state.add_member(self.active_place_role, wx, wz)
                self.state.clamp_all_to_venue()
                self._drag_mode = "member"
                self._drag_item_id = m.member_id
                self.update()
                self.scene_items_changed.emit()
                self.selection_changed.emit("member")
                return
            if 0.5 <= wx <= v.width - 0.5 and b.depth_at_x(wx, v) + 0.8 <= wz <= v.depth - 0.5:
                self.state.audience_view_x = wx
                self.state.audience_view_z = wz
                self._drag_mode = "audience_cam"
                self.update()
                self.scene_items_changed.emit()

    def mouseMoveEvent(self, event: QMouseEvent) -> None:
        pos = event.position()
        v = self.state.venue
        b = self.state.boundary
        wx, wz = self._s2w(pos)

        if self._drag_mode == "member" and self._drag_item_id is not None:
            m = self.state.get_member(self._drag_item_id)
            if m is not None:
                m.x = max(0.55, min(v.width - 0.55, wx))
                max_z = max(0.9, b.depth_at_x(m.x, v) - 0.50)
                m.z = max(0.65, min(max_z, wz))
                self.update()
                self.scene_items_changed.emit()
            return

        if self._drag_mode == "member_facing" and self._drag_item_id is not None:
            m = self.state.get_member(self._drag_item_id)
            if m is not None:
                c = self._w2s(m.x, m.z)
                m.facing_deg = round(math.degrees(math.atan2(pos.x() - c.x(), pos.y() - c.y())))
                self.update()
                self.scene_items_changed.emit()
            return

        if self._drag_mode == "equip" and self._drag_item_id is not None:
            eq = self.state.get_equipment(self._drag_item_id)
            if eq is not None:
                eq.x = max(0.45, min(v.width - 0.45, wx))
                eq.z = max(0.45, min(v.depth - 0.45, wz))
                self.update()
                self.scene_items_changed.emit()
            return

        if self._drag_mode == "equip_facing" and self._drag_item_id is not None:
            eq = self.state.get_equipment(self._drag_item_id)
            if eq is not None:
                c = self._w2s(eq.x, eq.z)
                eq.facing_deg = round(math.degrees(math.atan2(pos.x() - c.x(), pos.y() - c.y())))
                self.update()
                self.scene_items_changed.emit()
            return

        if self._drag_mode == "light_pos" and self._drag_item_id is not None:
            sp = self.state.get_spotlight(self._drag_item_id)
            if sp is not None:
                old_x, old_z = sp.x, sp.z
                sp.x = max(0.4, min(v.width - 0.4, wx))
                sp.z = max(0.4, min(v.depth - 0.4, wz))
                # Shift target smoothly together unless Shift is held (keeps lamp aim relative!)
                if not (event.modifiers() & Qt.KeyboardModifier.ShiftModifier):
                    sp.target_x = max(0.3, min(v.width - 0.3, sp.target_x + (sp.x - old_x)))
                    sp.target_z = max(0.3, min(v.depth - 0.3, sp.target_z + (sp.z - old_z)))
                self.update()
                self.scene_items_changed.emit()
            return

        if self._drag_mode == "light_target" and self._drag_item_id is not None:
            sp = self.state.get_spotlight(self._drag_item_id)
            if sp is not None:
                sp.target_x = max(0.3, min(v.width - 0.3, wx))
                sp.target_z = max(0.3, min(v.depth - 0.3, wz))
                self.update()
                self.scene_items_changed.emit()
            return

        if self._drag_mode == "audience_cam":
            self.state.audience_view_x = max(0.7, min(v.width - 0.7, wx))
            min_z = min(v.depth - 0.7, b.depth_at_x(self.state.audience_view_x, v) + 0.9)
            self.state.audience_view_z = max(min_z, min(v.depth - 0.7, wz))
            self.update()
            self.scene_items_changed.emit()
            return

        # Hover cursor feedback
        hover = (
            any(math.hypot(pos.x() - self._w2s(m.x, m.z).x(), pos.y() - self._w2s(m.x, m.z).y()) <= 18.0 for m in self.state.members)
            or any(math.hypot(pos.x() - self._w2s(e.x, e.z).x(), pos.y() - self._w2s(e.x, e.z).y()) <= 15.0 for e in self.state.equipment)
            or any(math.hypot(pos.x() - self._w2s(s.x, s.z).x(), pos.y() - self._w2s(s.x, s.z).y()) <= 14.0 for s in self.state.spotlights)
        )
        if hover:
            self.setCursor(Qt.CursorShape.OpenHandCursor)
        else:
            self.setCursor(Qt.CursorShape.CrossCursor)

    def mouseReleaseEvent(self, event: QMouseEvent) -> None:
        self._drag_mode = None
        self._drag_item_id = None

    def paintEvent(self, event) -> None:  # type: ignore[override]
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        p.fillRect(self.rect(), QColor(15, 19, 30))

        rect, scale = self._get_mapping()
        v = self.state.venue
        b = self.state.boundary
        theme = v.theme

        # Audience & Stage polygons
        aud_poly = QPolygonF([self._w2s(x, z) for x, z in b.get_audience_polygon(v)])
        p.setBrush(QColor(22, 28, 44))
        p.setPen(Qt.PenStyle.NoPen)
        p.drawPolygon(aud_poly)

        st_poly = QPolygonF([self._w2s(x, z) for x, z in b.get_stage_polygon(v)])
        st_grad = QLinearGradient(rect.left(), rect.top(), rect.left(), rect.top() + b.max_stage_depth(v) * scale)
        st_grad.setColorAt(0.0, QColor(56, 42, 86))
        st_grad.setColorAt(1.0, QColor(38, 60, 96))
        p.setBrush(st_grad)
        p.drawPolygon(st_poly)

        # Grid lines
        step = 1.0 if max(v.width, v.depth) <= 18 else 2.0
        p.setPen(QPen(QColor(125, 150, 195, 38), 1.0))
        gx = step
        while gx < v.width:
            sx = rect.left() + gx * scale
            p.drawLine(QPointF(sx, rect.top()), QPointF(sx, rect.bottom()))
            gx += step
        gz = step
        while gz < v.depth:
            sy = rect.top() + gz * scale
            p.drawLine(QPointF(rect.left(), sy), QPointF(rect.right(), sy))
            gz += step

        # Outer border + Stage boundary line
        p.setBrush(Qt.BrushStyle.NoBrush)
        p.setPen(QPen(QColor(140, 165, 205, 190), 2.0))
        p.drawRect(rect)

        b_pts = [self._w2s(x, z) for x, z in b.get_boundary_polyline(v)]
        glow_c = QColor(*theme.stage_edge_glow)
        p.setPen(QPen(glow_c, 2.8))
        for i in range(len(b_pts) - 1):
            p.drawLine(b_pts[i], b_pts[i + 1])

        # Mode prompt inside map
        mode_hint = {
            "member": "STAGE (クリックでメンバー配置 / ドラッグ移動)",
            "equipment": "会場・ステージ (クリックで機材配置 / ドラッグ移動)",
            "spotlight": "会場全体 (クリックでスポットライト追加 / 標的ドラッグで照射先変更)",
        }[self.active_tab]
        p.setFont(QFont("Yu Gothic UI", 9, QFont.Weight.Bold))
        p.setPen(QColor(175, 210, 248, 125))
        p.drawText(QRectF(rect.left() + 8, rect.top() + 5, rect.width() - 16, 20), Qt.AlignmentFlag.AlignLeft, mode_hint)

        # --- Draw Spotlight Pools & Aim Beams (background layer) ---
        for sp in self.state.spotlights:
            lp = self._w2s(sp.x, sp.z)
            tp = self._w2s(sp.target_x, sp.target_z)
            scol = QColor(sp.color)
            is_sel = self.active_tab == "spotlight" and sp.light_id == self.state.selected_light_id
            pool_r = max(10.0, sp.spread * scale * 0.72)

            # Soft light pool disc at target
            pool_alpha = 68 if is_sel else (45 if self.active_tab == "spotlight" else 24)
            p.setBrush(QColor(scol.red(), scol.green(), scol.blue(), pool_alpha))
            p.setPen(QPen(QColor(scol.red(), scol.green(), scol.blue(), 190 if is_sel else 90), 1.6 if is_sel else 1.0, Qt.PenStyle.DashLine))
            p.drawEllipse(tp, pool_r, pool_r)

            # Aim line from lamp to target
            line_alpha = 215 if is_sel else (130 if self.active_tab == "spotlight" else 65)
            p.setPen(QPen(QColor(scol.red(), scol.green(), scol.blue(), line_alpha), 1.8 if is_sel else 1.1, Qt.PenStyle.DotLine))
            p.drawLine(lp, tp)

            # Target crosshair handle when in spotlight tab
            if self.active_tab == "spotlight":
                p.setBrush(QColor(255, 255, 255, 220) if is_sel else QColor(scol.red(), scol.green(), scol.blue(), 180))
                p.setPen(QPen(QColor(12, 16, 28), 1.5))
                p.drawEllipse(tp, 6.0 if is_sel else 4.5, 6.0 if is_sel else 4.5)

        # --- Draw Equipment Items ---
        p.setFont(QFont("Yu Gothic UI", 7, QFont.Weight.Bold))
        for eq in self.state.equipment:
            ep = self._w2s(eq.x, eq.z)
            is_sel = self.active_tab == "equipment" and eq.equip_id == self.state.selected_equip_id
            info = EQUIPMENT_DEFAULTS[eq.equip_type]
            ecol = QColor(str(info["color"]))
            short = str(info["short"])

            if is_sel:
                tip = self._facing_handle_pt(eq.x, eq.z, eq.facing_deg, 26.0)
                p.setPen(QPen(QColor(255, 214, 102), 2.2))
                p.drawLine(ep, tip)
                p.setBrush(QColor(255, 214, 102))
                p.setPen(QPen(QColor(16, 20, 32), 1.4))
                p.drawEllipse(tip, 5.0, 5.0)

            box_r = 12.0 * max(0.85, min(1.25, eq.scale))
            er = QRectF(ep.x() - box_r, ep.y() - box_r * 0.82, box_r * 2.0, box_r * 1.64)
            p.setBrush(ecol)
            p.setPen(QPen(QColor(255, 214, 102) if is_sel else QColor(200, 215, 238, 175), 2.2 if is_sel else 1.2))
            p.drawRoundedRect(er, 4, 4)
            p.setPen(QColor(255, 255, 255))
            p.drawText(er, Qt.AlignmentFlag.AlignCenter, short)

        # --- Draw Audience Camera Marker + FOV cone ---
        cam_pt = self._w2s(self.state.audience_view_x, self.state.audience_view_z)
        stage_center = self._w2s(v.width * 0.5, b.base_depth * 0.5)
        ang = math.atan2(stage_center.y() - cam_pt.y(), stage_center.x() - cam_pt.x())
        cone_len = 44.0
        cone_spread = math.radians(28)
        cone_poly = QPolygonF([
            cam_pt,
            QPointF(cam_pt.x() + math.cos(ang - cone_spread) * cone_len, cam_pt.y() + math.sin(ang - cone_spread) * cone_len),
            QPointF(cam_pt.x() + math.cos(ang + cone_spread) * cone_len, cam_pt.y() + math.sin(ang + cone_spread) * cone_len),
        ])
        p.setBrush(QColor(72, 202, 228, 42))
        p.setPen(QPen(QColor(72, 202, 228, 125), 1.0, Qt.PenStyle.DashLine))
        p.drawPolygon(cone_poly)
        p.setBrush(QColor(72, 202, 228))
        p.setPen(QPen(QColor(14, 20, 34), 2.0))
        p.drawEllipse(cam_pt, 9.5, 9.5)
        p.setFont(QFont("Yu Gothic UI", 8, QFont.Weight.Bold))
        p.setPen(QColor(180, 240, 255))
        p.drawText(QRectF(cam_pt.x() - 48, cam_pt.y() + 11, 96, 18), Qt.AlignmentFlag.AlignCenter, "客席視点カメラ")

        # --- Draw Band Members ---
        for m in self.state.members:
            pt = self._w2s(m.x, m.z)
            is_sel = self.active_tab == "member" and m.member_id == self.state.selected_member_id
            col = QColor(m.color)
            bt = BODY_TYPE_DEFAULTS.get(m.body_type, BODY_TYPE_DEFAULTS["standard"])
            rad_2d = float(bt["radius_2d"])

            rad = math.radians(m.facing_deg)
            tip = QPointF(pt.x() + math.sin(rad) * 30.0, pt.y() + math.cos(rad) * 30.0)
            p.setPen(QPen(QColor(255, 214, 102) if is_sel else QColor(220, 230, 245, 165), 2.4 if is_sel else 1.8))
            p.drawLine(pt, tip)

            if is_sel:
                p.setBrush(QColor(col.red(), col.green(), col.blue(), 45))
                p.setPen(QPen(QColor(255, 214, 102), 2.2))
                p.drawEllipse(pt, rad_2d + 6.5, rad_2d + 6.5)
                p.setBrush(QColor(255, 214, 102))
                p.setPen(QPen(QColor(16, 20, 32), 1.5))
                p.drawEllipse(tip, 5.5, 5.5)

            p.setBrush(col)
            p.setPen(QPen(QColor(255, 255, 255) if is_sel else QColor(18, 22, 34), 2.2))
            p.drawEllipse(pt, rad_2d, rad_2d)

            short = str(ROLE_DEFAULTS[m.role]["short"])
            p.setFont(QFont("Yu Gothic UI", 8, QFont.Weight.Bold))
            p.setPen(QColor(255, 255, 255))
            p.drawText(QRectF(pt.x() - 18, pt.y() - 10, 36, 20), Qt.AlignmentFlag.AlignCenter, short)

            tw = p.fontMetrics().horizontalAdvance(m.name) + 12
            nr = QRectF(pt.x() - tw * 0.5, pt.y() - rad_2d - 22, tw, 19)
            path = QPainterPath()
            path.addRoundedRect(nr, 5, 5)
            p.fillPath(path, QColor(12, 16, 28, 220))
            p.setBrush(Qt.BrushStyle.NoBrush)
            p.setPen(QPen(col, 1.3))
            p.drawPath(path)
            p.setPen(QColor(242, 246, 255))
            p.drawText(nr, Qt.AlignmentFlag.AlignCenter, m.name)

        # --- Draw Spotlight Lamp Icons on top ---
        for sp in self.state.spotlights:
            lp = self._w2s(sp.x, sp.z)
            scol = QColor(sp.color)
            is_sel = self.active_tab == "spotlight" and sp.light_id == self.state.selected_light_id
            r_out = 10.5 if is_sel else 8.0
            p.setBrush(QColor(scol.red(), scol.green(), scol.blue(), 85))
            p.setPen(Qt.PenStyle.NoPen)
            p.drawEllipse(lp, r_out + 5.0, r_out + 5.0)

            p.setBrush(scol)
            p.setPen(QPen(QColor(255, 255, 255) if is_sel else QColor(14, 18, 30), 2.2 if is_sel else 1.5))
            p.drawEllipse(lp, r_out, r_out)

            if self.active_tab == "spotlight":
                p.setFont(QFont("Yu Gothic UI", 7, QFont.Weight.Bold))
                tw = p.fontMetrics().horizontalAdvance(sp.name) + 10
                lr = QRectF(lp.x() - tw * 0.5, lp.y() - r_out - 19, tw, 16)
                path = QPainterPath()
                path.addRoundedRect(lr, 4, 4)
                p.fillPath(path, QColor(12, 16, 28, 220))
                p.setBrush(Qt.BrushStyle.NoBrush)
                p.setPen(QPen(scol, 1.1))
                p.drawPath(path)
                p.setPen(QColor(245, 248, 255))
                p.drawText(lr, Qt.AlignmentFlag.AlignCenter, sp.name)

        p.end()


class BandPlacementWidget(QWidget):
    state_changed = Signal()

    def __init__(self, state: SimulationState, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.state = state
        self._syncing = False
        self._build_ui()
        self.sync_from_state()

    def _build_ui(self) -> None:
        root = QHBoxLayout(self)
        root.setContentsMargins(16, 12, 16, 12)
        root.setSpacing(16)

        # Left Interactive 2D Venue Placement Canvas
        self.canvas = PlacementCanvas(self.state)
        self.canvas.scene_items_changed.connect(self._on_canvas_items_changed)
        self.canvas.selection_changed.connect(self._on_canvas_selection)

        canvas_frame = QFrame()
        canvas_frame.setObjectName("canvasCard")
        cf_lay = QVBoxLayout(canvas_frame)
        cf_lay.setContentsMargins(6, 6, 6, 6)
        cf_lay.addWidget(self.canvas)

        # Right Tabbed Sidebar (Members / Equipment / Spotlights)
        right_container = QWidget()
        right_container.setFixedWidth(400)
        rc_lay = QVBoxLayout(right_container)
        rc_lay.setContentsMargins(0, 0, 0, 0)
        rc_lay.setSpacing(8)

        title = QLabel("Step 3: バンド・機材・スポットライトを配置")
        title.setObjectName("sectionTitle")
        rc_lay.addWidget(title)

        self.tabs = QTabWidget()
        self.tabs.addTab(self._build_members_tab(), "バンドメンバー")
        self.tabs.addTab(self._build_equipment_tab(), "機材配置")
        self.tabs.addTab(self._build_spotlights_tab(), "スポットライト")
        self.tabs.currentChanged.connect(self._on_tab_changed)
        rc_lay.addWidget(self.tabs, 1)

        root.addWidget(canvas_frame, 1)
        root.addWidget(right_container, 0)

        self._select_place_role("Vocal", True)
        self._select_place_equip("pa_speaker", True)

    def _wrap_scroll(self, inner: QWidget) -> QScrollArea:
        sc = QScrollArea()
        sc.setWidgetResizable(True)
        sc.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        sc.setFrameShape(QFrame.Shape.NoFrame)
        sc.setWidget(inner)
        return sc

    # ---------------- Tab 1: Band Members ----------------
    def _build_members_tab(self) -> QWidget:
        w = QWidget()
        rl = QVBoxLayout(w)
        rl.setContentsMargins(6, 8, 8, 8)
        rl.setSpacing(10)

        hint = QLabel("パートを選んでステージ上をクリックで追加。ドラッグで移動、黄色ノブで向き調整、右クリックで削除。")
        hint.setWordWrap(True)
        hint.setObjectName("sectionSub")
        rl.addWidget(hint)

        pre_box = QGroupBox("編成プリセット")
        pg = QGridLayout(pre_box)
        pg.setSpacing(6)
        for idx, (key, label) in enumerate([("3piece", "3ピース"), ("4piece", "4ピース (定番)"), ("5piece", "5ピース (Key入)"), ("clear", "全クリア")]):
            btn = QPushButton(label)
            btn.clicked.connect(lambda _c=False, k=key: self._apply_band_preset(k))
            pg.addWidget(btn, idx // 2, idx % 2)
        rl.addWidget(pre_box)

        pal_box = QGroupBox("クリック配置パート")
        pal_grid = QGridLayout(pal_box)
        pal_grid.setSpacing(6)
        self.role_buttons: dict[MemberRole, QPushButton] = {}
        roles: list[MemberRole] = ["Vocal", "Guitar", "Bass", "Drums", "Keyboard", "Other"]
        for idx, role in enumerate(roles):
            info = ROLE_DEFAULTS[role]
            btn = QPushButton(f"+ {info['label_ja']}")
            btn.setCheckable(True)
            btn.setObjectName("roleButton")
            btn.clicked.connect(lambda checked, r=role: self._select_place_role(r, checked))
            self.role_buttons[role] = btn
            pal_grid.addWidget(btn, idx // 2, idx % 2)
        rl.addWidget(pal_box)

        list_box = QGroupBox("配置済みメンバー")
        ll = QVBoxLayout(list_box)
        self.member_list = QListWidget()
        self.member_list.setMaximumHeight(115)
        self.member_list.currentItemChanged.connect(self._on_member_list_selection)
        ll.addWidget(self.member_list)
        rl.addWidget(list_box)

        self.insp_member = QGroupBox("選択メンバーの調整 (体型・身長・向き)")
        iform = QFormLayout(self.insp_member)
        iform.setSpacing(7)

        self.edit_name = QLineEdit()
        self.edit_name.textEdited.connect(self._on_member_inspector_changed)

        self.combo_role = QComboBox()
        for r in roles:
            self.combo_role.addItem(f"{ROLE_DEFAULTS[r]['label_ja']} ({r})", r)
        self.combo_role.currentIndexChanged.connect(self._on_member_inspector_changed)

        self.combo_body = QComboBox()
        body_types: list[BodyType] = ["slim", "standard", "athletic", "sturdy"]
        for bt in body_types:
            self.combo_body.addItem(str(BODY_TYPE_DEFAULTS[bt]["label_ja"]), bt)
        self.combo_body.currentIndexChanged.connect(self._on_member_inspector_changed)

        self.spin_height = QDoubleSpinBox()
        self.spin_height.setRange(1.2, 2.2)
        self.spin_height.setSingleStep(0.05)
        self.spin_height.setSuffix(" m")
        self.spin_height.valueChanged.connect(self._on_member_inspector_changed)

        self.spin_facing = QDoubleSpinBox()
        self.spin_facing.setRange(-180.0, 180.0)
        self.spin_facing.setSingleStep(15.0)
        self.spin_facing.setSuffix("°")
        self.spin_facing.valueChanged.connect(self._on_member_inspector_changed)

        btn_row = QHBoxLayout()
        btn_col = QPushButton("衣装カラー変更")
        btn_col.clicked.connect(self._pick_member_color)
        btn_del = QPushButton("削除")
        btn_del.setObjectName("dangerButton")
        btn_del.clicked.connect(self._delete_selected_member)
        btn_row.addWidget(btn_col)
        btn_row.addWidget(btn_del)

        iform.addRow("表示名:", self.edit_name)
        iform.addRow("パート:", self.combo_role)
        iform.addRow("体型:", self.combo_body)
        iform.addRow("身長:", self.spin_height)
        iform.addRow("向き (0°=客席):", self.spin_facing)
        iform.addRow("", btn_row)
        rl.addWidget(self.insp_member)

        rl.addStretch(1)
        return self._wrap_scroll(w)

    # ---------------- Tab 2: Stage Equipment ----------------
    def _build_equipment_tab(self) -> QWidget:
        w = QWidget()
        rl = QVBoxLayout(w)
        rl.setContentsMargins(6, 8, 8, 8)
        rl.setSpacing(10)

        hint = QLabel("機材を選んで見取り図上をクリックすると配置できます（ステージ上・客席側どちらでも可）。右クリックで削除。")
        hint.setWordWrap(True)
        hint.setObjectName("sectionSub")
        rl.addWidget(hint)

        pre_box = QGroupBox("機材セット プリセット")
        pg = QHBoxLayout(pre_box)
        pg.setSpacing(6)
        for key, label in [("standard", "標準セット"), ("full_rock", "フル+スモーク"), ("clear", "全クリア")]:
            btn = QPushButton(label)
            btn.clicked.connect(lambda _c=False, k=key: self._apply_equip_preset(k))
            pg.addWidget(btn)
        rl.addWidget(pre_box)

        pal_box = QGroupBox("クリック配置する機材")
        pal_grid = QGridLayout(pal_box)
        pal_grid.setSpacing(6)
        self.equip_buttons: dict[EquipmentType, QPushButton] = {}
        etypes: list[EquipmentType] = [
            "pa_speaker",
            "monitor",
            "guitar_amp",
            "bass_amp",
            "mic_stand",
            "dj_booth",
            "smoke_machine",
            "truss_pillar",
        ]
        for idx, et in enumerate(etypes):
            btn = QPushButton(f"+ {EQUIPMENT_DEFAULTS[et]['label_ja']}")
            btn.setCheckable(True)
            btn.setObjectName("roleButton")
            btn.clicked.connect(lambda checked, t=et: self._select_place_equip(t, checked))
            self.equip_buttons[et] = btn
            pal_grid.addWidget(btn, idx // 2, idx % 2)
        rl.addWidget(pal_box)

        list_box = QGroupBox("配置済み機材一覧")
        ll = QVBoxLayout(list_box)
        self.equip_list = QListWidget()
        self.equip_list.setMaximumHeight(115)
        self.equip_list.currentItemChanged.connect(self._on_equip_list_selection)
        ll.addWidget(self.equip_list)
        rl.addWidget(list_box)

        self.insp_equip = QGroupBox("選択機材の調整")
        eform = QFormLayout(self.insp_equip)
        eform.setSpacing(7)

        self.edit_eq_name = QLineEdit()
        self.edit_eq_name.textEdited.connect(self._on_equip_inspector_changed)

        self.combo_eq_type = QComboBox()
        for et in etypes:
            self.combo_eq_type.addItem(str(EQUIPMENT_DEFAULTS[et]["label_ja"]), et)
        self.combo_eq_type.currentIndexChanged.connect(self._on_equip_inspector_changed)

        self.spin_eq_facing = QDoubleSpinBox()
        self.spin_eq_facing.setRange(-180.0, 180.0)
        self.spin_eq_facing.setSingleStep(15.0)
        self.spin_eq_facing.setSuffix("°")
        self.spin_eq_facing.valueChanged.connect(self._on_equip_inspector_changed)

        self.spin_eq_scale = QDoubleSpinBox()
        self.spin_eq_scale.setRange(0.6, 1.8)
        self.spin_eq_scale.setSingleStep(0.1)
        self.spin_eq_scale.setSuffix(" x")
        self.spin_eq_scale.valueChanged.connect(self._on_equip_inspector_changed)

        btn_del_eq = QPushButton("選択機材を削除")
        btn_del_eq.setObjectName("dangerButton")
        btn_del_eq.clicked.connect(self._delete_selected_equip)

        eform.addRow("名前:", self.edit_eq_name)
        eform.addRow("種別:", self.combo_eq_type)
        eform.addRow("向き:", self.spin_eq_facing)
        eform.addRow("サイズ倍率:", self.spin_eq_scale)
        eform.addRow("", btn_del_eq)
        rl.addWidget(self.insp_equip)

        rl.addStretch(1)
        return self._wrap_scroll(w)

    # ---------------- Tab 3: Spotlights & Colors ----------------
    def _build_spotlights_tab(self) -> QWidget:
        w = QWidget()
        rl = QVBoxLayout(w)
        rl.setContentsMargins(6, 8, 8, 8)
        rl.setSpacing(10)

        hint = QLabel(
            "見取り図をクリックしてスポットライトを追加できます。\n"
            "丸い電球をドラッグで設置位置移動、点線先の標的をドラッグで照射位置を自由に狙えます。"
        )
        hint.setWordWrap(True)
        hint.setObjectName("sectionSub")
        rl.addWidget(hint)

        pre_box = QGroupBox("スポットライト配置プリセット")
        pg = QGridLayout(pre_box)
        pg.setSpacing(6)
        presets = [
            ("standard", "標準5灯"),
            ("front_and_back", "前後6灯"),
            ("center_focus", "センター集中"),
            ("sync_theme", "テーマ色に同期"),
            ("clear", "全クリア"),
        ]
        for idx, (key, label) in enumerate(presets):
            btn = QPushButton(label)
            btn.clicked.connect(lambda _c=False, k=key: self._apply_light_preset(k))
            pg.addWidget(btn, idx // 2, idx % 2)
        rl.addWidget(pre_box)

        list_box = QGroupBox("配置済みスポットライト")
        ll = QVBoxLayout(list_box)
        self.light_list = QListWidget()
        self.light_list.setMaximumHeight(115)
        self.light_list.currentItemChanged.connect(self._on_light_list_selection)
        ll.addWidget(self.light_list)
        rl.addWidget(list_box)

        self.insp_light = QGroupBox("選択スポットライトの色・広がり調整")
        lform = QFormLayout(self.insp_light)
        lform.setSpacing(7)

        self.edit_light_name = QLineEdit()
        self.edit_light_name.textEdited.connect(self._on_light_inspector_changed)

        # Color picker button + preview swatch
        color_row = QHBoxLayout()
        self.lbl_light_color_swatch = QLabel()
        self.lbl_light_color_swatch.setFixedSize(28, 24)
        self.lbl_light_color_swatch.setStyleSheet("border: 1px solid #99b; border-radius: 4px;")
        self.btn_light_color = QPushButton("カスタム色を選択...")
        self.btn_light_color.clicked.connect(self._pick_light_color)
        color_row.addWidget(self.lbl_light_color_swatch)
        color_row.addWidget(self.btn_light_color, 1)

        # Quick vivid stage gel swatches
        swatch_widget = QWidget()
        sg = QGridLayout(swatch_widget)
        sg.setContentsMargins(0, 2, 0, 2)
        sg.setSpacing(5)
        for idx, (sname, shex) in enumerate(SPOTLIGHT_SWATCHES):
            sb = QPushButton(sname)
            sb.setStyleSheet(
                f"QPushButton {{ background-color: {shex}; color: #0c101c; border: 1px solid #1e293b; "
                f"border-radius: 5px; padding: 4px 4px; font-weight: 700; font-size: 11px; }}"
                f"QPushButton:hover {{ border: 2px solid #ffffff; }}"
            )
            sb.clicked.connect(lambda _c=False, hx=shex: self._set_selected_light_color(hx))
            sg.addWidget(sb, idx // 4, idx % 4)

        self.spin_light_spread = QDoubleSpinBox()
        self.spin_light_spread.setRange(0.45, 3.5)
        self.spin_light_spread.setSingleStep(0.15)
        self.spin_light_spread.setSuffix(" m")
        self.spin_light_spread.valueChanged.connect(self._on_light_inspector_changed)

        int_row = QHBoxLayout()
        self.slider_light_intensity = QSlider(Qt.Orientation.Horizontal)
        self.slider_light_intensity.setRange(20, 100)
        self.slider_light_intensity.valueChanged.connect(self._on_light_inspector_changed)
        self.lbl_light_intensity = QLabel("85%")
        self.lbl_light_intensity.setMinimumWidth(38)
        int_row.addWidget(self.slider_light_intensity)
        int_row.addWidget(self.lbl_light_intensity)

        btn_del_light = QPushButton("選択ライトを削除")
        btn_del_light.setObjectName("dangerButton")
        btn_del_light.clicked.connect(self._delete_selected_light)

        lform.addRow("ライト名:", self.edit_light_name)
        lform.addRow("カラー:", color_row)
        lform.addRow("定番カラー:", swatch_widget)
        lform.addRow("照射の広がり:", self.spin_light_spread)
        lform.addRow("明るさ:", int_row)
        lform.addRow("", btn_del_light)
        rl.addWidget(self.insp_light)

        rl.addStretch(1)
        return self._wrap_scroll(w)

    # ---------------- Handlers ----------------
    def _on_tab_changed(self, idx: int) -> None:
        self.canvas.active_tab = ("member", "equipment", "spotlight")[idx]
        self.canvas.update()

    def _on_canvas_selection(self, category: str) -> None:
        idx_map = {"member": 0, "equipment": 1, "spotlight": 2}
        target_idx = idx_map.get(category, 0)
        if self.tabs.currentIndex() != target_idx:
            self.tabs.setCurrentIndex(target_idx)
        self._sync_all_inspectors()

    def _on_canvas_items_changed(self) -> None:
        self._rebuild_all_lists()
        self._sync_all_inspectors()
        self.state_changed.emit()

    # -- Members handlers --
    def _select_place_role(self, role: MemberRole, checked: bool) -> None:
        for r, btn in self.role_buttons.items():
            btn.setChecked(checked and r == role)
        self.canvas.active_place_role = role if checked else None

    def _apply_band_preset(self, key: str) -> None:
        if key == "clear":
            self.state.members.clear()
            self.state.selected_member_id = None
        else:
            self.state.apply_band_preset(key)
        self.sync_from_state()
        self.state_changed.emit()

    def _on_member_list_selection(self, current: QListWidgetItem | None, _prev: QListWidgetItem | None) -> None:
        if self._syncing or current is None:
            return
        self.state.selected_member_id = int(current.data(Qt.ItemDataRole.UserRole))
        self._sync_member_inspector()
        self.canvas.update()

    def _on_member_inspector_changed(self) -> None:
        if self._syncing:
            return
        m = self.state.get_member(self.state.selected_member_id)
        if m is None:
            return
        m.name = self.edit_name.text().strip() or m.role
        new_role: MemberRole = self.combo_role.currentData()
        if new_role != m.role:
            m.role = new_role
            m.color = str(ROLE_DEFAULTS[new_role]["color"])
        m.body_type = self.combo_body.currentData()
        m.height = self.spin_height.value()
        m.facing_deg = self.spin_facing.value()
        self._rebuild_member_list()
        self.canvas.update()
        self.state_changed.emit()

    def _pick_member_color(self) -> None:
        m = self.state.get_member(self.state.selected_member_id)
        if m is None:
            return
        col = QColorDialog.getColor(QColor(m.color), self, "メンバー衣装カラーを選択")
        if col.isValid():
            m.color = col.name()
            self.canvas.update()
            self.state_changed.emit()

    def _delete_selected_member(self) -> None:
        m = self.state.get_member(self.state.selected_member_id)
        if m is None:
            return
        self.state.members.remove(m)
        self.state.selected_member_id = self.state.members[0].member_id if self.state.members else None
        self.sync_from_state()
        self.state_changed.emit()

    # -- Equipment handlers --
    def _select_place_equip(self, et: EquipmentType, checked: bool) -> None:
        for t, btn in self.equip_buttons.items():
            btn.setChecked(checked and t == et)
        self.canvas.active_place_equip = et if checked else None

    def _apply_equip_preset(self, key: str) -> None:
        if key == "clear":
            self.state.equipment.clear()
            self.state.selected_equip_id = None
        else:
            self.state.apply_equipment_preset(key)
        self.sync_from_state()
        self.state_changed.emit()

    def _on_equip_list_selection(self, current: QListWidgetItem | None, _prev: QListWidgetItem | None) -> None:
        if self._syncing or current is None:
            return
        self.state.selected_equip_id = int(current.data(Qt.ItemDataRole.UserRole))
        self._sync_equip_inspector()
        self.canvas.update()

    def _on_equip_inspector_changed(self) -> None:
        if self._syncing:
            return
        eq = self.state.get_equipment(self.state.selected_equip_id)
        if eq is None:
            return
        eq.name = self.edit_eq_name.text().strip() or str(EQUIPMENT_DEFAULTS[eq.equip_type]["label_ja"])
        eq.equip_type = self.combo_eq_type.currentData()
        eq.facing_deg = self.spin_eq_facing.value()
        eq.scale = self.spin_eq_scale.value()
        self._rebuild_equip_list()
        self.canvas.update()
        self.state_changed.emit()

    def _delete_selected_equip(self) -> None:
        eq = self.state.get_equipment(self.state.selected_equip_id)
        if eq is None:
            return
        self.state.equipment.remove(eq)
        self.state.selected_equip_id = self.state.equipment[0].equip_id if self.state.equipment else None
        self.sync_from_state()
        self.state_changed.emit()

    # -- Spotlight handlers --
    def _apply_light_preset(self, key: str) -> None:
        if key == "clear":
            self.state.spotlights.clear()
            self.state.selected_light_id = None
        elif key == "sync_theme":
            self.state.sync_spotlights_to_theme()
        else:
            self.state.apply_spotlight_preset(key)
        self.sync_from_state()
        self.state_changed.emit()

    def _on_light_list_selection(self, current: QListWidgetItem | None, _prev: QListWidgetItem | None) -> None:
        if self._syncing or current is None:
            return
        self.state.selected_light_id = int(current.data(Qt.ItemDataRole.UserRole))
        self._sync_light_inspector()
        self.canvas.update()

    def _on_light_inspector_changed(self) -> None:
        if self._syncing:
            return
        sp = self.state.get_spotlight(self.state.selected_light_id)
        if sp is None:
            return
        sp.name = self.edit_light_name.text().strip() or f"Spot {sp.light_id}"
        sp.spread = self.spin_light_spread.value()
        sp.intensity = self.slider_light_intensity.value() / 100.0
        self.lbl_light_intensity.setText(f"{self.slider_light_intensity.value()}%")
        self._rebuild_light_list()
        self.canvas.update()
        self.state_changed.emit()

    def _pick_light_color(self) -> None:
        sp = self.state.get_spotlight(self.state.selected_light_id)
        if sp is None:
            return
        col = QColorDialog.getColor(QColor(sp.color), self, "スポットライトの色を選択")
        if col.isValid():
            self._set_selected_light_color(col.name())

    def _set_selected_light_color(self, hex_color: str) -> None:
        self.canvas.active_light_color = hex_color
        sp = self.state.get_spotlight(self.state.selected_light_id)
        if sp is not None:
            sp.color = hex_color
            self._sync_light_inspector()
            self._rebuild_light_list()
            self.canvas.update()
            self.state_changed.emit()

    def _delete_selected_light(self) -> None:
        sp = self.state.get_spotlight(self.state.selected_light_id)
        if sp is None:
            return
        self.state.spotlights.remove(sp)
        self.state.selected_light_id = self.state.spotlights[0].light_id if self.state.spotlights else None
        self.sync_from_state()
        self.state_changed.emit()

    # ---------------- Sync Helpers ----------------
    def _rebuild_member_list(self) -> None:
        self._syncing = True
        self.member_list.clear()
        for m in self.state.members:
            bt_lbl = str(BODY_TYPE_DEFAULTS[m.body_type]["label_ja"]).split(" ")[0]
            item = QListWidgetItem(f"{m.name}  [{ROLE_DEFAULTS[m.role]['label_ja']}・{bt_lbl}]  ({m.x:.1f}m, {m.z:.1f}m)")
            item.setData(Qt.ItemDataRole.UserRole, m.member_id)
            self.member_list.addItem(item)
            if m.member_id == self.state.selected_member_id:
                self.member_list.setCurrentItem(item)
        self._syncing = False

    def _rebuild_equip_list(self) -> None:
        self._syncing = True
        self.equip_list.clear()
        for eq in self.state.equipment:
            item = QListWidgetItem(f"{eq.name}  [{EQUIPMENT_DEFAULTS[eq.equip_type]['short']}]  ({eq.x:.1f}m, {eq.z:.1f}m)")
            item.setData(Qt.ItemDataRole.UserRole, eq.equip_id)
            self.equip_list.addItem(item)
            if eq.equip_id == self.state.selected_equip_id:
                self.equip_list.setCurrentItem(item)
        self._syncing = False

    def _rebuild_light_list(self) -> None:
        self._syncing = True
        self.light_list.clear()
        for sp in self.state.spotlights:
            item = QListWidgetItem(f"● {sp.name}  {sp.color.upper()}  ({sp.x:.1f}m, {sp.z:.1f}m)")
            item.setForeground(QColor(sp.color))
            item.setData(Qt.ItemDataRole.UserRole, sp.light_id)
            self.light_list.addItem(item)
            if sp.light_id == self.state.selected_light_id:
                self.light_list.setCurrentItem(item)
        self._syncing = False

    def _rebuild_all_lists(self) -> None:
        self._rebuild_member_list()
        self._rebuild_equip_list()
        self._rebuild_light_list()

    def _sync_member_inspector(self) -> None:
        self._syncing = True
        m = self.state.get_member(self.state.selected_member_id)
        self.insp_member.setEnabled(m is not None)
        if m is not None:
            self.edit_name.setText(m.name)
            idx = self.combo_role.findData(m.role)
            if idx >= 0:
                self.combo_role.setCurrentIndex(idx)
            bidx = self.combo_body.findData(m.body_type)
            if bidx >= 0:
                self.combo_body.setCurrentIndex(bidx)
            self.spin_height.setValue(m.height)
            self.spin_facing.setValue(m.facing_deg)
        else:
            self.edit_name.clear()
        self._syncing = False

    def _sync_equip_inspector(self) -> None:
        self._syncing = True
        eq = self.state.get_equipment(self.state.selected_equip_id)
        self.insp_equip.setEnabled(eq is not None)
        if eq is not None:
            self.edit_eq_name.setText(eq.name)
            idx = self.combo_eq_type.findData(eq.equip_type)
            if idx >= 0:
                self.combo_eq_type.setCurrentIndex(idx)
            self.spin_eq_facing.setValue(eq.facing_deg)
            self.spin_eq_scale.setValue(eq.scale)
        else:
            self.edit_eq_name.clear()
        self._syncing = False

    def _sync_light_inspector(self) -> None:
        self._syncing = True
        sp = self.state.get_spotlight(self.state.selected_light_id)
        self.insp_light.setEnabled(sp is not None)
        if sp is not None:
            self.edit_light_name.setText(sp.name)
            self.lbl_light_color_swatch.setStyleSheet(
                f"background-color: {sp.color}; border: 1px solid #cbd5e1; border-radius: 4px;"
            )
            self.spin_light_spread.setValue(sp.spread)
            iv = int(round(sp.intensity * 100))
            self.slider_light_intensity.setValue(iv)
            self.lbl_light_intensity.setText(f"{iv}%")
        else:
            self.edit_light_name.clear()
        self._syncing = False

    def _sync_all_inspectors(self) -> None:
        self._sync_member_inspector()
        self._sync_equip_inspector()
        self._sync_light_inspector()

    def sync_from_state(self) -> None:
        self.state.clamp_all_to_venue()
        self._rebuild_all_lists()
        self._sync_all_inspectors()
        self.canvas.update()


# =====================================================================
# Step 4: Dual Interactive 3D View (Audience View + Band Member View)
# =====================================================================
class Simulation3DViewWidget(QWidget):
    def __init__(self, state: SimulationState, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.state = state
        self._syncing = False
        self._expanded_pane: str | None = None  # None, "audience", "band"
        self._build_ui()

    def _build_ui(self) -> None:
        root = QVBoxLayout(self)
        root.setContentsMargins(14, 10, 14, 10)
        root.setSpacing(10)

        # Global control toolbar
        top_bar = QFrame()
        top_bar.setObjectName("toolbarCard")
        tb = QHBoxLayout(top_bar)
        tb.setContentsMargins(12, 8, 12, 8)
        tb.setSpacing(14)

        lbl_t = QLabel("3Dシミュレーション表示")
        lbl_t.setObjectName("sectionTitle")
        tb.addWidget(lbl_t)

        tb.addWidget(QLabel("会場テーマ:"))
        self.combo_theme = QComboBox()
        for key, theme in LIGHTING_THEMES.items():
            self.combo_theme.addItem(theme.name, key)
        self.combo_theme.currentIndexChanged.connect(self._on_theme_changed)
        tb.addWidget(self.combo_theme)

        btn_sync_spots = QPushButton("ライト色をテーマに同期")
        btn_sync_spots.clicked.connect(self._sync_spots_to_theme)
        tb.addWidget(btn_sync_spots)

        self.chk_spots = QCheckBox("スポットライト演出")
        self.chk_spots.setChecked(True)
        self.chk_spots.toggled.connect(self._on_display_options_changed)
        tb.addWidget(self.chk_spots)

        self.chk_audience = QCheckBox("観客を表示")
        self.chk_audience.setChecked(True)
        self.chk_audience.toggled.connect(self._on_display_options_changed)
        tb.addWidget(self.chk_audience)

        self.chk_labels = QCheckBox("メンバー名ラベル")
        self.chk_labels.setChecked(True)
        self.chk_labels.toggled.connect(self._on_display_options_changed)
        tb.addWidget(self.chk_labels)

        tb.addStretch(1)

        btn_save_both = QPushButton("両方の3D画像を保存 (PNG)")
        btn_save_both.setObjectName("primaryButton")
        btn_save_both.clicked.connect(self._save_both_images)
        tb.addWidget(btn_save_both)

        root.addWidget(top_bar)

        # Dual 3D Splitter
        self.splitter = QSplitter(Qt.Orientation.Horizontal)
        self.splitter.setHandleWidth(8)

        # --- Left Pane: Audience View ---
        self.aud_pane = QFrame()
        self.aud_pane.setObjectName("canvasCard")
        al = QVBoxLayout(self.aud_pane)
        al.setContentsMargins(8, 8, 8, 8)
        al.setSpacing(6)

        aud_ctrl = QHBoxLayout()
        aud_ctrl.setSpacing(6)
        aud_ctrl.addWidget(QLabel("客席位置:"))
        self.combo_aud_preset = QComboBox()
        for key, label in [
            ("custom", "配置したカメラ位置"),
            ("front", "最前列中央"),
            ("center", "客席中央"),
            ("back", "客席後方"),
            ("left", "左サイド"),
            ("right", "右サイド"),
        ]:
            self.combo_aud_preset.addItem(label, key)
        self.combo_aud_preset.currentIndexChanged.connect(self._on_audience_preset_changed)
        aud_ctrl.addWidget(self.combo_aud_preset)

        self.btn_aud_mode = QPushButton("俯瞰3Dに切替")
        self.btn_aud_mode.clicked.connect(self._toggle_aud_mode)
        aud_ctrl.addWidget(self.btn_aud_mode)

        btn_aud_reset = QPushButton("リセット")
        btn_aud_reset.clicked.connect(lambda: self.aud_view.reset_view())
        aud_ctrl.addWidget(btn_aud_reset)

        self.btn_aud_expand = QPushButton("拡大")
        self.btn_aud_expand.clicked.connect(lambda: self._toggle_expand("audience"))
        aud_ctrl.addWidget(self.btn_aud_expand)
        al.addLayout(aud_ctrl)

        self.aud_view = Scene3DWidget("客席からの3D視点", "ステージを鑑賞")
        al.addWidget(self.aud_view, 1)

        # --- Right Pane: Band Member View ---
        self.band_pane = QFrame()
        self.band_pane.setObjectName("canvasCard")
        bl = QVBoxLayout(self.band_pane)
        bl.setContentsMargins(8, 8, 8, 8)
        bl.setSpacing(6)

        band_ctrl = QHBoxLayout()
        band_ctrl.setSpacing(6)
        band_ctrl.addWidget(QLabel("視点メンバー:"))
        self.combo_member = QComboBox()
        self.combo_member.currentIndexChanged.connect(self._on_member_view_changed)
        band_ctrl.addWidget(self.combo_member)

        self.btn_band_mode = QPushButton("俯瞰3Dに切替")
        self.btn_band_mode.clicked.connect(self._toggle_band_mode)
        band_ctrl.addWidget(self.btn_band_mode)

        btn_band_reset = QPushButton("リセット")
        btn_band_reset.clicked.connect(lambda: self.band_view.reset_view())
        band_ctrl.addWidget(btn_band_reset)

        self.btn_band_expand = QPushButton("拡大")
        self.btn_band_expand.clicked.connect(lambda: self._toggle_expand("band"))
        band_ctrl.addWidget(self.btn_band_expand)
        bl.addLayout(band_ctrl)

        self.band_view = Scene3DWidget("バンドメンバーからの3D視点", "ステージから客席を一望")
        bl.addWidget(self.band_view, 1)

        self.splitter.addWidget(self.aud_pane)
        self.splitter.addWidget(self.band_pane)
        self.splitter.setSizes([600, 600])
        root.addWidget(self.splitter, 1)

    def refresh_from_state(self) -> None:
        self._syncing = True
        self.state.clamp_all_to_venue()

        idx = self.combo_theme.findData(self.state.venue.theme_key)
        if idx >= 0:
            self.combo_theme.setCurrentIndex(idx)

        # Refresh band member dropdown
        prev_id = self.combo_member.currentData()
        self.combo_member.clear()
        for m in self.state.members:
            self.combo_member.addItem(f"{m.name} ({ROLE_DEFAULTS[m.role]['label_ja']})", m.member_id)
        if self.combo_member.count() == 0:
            self.combo_member.addItem("ステージ中央 (メンバー未配置)", -1)
        else:
            pick = self.combo_member.findData(prev_id if prev_id is not None else self.state.selected_member_id)
            self.combo_member.setCurrentIndex(max(0, pick))

        self._syncing = False
        self._setup_audience_camera()
        self._setup_band_camera()

    def _setup_audience_camera(self) -> None:
        v = self.state.venue
        b = self.state.boundary
        ax = self.state.audience_view_x
        az = self.state.audience_view_z
        ay = self.state.audience_eye_height

        # Look towards stage center slightly above stage deck
        target_x = v.width * 0.5
        target_y = v.stage_height + 1.45
        target_z = max(1.0, b.base_depth * 0.55)

        self.aud_view.subtitle = f"客席 ({ax:.1f}m, {az:.1f}m)"
        self.aud_view.show_spotlights = self.chk_spots.isChecked()
        self.aud_view.show_audience = self.chk_audience.isChecked()
        self.aud_view.show_labels = self.chk_labels.isChecked()
        self.aud_view.set_scene(self.state, exclude_member_id=None, camera_clearance_xz=(ax, az))
        self.aud_view.configure_camera(mode="fps", pos=(ax, ay, az), look_at=(target_x, target_y, target_z), fov_y=58.0)
        self.btn_aud_mode.setText("俯瞰3Dに切替")

    def _setup_band_camera(self) -> None:
        v = self.state.venue
        b = self.state.boundary
        mid = self.combo_member.currentData()
        member = self.state.get_member(int(mid)) if mid is not None and int(mid) >= 0 else None

        if member is not None:
            mx, mz = member.x, member.z
            my = v.stage_height + member.eye_height_offset
            rad = math.radians(member.facing_deg)
            look_dist = max(6.0, v.depth - mz)
            tx = mx + math.sin(rad) * look_dist
            tz = mz + math.cos(rad) * look_dist
            ty = max(1.2, my - 0.55)
            self.band_view.title = f"バンド視点: {member.name} ({ROLE_DEFAULTS[member.role]['label_ja']})"
            self.band_view.subtitle = f"ステージ上 ({mx:.1f}m, {mz:.1f}m)"
            exclude_id: int | None = member.member_id
        else:
            mx, mz = v.width * 0.5, max(1.5, b.base_depth * 0.55)
            my = v.stage_height + 1.58
            tx, ty, tz = v.width * 0.5, 1.5, v.depth * 0.75
            self.band_view.title = "バンド視点: ステージ中央"
            self.band_view.subtitle = "客席方向"
            exclude_id = None

        self.band_view.show_spotlights = self.chk_spots.isChecked()
        self.band_view.show_audience = self.chk_audience.isChecked()
        self.band_view.show_labels = self.chk_labels.isChecked()
        self.band_view.set_scene(self.state, exclude_member_id=exclude_id, camera_clearance_xz=None)
        self.band_view.configure_camera(mode="fps", pos=(mx, my, mz), look_at=(tx, ty, tz), fov_y=64.0)
        self.btn_band_mode.setText("俯瞰3Dに切替")

    def _on_audience_preset_changed(self) -> None:
        if self._syncing:
            return
        preset = str(self.combo_aud_preset.currentData())
        if preset != "custom":
            self.state.reset_audience_viewpoint(preset)
        self._setup_audience_camera()

    def _on_member_view_changed(self) -> None:
        if self._syncing:
            return
        self._setup_band_camera()

    def _on_theme_changed(self) -> None:
        if self._syncing:
            return
        self.state.venue.theme_key = str(self.combo_theme.currentData())
        self.aud_view.rebuild_geometry()
        self.band_view.rebuild_geometry()

    def _sync_spots_to_theme(self) -> None:
        self.state.sync_spotlights_to_theme()
        self.aud_view.rebuild_geometry()
        self.band_view.rebuild_geometry()

    def _on_display_options_changed(self) -> None:
        for view in (self.aud_view, self.band_view):
            view.show_spotlights = self.chk_spots.isChecked()
            view.show_audience = self.chk_audience.isChecked()
            view.show_labels = self.chk_labels.isChecked()
            view.rebuild_geometry()

    def _toggle_aud_mode(self) -> None:
        if self.aud_view.camera.mode == "fps":
            self.aud_view.set_camera_mode("orbit")
            self.btn_aud_mode.setText("客席目線に戻す")
        else:
            self.aud_view.set_camera_mode("fps")
            self.btn_aud_mode.setText("俯瞰3Dに切替")

    def _toggle_band_mode(self) -> None:
        if self.band_view.camera.mode == "fps":
            self.band_view.set_camera_mode("orbit")
            self.btn_band_mode.setText("メンバー目線に戻す")
        else:
            self.band_view.set_camera_mode("fps")
            self.btn_band_mode.setText("俯瞰3Dに切替")

    def _toggle_expand(self, which: str) -> None:
        if self._expanded_pane == which:
            self._expanded_pane = None
            self.aud_pane.setVisible(True)
            self.band_pane.setVisible(True)
            self.btn_aud_expand.setText("拡大")
            self.btn_band_expand.setText("拡大")
        else:
            self._expanded_pane = which
            self.aud_pane.setVisible(which == "audience")
            self.band_pane.setVisible(which == "band")
            self.btn_aud_expand.setText("2画面に戻す" if which == "audience" else "拡大")
            self.btn_band_expand.setText("2画面に戻す" if which == "band" else "拡大")

    def _save_both_images(self) -> None:
        folder = QFileDialog.getExistingDirectory(self, "3D画像の保存先フォルダを選択")
        if not folder:
            return
        out_dir = Path(folder)
        aud_path = out_dir / "live_audience_view.png"
        band_path = out_dir / "live_band_member_view.png"
        self.aud_view.render_to_pixmap(1280, 720).save(str(aud_path), "PNG")
        self.band_view.render_to_pixmap(1280, 720).save(str(band_path), "PNG")
        QMessageBox.information(
            self,
            "画像を保存しました",
            f"2つの3D視点画像を保存しました:\n• {aud_path}\n• {band_path}",
        )
