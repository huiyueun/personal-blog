# Reading archive

The source is `_data/reading.json`. Each year contains a list of entries; the year shelf has an optional source URL pointing to the original public Tistory archive. The 2017–2024 entries are from public annual recaps and visible book posts. The 2025–2026 entries are the owner's supplied reading lists. Only confirmed titles are included; series may share one spine.

For a new book, find the appropriate year and append:

```json
{
  "id": "2027-01",
  "title": "Book title",
  "author": "Author",
  "status": "reading",
  "pagesRead": 40,
  "pagesTotal": 280,
  "finishedOn": "",
  "note": "",
  "note_ko": "",
  "note_en": "",
  "quote": "",
  "quoteSource": "",
  "cover": "",
  "coverSource": "",
  "spineColor": "",
  "spineInk": "",
  "spineAccent": "",
  "source": ""
}
```

All fields except id and title are optional (status defaults to finished). For historical editions, pages and exact dates are omitted when unknown. Optional `cover` may point to an approved local image under `/assets/` or a verified HTTPS image. `coverSource` links to the source publication or catalog; covers are reference editions and not necessarily the edition read. The shelf spines and fallback typographic covers are original decorative designs. Optional `spineColor`, `spineInk`, and `spineAccent` are hex colors derived from the reference cover; they approximate its palette, not its actual spine. Use sufficiently contrasting colors for readable type. External images load only on selection and fall back gracefully if unavailable. The site is public: include only notes and progress intended for public reading. Keep personal/private notes outside this repository. Update `total` with the number of entries when adding or removing books.

Both Korean and English Books pages read the same data. Search by title or author, navigate to a year, or pull a book out of its shelf row to view details; click again or press Escape to return it.

Optional public owner notes appear in the selected book's detail and are marked on its cover. Use `note_ko` / `note_en` for localized reflections (`note` is the backward-compatible fallback) and `quote` / `quoteSource` for a brief cited excerpt. `finishedOn` is the ISO completion date. Only include excerpts and reflections intended for public reading; do not upload full scanned pages or private notes by default.
