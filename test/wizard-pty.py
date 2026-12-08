"""Exercise the real keyboard wizard without invoking a coding assistant."""

import errno
import fcntl
import os
from pathlib import Path
import pty
import re
import select
import shutil
import struct
import subprocess
import sys
import tempfile
import termios
import time


ROOT = Path(__file__).resolve().parents[1]
REDRAW = re.compile(rb"\x1b\[\d+A\r\x1b\[J")


class Terminal:
    """Own a pseudo-terminal and restore its resources even when an assertion fails."""

    def __init__(self, host, source):
        self.master, self.slave = pty.openpty()
        fcntl.ioctl(self.slave, termios.TIOCSWINSZ, struct.pack("HHHH", 32, 100, 0, 0))
        self.process = subprocess.Popen(
            ["node", str(ROOT / "dist/cli.js"), "init", "--source", str(source)],
            cwd=host,
            stdin=self.slave,
            stdout=self.slave,
            stderr=self.slave,
            env={**os.environ, "TERM": "xterm-256color", "NO_COLOR": "1"},
        )
        os.close(self.slave)
        self.output = b""
        self.pending = b""

    def __enter__(self):
        return self

    def __exit__(self, *_):
        if self.process.poll() is None:
            self.process.kill()
            self.process.wait()
        os.close(self.master)

    def read(self):
        try:
            data = os.read(self.master, 8192)
        except OSError as error:
            if error.errno != errno.EIO:
                raise
            data = b""
        self.output += data
        self.pending += data
        return data

    def expect(self, text):
        target = text.encode()
        deadline = time.monotonic() + 8
        while target not in self.pending and time.monotonic() < deadline:
            if select.select([self.master], [], [], 0.1)[0] and not self.read():
                break
        assert target in self.pending, (text, self.output.decode(errors="replace"))
        self.pending = self.pending.split(target, 1)[1]

    def keys(self, data):
        os.write(self.master, data)

    def save_frame(self, path, workspace):
        frame = REDRAW.split(self.output)[-1].decode().replace("\r", "")
        path.write_text(frame.replace(str(workspace), "/tmp"))


    def finish(self, code):
        assert self.process.wait(timeout=8) == code
        while select.select([self.master], [], [], 0)[0] and self.read():
            pass
        assert not re.search(rb"\x1b\[[\d;]*m", self.output), "NO_COLOR emitted styling"


def main():
    with tempfile.TemporaryDirectory(prefix="coderitual-wizard-") as directory:
        workspace = Path(directory)
        host = workspace / "demo-project"
        host.mkdir()
        (host / "package.json").write_text('{"name":"demo","packageManager":"npm@11"}')
        (host / "tsconfig.json").write_text("{}")
        catalog = workspace / "catalog"
        shutil.copytree(ROOT / "skills", catalog / "skills")
        with Terminal(host, catalog) as terminal:
            terminal.expect("1/5  Assistants")
            terminal.keys(b" \r")
            terminal.expect("Select at least one assistant.")
            terminal.keys(b" \x1b[B \r")
            terminal.expect("2/5  Engineering profile")
            terminal.keys(b"\x1b[B" * 3 + b"\r")
            terminal.expect("3/5  Skills and modes")
            terminal.keys(b"\r")
            terminal.expect("Select at least one skill.")
            terminal.keys(b"b")
            terminal.expect("2/5  Engineering profile")
            terminal.keys(b"\x1b[A" * 3 + b"\r")
            terminal.expect("3/5  Skills and modes")
            terminal.expect("Left/Right: mode")
            if len(sys.argv) > 1:
                terminal.save_frame(Path(sys.argv[1]).with_suffix(".skills.txt"), workspace)
            terminal.keys(b"\x1b[C\r")
            terminal.expect("4/5  Optional extensions")
            terminal.keys(b"\x1b[B \r")
            terminal.expect("5/5  Review and install")
            terminal.expect("Enter: install")
            assert not (host / ".coderitual").exists()
            if len(sys.argv) > 1:
                terminal.save_frame(Path(sys.argv[1]), workspace)
            terminal.keys(b"\r")
            terminal.expect("CodeRitual is ready.")
            terminal.finish(0)
        config = host / ".coderitual/config.yaml"
        assert "project-discovery: required" in config.read_text()
        assert "engineering-workflow: auto" in config.read_text()
        assert (host / ".codex/config.toml").exists()
        assert (host / ".mcp.json").exists()

        cancelled = workspace / "cancelled"
        cancelled.mkdir()
        with Terminal(cancelled, catalog) as terminal:
            terminal.expect("1/5  Assistants")
            terminal.keys(b"\x03")
            terminal.expect("No project changes were made.")
            terminal.finish(0)
        assert not list(cancelled.iterdir())

        failed = workspace / "failed"
        failed.mkdir()
        (failed / ".coderitual-setup.lock").touch()
        with Terminal(failed, catalog) as terminal:
            terminal.expect("1/5  Assistants")
            terminal.keys(b"\r" * 5)
            terminal.expect("Setup stopped (project-busy).")
            terminal.finish(1)
        assert not (failed / ".coderitual").exists()
    print("Keyboard setup, back navigation, configuration, cancellation and failure passed.")


if __name__ == "__main__":
    main()
