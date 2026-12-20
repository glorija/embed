# Video Prevoditelj – Universal Player (prototype)

A separate prototype area in the existing `glorija/embed` fork. It does not replace the legacy DTube player or touch the production website.

## Current adapters
- YouTube: official privacy-enhanced iframe embed for watch, short, live and youtu.be links.
- Telegram: public channel post embeds using Telegram's official widget. Private/restricted posts are not supported.
- Direct MP4, WebM and Ogg video URLs: native HTML5 video.
- DTube: URL detection only. The new `/watch/<id>` playback metadata/source is not yet verified, so the prototype intentionally does not invent an iframe or media URL.

## Run
Serve this folder with any static web server and open `index.html`. Telegram embeds need an internet connection and a publicly accessible post.

## Next
1. Verify the current DTube watch-page playback/API contract and implement the DTube adapter.
2. Add provider-specific error handling and browser tests.
3. Add language/sequence metadata for grouping `_RU_1`, `_HR_1`, `_EN_1`, etc.
4. Integrate the tested player into the Video Prevoditelj website only after approval.

Provider support is not universal: services can restrict embedding, require authentication, or change their APIs.
