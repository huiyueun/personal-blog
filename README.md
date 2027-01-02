# huiyu.dev

A bilingual personal gallery and journal. No articles or projects are published in the initial skeleton.

## Content
- `_projects/`: project introductions and development history, with links or embeds when ready.
- `_research/`: publicly shareable research notes.
- `_essays/`: personal essays and reflections.
- `_layouts/gallery.html`: home layout for Korean and English.
- `/archive/` and `/en/archive/`: Archive landing page; Books, Films, and Running have dedicated pages.
- `_includes/archive-cards.html`: shared archive category cards; `_includes/archive-tabs.html`: child navigation.
- `/projects/` and `/en/projects/`: independent project index, newest first.
- `/journal/` and `/en/journal/`: newest-first journal index. Legacy essay index URLs remain accessible. The homepage shows the three latest entries.
- `_layouts/article.html`: Markdown article layout.
- `assets/style.css`: visual styling.

To add an entry, create a Markdown file in the relevant collection, using distinct file names for each language. Set front matter `title`, `lang: ko` or `lang: en`, `date`, and optional `description`, `image`, `image_alt`, `translation` (the other article's relative path). Only publish content explicitly intended for the public. The homepage indexes entries by language, newest first. Keep writing and navigation simple; reserve richer interaction for project pages.

Deployment: GitHub Pages, main branch root. Custom domain: huiyu.dev (configure Pages and registrar separately). Older GitHub Pages sites and Tistory remain independent.

Optional reader engagement: use a shared stable engagement_id in both translations; follow engagement-worker/README.md for the free Cloudflare backend and comment removal checklist. Share and RSS work without a backend. Do not put secrets in front matter or public files.
