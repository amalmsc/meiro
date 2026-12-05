# Meiro remote UI

Phone UI for the desktop remote hub. Built with **Vite + TypeScript + Tailwind** (no SPA framework).

```sh
cd remote
npm install
npm run build   # writes to ../internal/remote/embed (go:embed)
npm run dev     # proxies /api to http://127.0.0.1:8765
```

Commit the `embed/` output when you change the frontend so CI does not need Node.