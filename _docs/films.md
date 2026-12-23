# Film archive

The source is `_data/films.json`. The initial film records use the owner's saved Watcha Pedia export of 833 rated films, plus 12 later ratings checked against the owner's public ratings list on 2026-12-23. `order` represents the original list order (recently added first), not a confirmed watch date. Do not infer date from film release year or list position. The 845 records share one dataset across Korean and English pages.

Each film contains id, title, rating (0.5–5), order, and a source link to its Watcha Pedia film page. The optional `watchedOn` field uses ISO YYYY-MM-DD, only when a confirmed watch date is available; `poster` and `posterSource` contain verified public reference poster and source URLs. No private review text is included. Do not publish any credentials or private API keys. New entries can be appended with a date and sorted order; preserve unchanged records and update the metadata when importing.

The UI initially shows 28 films and loads more on demand, with search, rating filter, sort and an optional watch-year filter when dated entries exist. Lazy images use a typographic fallback when a poster is unavailable. Linked reference posters are not owned by this blog.
