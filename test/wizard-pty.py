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
SGR = re.compile(rb"\x1b\[[\d;]*m")
REDRAW = re.compile(rb"\x1b\[\d+A\r\x1b\[J")


class Terminal:
    """Own a pseudo-terminal and restore its resources even when an assertion fails."""

    def __init__(self, host, source, *, color=False, size=(48, 100), command=("init",)):
        self.color = color
        self.master, self.slave = pty.openpty()
        fcntl.ioctl(self.slave, termios.TIOCSWINSZ, struct.pack("HHHH", *size, 0, 0))
        environment = {**os.environ, "TERM": "xterm-256color"}
        if color:
            environment.pop("NO_COLOR", None)
        else:
            environment["NO_COLOR"] = "1"
        self.process = subprocess.Popen(
            ["node", str(ROOT / "dist/cli.js"), *command, "--source", str(source)],
            cwd=host,
            stdin=self.slave,
            stdout=self.slave,
            stderr=self.slave,
            env=environment,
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
        while target not in SGR.sub(b"", self.pending) and time.monotonic() < deadline:
            if select.select([self.master], [], [], 0.1)[0] and not self.read():
                break
        plain = SGR.sub(b"", self.pending)
        assert target in plain, (text, self.output.decode(errors="replace"))
        self.pending = plain.split(target, 1)[1]

    def keys(self, data):
        os.write(self.master, data)

    def save_frame(self, path, workspace):
        frame = REDRAW.split(self.output)[-1].decode().replace("\r", "")
        path.write_text(frame.replace(str(workspace.resolve()), "/tmp").replace(str(workspace), "/tmp"))

    def finish(self, code):
        deadline = time.monotonic() + 8
        # Read while waiting so a burst of redraws cannot exhaust the PTY output buffer.
        while time.monotonic() < deadline:
            if select.select([self.master], [], [], 0.1)[0]:
                if not self.read():
                    break
            elif self.process.poll() is not None:
                break
        assert self.process.wait(timeout=1) == code
        if not self.color:
            assert not SGR.search(self.output), "NO_COLOR emitted styling"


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
            terminal.expect("01 / 05  —  Choose your assistants")
            terminal.keys(b" \r")
            terminal.expect("Select at least one assistant.")
            terminal.keys(b" \x1b[B \r")
            terminal.expect("02 / 05  —  Choose an engineering profile")
            terminal.keys(b"\x1b[B" * 3 + b"\r")
            terminal.expect("03 / 05  —  Configure your skills")
            terminal.keys(b"\r")
            terminal.expect("Select at least one skill.")
            terminal.keys(b"b")
            terminal.expect("02 / 05  —  Choose an engineering profile")
            terminal.keys(b"\x1b[A" * 3 + b"\r")
            terminal.expect("03 / 05  —  Configure your skills")
            terminal.expect("Left/Right: mode")
            terminal.keys(b"\x1b[C\r")
            terminal.expect("04 / 05  —  Choose optional extensions")
            terminal.keys(b"\x1b[B \r")
            terminal.expect("05 / 05  —  Review and install")
            terminal.expect("Enter: install")
            assert not (host / ".coderitual").exists()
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
            terminal.expect("01 / 05  —  Choose your assistants")
            terminal.keys(b"\x03")
            terminal.expect("No project changes were made.")
            terminal.finish(0)
        assert not list(cancelled.iterdir())

        failed = workspace / "failed"
        failed.mkdir()
        (failed / ".coderitual-setup.lock").touch()
        with Terminal(failed, catalog) as terminal:
            terminal.expect("01 / 05  —  Choose your assistants")
            terminal.keys(b"\r" * 5)
            terminal.expect("project-busy")
            terminal.finish(1)
        assert not (failed / ".coderitual").exists()
        capture = Path(sys.argv[1]) if len(sys.argv) > 1 else None
        with Terminal(host, catalog, color=True) as terminal:
            terminal.expect("01 / 05  —  Choose your assistants")
            terminal.expect("Esc: cancel")
            if capture:
                terminal.save_frame(capture / "assistants.ansi", workspace)
            terminal.keys(b"\x1b[B \r")
            terminal.expect("02 / 05  —  Choose an engineering profile")
            terminal.expect("Esc: cancel")
            if capture:
                terminal.save_frame(capture / "profile.ansi", workspace)
            terminal.keys(b"\r")
            terminal.expect("03 / 05  —  Configure your skills")
            terminal.expect("Esc: cancel")
            terminal.keys(b"\x1b[B" * 8 + b"\x1b[D")
            terminal.expect("disabled")
            terminal.expect("Esc: cancel")
            terminal.keys(b"\x1b[A" * 8)
            terminal.expect("› ☑  project-discovery")
            terminal.expect("Esc: cancel")
            if capture:
                terminal.save_frame(capture / "skills.ansi", workspace)
            for role in (b"1;36", b"1;97;48;5;23", b"36", b"33", b"94", b"31", b"90"):
                assert b"\x1b[" + role + b"m" in terminal.output, role
            terminal.keys(b"\r")
            terminal.expect("04 / 05  —  Choose optional extensions")
            terminal.expect("Esc: cancel")
            if capture:
                terminal.save_frame(capture / "extensions.ansi", workspace)
            terminal.keys(b"\r")
            terminal.expect("05 / 05  —  Review and install")
            terminal.expect("Esc: cancel")
            if capture:
                terminal.save_frame(capture / "review.ansi", workspace)
            terminal.keys(b"\x03")
            terminal.finish(0)

        with Terminal(host, catalog, size=(18, 44)) as terminal:
            terminal.expect("01 / 05")
            terminal.keys(b"\r" * 2 + b"\x1b[B" * 11)
            terminal.expect("release-readiness")
            terminal.keys(b"\x03")
            terminal.finish(0)
            frames = REDRAW.split(terminal.output)
            assert all(len(line.decode()) <= 43 for frame in frames for line in frame.splitlines() if not line.startswith(b"Setup cancelled."))

        with Terminal(host, catalog, color=True, command=("status",)) as terminal:
            terminal.expect("Project status")
            terminal.expect("project-discovery")
            terminal.finish(0)
            assert b"\x1b[1;36m" in terminal.output
        with Terminal(host, catalog, color=True, command=("doctor", "--json")) as terminal:
            terminal.expect('"warnings"')
            terminal.finish(0)
            assert not SGR.search(terminal.output)
        portable = workspace / "portable"
        portable.mkdir()
        with Terminal(portable, catalog) as terminal:
            terminal.expect("Choose your assistants")
            terminal.keys(b" \x1b[B\x1b[B \r")
            terminal.expect("Choose an engineering profile")
            terminal.keys(b"\r\r")
            terminal.expect("settings to configure optional integrations")
            terminal.keys(b"\r")
            terminal.expect("Assistants  Other assistant")
            terminal.keys(b"\r")
            terminal.expect("CodeRitual is ready.")
            terminal.finish(0)
        assert (portable / ".agents/skills/project-discovery/SKILL.md").exists()
        assert not (portable / ".codex").exists()

    print("Keyboard setup, back navigation, configuration, cancellation and failure passed.")


if __name__ == "__main__":
    main()
