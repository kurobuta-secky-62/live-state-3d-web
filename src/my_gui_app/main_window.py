from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtGui import QFont
from PySide6.QtWidgets import (
    QFrame,
    QHBoxLayout,
    QLabel,
    QMainWindow,
    QPushButton,
    QStackedWidget,
    QVBoxLayout,
    QWidget,
)

from .models import SimulationState
from .step_widgets import (
    BandPlacementWidget,
    BoundaryEditorWidget,
    Simulation3DViewWidget,
    VenueSizeWidget,
)

APP_STYLESHEET = """
QMainWindow, QWidget {
    background-color: #0f131f;
    color: #e6edf8;
    font-family: "Yu Gothic UI", "Meiryo", "Segoe UI", sans-serif;
    font-size: 13px;
}

QFrame#topHeader {
    background-color: #141a2b;
    border-bottom: 1px solid #26314d;
}

QFrame#bottomBar {
    background-color: #141a2b;
    border-top: 1px solid #26314d;
}

QFrame#canvasCard, QFrame#toolbarCard {
    background-color: #151c2e;
    border: 1px solid #273452;
    border-radius: 10px;
}

QLabel#appLogo {
    font-size: 17px;
    font-weight: 700;
    color: #ffffff;
}

QLabel#sectionTitle {
    font-size: 15px;
    font-weight: 700;
    color: #f0f6ff;
}

QLabel#sectionSub {
    font-size: 12px;
    color: #9cb0cf;
}

QLabel#statsLabel {
    font-size: 13px;
    line-height: 1.5;
    color: #dce8fb;
}

QGroupBox {
    background-color: #151c2e;
    border: 1px solid #26324f;
    border-radius: 8px;
    margin-top: 12px;
    padding: 12px 10px 10px 10px;
    font-weight: 700;
    color: #9ecbff;
}

QGroupBox::title {
    subcontrol-origin: margin;
    left: 10px;
    padding: 0 6px;
}

QPushButton {
    background-color: #1e2842;
    border: 1px solid #334469;
    border-radius: 6px;
    padding: 6px 12px;
    color: #eaf2ff;
    font-weight: 600;
}

QPushButton:hover {
    background-color: #283659;
    border-color: #4d6ca3;
}

QPushButton:pressed {
    background-color: #192138;
}

QPushButton#primaryButton {
    background-color: #2563eb;
    border: 1px solid #3b82f6;
    color: #ffffff;
    padding: 7px 18px;
}

QPushButton#primaryButton:hover {
    background-color: #3b82f6;
}

QPushButton#dangerButton {
    background-color: #4c1d2c;
    border: 1px solid #9f2d4c;
    color: #ffd5de;
}

QPushButton#dangerButton:hover {
    background-color: #70263d;
}

QPushButton#roleButton:checked {
    background-color: #31487a;
    border: 2px solid #48cae4;
    color: #ffffff;
}

QPushButton#stepTab {
    background-color: #182136;
    border: 1px solid #2a3756;
    border-radius: 16px;
    padding: 6px 14px;
    color: #93a7c8;
    font-weight: 600;
}

QPushButton#stepTab:checked {
    background-color: #243b6b;
    border: 1px solid #48cae4;
    color: #ffffff;
}

QDoubleSpinBox, QComboBox, QLineEdit, QListWidget {
    background-color: #0e1422;
    border: 1px solid #2b3957;
    border-radius: 6px;
    padding: 4px 8px;
    color: #edf4ff;
    selection-background-color: #2563eb;
}

QDoubleSpinBox:focus, QComboBox:focus, QLineEdit:focus {
    border-color: #48cae4;
}

QComboBox::drop-down {
    border: none;
    width: 20px;
}

QRadioButton, QCheckBox {
    spacing: 8px;
    color: #dce8fb;
}

QSlider::groove:horizontal {
    height: 6px;
    background: #222e4a;
    border-radius: 3px;
}

QSlider::handle:horizontal {
    background: #48cae4;
    width: 14px;
    height: 14px;
    margin: -4px 0;
    border-radius: 7px;
}

QSplitter::handle {
    background-color: #1f2a44;
    border-radius: 3px;
}

QTabWidget::pane {
    border: 1px solid #26324f;
    border-radius: 8px;
    background-color: #121827;
    top: -1px;
}

QTabBar::tab {
    background-color: #182136;
    color: #93a7c8;
    border: 1px solid #26324f;
    border-bottom: none;
    border-top-left-radius: 7px;
    border-top-right-radius: 7px;
    padding: 7px 14px;
    margin-right: 3px;
    font-weight: 600;
}

QTabBar::tab:selected {
    background-color: #243b6b;
    color: #ffffff;
    border-color: #48cae4;
}
"""


