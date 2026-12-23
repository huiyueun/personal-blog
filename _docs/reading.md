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
  "cover": "",
  "source": ""
}
```

All fields except id and title are optional (status defaults to finished). For historical editions, pages and exact dates are omitted when unknown. Optional `cover` may point to an approved local image under `/assets/` or a verified HTTPS image. The colored spines and typographic cover cards are original decorative designs, not actual book jackets. The site is public: include only notes and progress intended for public reading. Keep personal/private notes outside this repository. Update `total` with the number of entries when adding or removing books.

Both Korean and English Books pages read the same data. Search by title or author, navigate to a year, or open a book to view details.
