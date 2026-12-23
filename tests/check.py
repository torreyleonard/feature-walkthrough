"""Exercise the embedded recipes from an isolated copy. Uses generated test media only."""
import json
import re
import shutil
import subprocess
import sys
import tempfile
from array import array
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[1] / "SKILL.md"


def check(folder):
    def run(*args):
        return subprocess.check_output(args, cwd=folder)

    def tone_at(seconds):
        data = run("ffmpeg", "-v", "error", "-ss", str(seconds), "-i", "review.mp4",
                   "-t", "0.1", "-map", "0:a:0", "-ac", "1", "-f", "s16le", "-")
        return max(map(abs, array("h", data)))

    doc = shutil.copyfile(SOURCE, folder / "SKILL.md").read_text(encoding="utf-8")
    header, body = doc.split("---\n", 2)[1:]
    assert "name: feature-walkthrough\n" in header and "license: Apache-2.0\n" in header
    assert re.search(r"^description: .+", header, re.M)
    assert not re.search(r"\]\(|(?:scripts|references|assets)/|(?:^|\s)~/", body)
    voices, timeline = [json.loads(x) for x in re.findall(r"```json\n(.*?)\n```", body, re.S)]
    assert [Path(line[1]).stem for line in timeline["takes"][0]["voice"]] == list(voices)
    speak, finish = re.findall(r"```python\n(.*?)\n```", body, re.S)
    for name, code in [("speak.py", speak), ("finish.py", finish)]:
        compile(code, name, "exec")
        (folder / name).write_text(code, encoding="utf-8")
    print("Standalone skill and both embedded recipes parsed.", flush=True)

    ff = ["ffmpeg", "-v", "error", "-nostdin", "-f", "lavfi", "-i"]
    run(*ff, "color=size=320x180:rate=30:duration=2", "-f", "lavfi", "-i",
        "sine=frequency=440:duration=2", "-c:v", "libx264", "-c:a", "aac", "source clip.mp4")
    run(*ff, "sine=frequency=880:duration=0.45", "-ar", "44100", "-ac", "2", "line.wav")
    cli = [sys.executable, "-I", "-S", "finish.py"]
    plan = folder / "plan.json"
    take = {"file": "source clip.mp4", "voice": [[0.55, "line.wav"]], "chapters": [[0, "First"]]}
    second = dict(take, sound=[0, take["file"]], chapters=[[0, "Review #2"]])
    plan.write_text(json.dumps({"takes": [take, second]}), encoding="utf-8")
    run(*cli, "plan.json", "review.mp4")
    run(*cli, "review.mp4")
    info = json.loads(run("ffprobe", "-v", "error", "-show_chapters", "-show_format",
                          "-of", "json", "review.mp4"))
    assert [c["tags"]["title"] for c in info["chapters"]] == ["First", "Review #2"]
    assert float(info["chapters"][1]["start_time"]) == 2
    assert abs(float(info["format"]["duration"]) - 4) < 0.1
    mp4 = (folder / "review.mp4").read_bytes()
    assert mp4.index(b"moov") < mp4.index(b"mdat")
    assert tone_at(0.1) < 25 and tone_at(0.65) > 500 and tone_at(2.1) > 500
    print("MP4 decoded. Chapters, narration and opt-in source audio passed.", flush=True)

    # A screen recorder can hold its last frame until the user stops recording.
    run(*ff, "color=size=320x180:rate=30:duration=1.6", "-c:v", "libx264", "-bf", "2",
        "-bsf:v", "setts=duration='if(eq(N,47),13*DURATION,DURATION)'",
        "-video_track_timescale", "30", "held.mov")
    plan.write_text(json.dumps({"takes": [dict(take, file="held.mov")]}), encoding="utf-8")
    run(*cli, "plan.json", "held.mp4")
    print("Final frame held through the recorded duration.", flush=True)

    for changes, message in [({"voice": []}, "no audible"), ({"voice": [[1.8, "line.wav"]]}, "past"),
                             ({"voice": take["voice"] * 2}, "overlaps")]:
        plan.write_text(json.dumps({"takes": [dict(take, **changes)]}), encoding="utf-8")
        result = subprocess.run(cli + ["plan.json", "invalid.mp4"], cwd=folder, capture_output=True)
        assert result.returncode and message in result.stderr.decode()
        assert not (folder / "invalid.mp4").exists()
    print("Missing, overlapping and overlong audio rejected.")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        check(Path(temp))
