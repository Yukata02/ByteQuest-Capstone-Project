# ByteQuest demonstration video

A 1:44 narrated walkthrough of ByteQuest in eight chapters: intro, hands-on missions, network cables, test & troubleshoot, instructor review, analytics, progress & rewards, and wrap-up.

| File | What it is |
|---|---|
| `bytequest-demo.mp4` | The video: 1920×1080, H.264 and AAC, about 10 MB |
| `poster.jpg` | Cover frame for the `<video poster>` |
| `bytequest-demo.en.vtt` | English captions |
| `bytequest-demo.chapters.vtt`, `chapters.json` | Chapter start times and narration |
| `transcript.md` | Full narration |
| `index.html` | Watch page: the player, chapter buttons, and each chapter's narration |

To embed the video on a landing page, copy the `<video>` element and the script from `index.html`. Keep `chapters.json` next to the page, because the chapter buttons and narration load from it.

## Re-rendering

The video is generated from real app screenshots in `docs/qa-*`. QA and test labels in them are replaced by neutral demo labels ("CSS NC II – Section A", "Sample Learner"), drawn in the apps' own Plus Jakarta Sans font. Narration uses the offline Piper voice `en_US-lessac-high`, so nothing is sent to an online service.

```powershell
python -m venv .venv; .venv\Scripts\pip install pillow imageio-ffmpeg piper-tts
.venv\Scripts\python -m piper.download_voices --data-dir docs\demo-video\voices en_US-lessac-high
.venv\Scripts\python docs\demo-video\clean.py . docs\demo-video\clean
.venv\Scripts\python docs\demo-video\build.py . docs\demo-video
```

Run these from the repository root. A render takes about 3 minutes.

- To change the script, shots or chapters, edit the `SCENES` list in `build.py`. Each line has spoken text (phonetic spellings such as "see-oh-see two") and its caption text.
- If the Piper voice is missing, `build.py` falls back to the Windows SAPI voice through `tts.ps1`.
