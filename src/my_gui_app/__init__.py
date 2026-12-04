from __future__ import annotations

import sys

from PySide6.QtWidgets import QApplication

from .main_window import MainWindow


def main() -> None:
    app = QApplication(sys.argv)
    app.setApplicationName("Live Venue 3D Simulator")
    window = MainWindow()
    window.show()
    sys.exit(app.exec())