class MainWindow(QMainWindow):
    def __init__(self) -> None:
        super().__init__()
        self.setWindowTitle("音楽ライブ外観シミュレーションツール (Live Venue 3D Simulator)")
        self.resize(1340, 840)
        self.setMinimumSize(1020, 680)
        self.setStyleSheet(APP_STYLESHEET)

        self.state = SimulationState()
        self._build_ui()
        self._go_to_step(0)

    def _build_ui(self) -> None:
        central = QWidget()
        self.setCentralWidget(central)
        layout = QVBoxLayout(central)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(0)

        # --- Top Stepper Header ---
        header = QFrame()
        header.setObjectName("topHeader")
        hl = QHBoxLayout(header)
        hl.setContentsMargins(18, 12, 18, 12)
        hl.setSpacing(12)

        logo = QLabel("LIVE STAGE 3D SIMULATOR")
        logo.setObjectName("appLogo")
        hl.addWidget(logo)
        hl.addSpacing(16)

        step_names = [
            "1. 会場サイズ",
            "2. ステージ境目",
            "3. バンド・機材・照明",
            "4. 3Dシミュレーション",
        ]
        self.step_buttons: list[QPushButton] = []
        for idx, name in enumerate(step_names):
            btn = QPushButton(name)
            btn.setCheckable(True)
            btn.setObjectName("stepTab")
            btn.clicked.connect(lambda _checked=False, i=idx: self._go_to_step(i))
            self.step_buttons.append(btn)
            hl.addWidget(btn)
            if idx < len(step_names) - 1:
                arrow = QLabel("›")
                arrow.setStyleSheet("color: #4f638a; font-size: 16px; font-weight: bold;")
                hl.addWidget(arrow)

        hl.addStretch(1)
        layout.addWidget(header)

        # --- Main Stacked Content ---
        self.stack = QStackedWidget()
        self.step1_venue = VenueSizeWidget(self.state)
        self.step2_boundary = BoundaryEditorWidget(self.state)
        self.step3_placement = BandPlacementWidget(self.state)
        self.step4_sim3d = Simulation3DViewWidget(self.state)

        self.stack.addWidget(self.step1_venue)
        self.stack.addWidget(self.step2_boundary)
        self.stack.addWidget(self.step3_placement)
        self.stack.addWidget(self.step4_sim3d)
        layout.addWidget(self.stack, 1)

        # --- Bottom Wizard Bar ---
        bottom = QFrame()
        bottom.setObjectName("bottomBar")
        bl = QHBoxLayout(bottom)
        bl.setContentsMargins(18, 10, 18, 10)

        self.lbl_summary = QLabel()
        self.lbl_summary.setStyleSheet("color: #93a7c8; font-size: 12px;")
        bl.addWidget(self.lbl_summary)
        bl.addStretch(1)

        self.btn_back = QPushButton("← 戻る")
        self.btn_back.clicked.connect(self._prev_step)
        bl.addWidget(self.btn_back)

        self.btn_next = QPushButton("次へ →")
        self.btn_next.setObjectName("primaryButton")
        self.btn_next.clicked.connect(self._next_step)
        bl.addWidget(self.btn_next)

        layout.addWidget(bottom)

        # Keep bottom summary fresh on edits
        self.step1_venue.state_changed.connect(self._update_summary)
        self.step2_boundary.state_changed.connect(self._update_summary)
        self.step3_placement.state_changed.connect(self._update_summary)

    def _update_summary(self) -> None:
        v = self.state.venue
        b = self.state.boundary
        cap = b.estimate_capacity(v)
        self.lbl_summary.setText(
            f"会場: {v.width:.1f}m × {v.depth:.1f}m × H{v.height:.1f}m  |  "
            f"メンバー: {len(self.state.members)}名  |  "
            f"機材: {len(self.state.equipment)}点  |  "
            f"スポットライト: {len(self.state.spotlights)}灯  |  "
            f"収容目安: 約{cap}人"
        )

    def _go_to_step(self, idx: int) -> None:
        idx = max(0, min(3, idx))
        self.state.clamp_all_to_venue()

        if idx == 0:
            self.step1_venue.sync_from_state()
        elif idx == 1:
            self.step2_boundary.sync_from_state()
        elif idx == 2:
            self.step3_placement.sync_from_state()
        elif idx == 3:
            self.step4_sim3d.refresh_from_state()

        self.stack.setCurrentIndex(idx)
        for i, btn in enumerate(self.step_buttons):
            btn.setChecked(i == idx)

        self.btn_back.setVisible(idx > 0)
        if idx < 2:
            self.btn_next.setVisible(True)
            self.btn_next.setText("次へ →")
        elif idx == 2:
            self.btn_next.setVisible(True)
            self.btn_next.setText("3Dシミュレーションを表示 →")
        else:
            self.btn_next.setVisible(False)

        self._update_summary()

    def _prev_step(self) -> None:
        self._go_to_step(self.stack.currentIndex() - 1)

    def _next_step(self) -> None:
        self._go_to_step(self.stack.currentIndex() + 1)
