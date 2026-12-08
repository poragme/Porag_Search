# Porag Search

**Bangladesh's own search engine** — a free Android app by **Porag Apps** that
searches a built-in index of 5,403 pages about Bangladesh: government services,
universities, schools, Wikipedia articles, GitHub projects and more.

The whole index lives inside the app, so searching works **fully offline** —
no server, no tracking, instant results in English and Bangla.

## What was fixed in this build

- Removed a duplicate copy of the search index — the APK is half the size
  (10.3 MB → 5.1 MB) with the exact same data
- Rebuilt in a clean native shell and signed with the official Porag Apps
  release key
- Search verified against the real index (English and Bangla queries)

## Download

Get the APK from the [v1.0.0 release](https://github.com/poragme/Porag_Search/releases/tag/v1.0.0).

Note: if you have an older Porag Search installed (signed with a different
key), uninstall it first, then install this one.

## Tech

Plain HTML/CSS/JavaScript in a native Android WebView shell. The index is a
single JavaScript data file bundled with the app.

## License

MIT
