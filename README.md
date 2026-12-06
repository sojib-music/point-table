# Professional Esports Points Table Maker

A high-performance tournament standings engine and points table maker with Multi-AI OCR screenshot scanning, Canva-like visual design editing, deterministic backend score computation, and Neon PostgreSQL database rotation.

Inspired by competitive broadcast standards (e.g., [Triple Strike Esports](https://triplestrikeesportspointtabil.xyz)).

---

## 🚀 Key Features

- **Multi-AI Screenshot Scanner**: Extract end-game rankings and kills using free-tier vision models (Google Gemini 1.5 Flash, Groq Vision, OpenRouter) with automatic fallback and manual referee verification.
- **Backend Scoring Engine**: Deterministic calculation following:
  $$\text{Total Points} = \text{Placement Points} + \text{Kill Points} + \text{Bonus} - \text{Penalty}$$
- **Canva-like Visual Design Editor**: Real-time canvas with drag-and-drop text placeholders, shapes, team emblems, and layer masks.
- **HD Standings Exporter**: Direct client-side rendering to HD PNG, JPG, and vectorized PDF.
- **Neon PostgreSQL Multi-Database Rotation**: Shard-level zero-downtime write rotation with unified application reads.
- **Super Admin Governance**: Role-based access control (`USER`, `ADMIN`, `SUPER_ADMIN`), API connection testing, and full JSON system backup/restore.

---

## 📁 10-File Architecture

```text
.
├── package.json          # Unified scripts & stable dependencies
├── index.html            # Dark-theme viewport with Google Fonts
├── src/
│   ├── main.jsx          # React 18 bootstrap
│   ├── App.jsx           # Complete UI, State Engine, Canva Canvas & Calculator
│   └── styles.css        # Responsive dark purple esports styling
├── server/
│   ├── index.mjs         # Express API, DB Shard Router & Static Server
│   └── aiEngine.mjs      # Central Multi-AI Provider Registry & Vision OCR
├── prisma/
│   └── schema.prisma     # Neon PostgreSQL schema with shard indexing
├── render.yaml           # Infrastructure as Code deployment blueprint
└── README.md             # Architecture documentation & setup guide
