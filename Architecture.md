# Architecture
```
src/
├── pages/           ← NEW SCREENS GO HERE (this is where you'll work most)
│   ├── Dashboard.tsx
│   ├── Inventory.tsx
│   ├── Sales.tsx
│   ├── Products.tsx
│   ├── Providers.tsx
│   ├── Stock.tsx
│   ├── Login.tsx
│   └── NotFound.tsx
│
├── components/      ← REUSABLE PIECES (buttons, cards, etc.)
│   ├── AppLayout.tsx    ← Main layout with sidebar
│   ├── NavLink.tsx      ← Navigation links
│   └── ui/              ← Pre-built shadcn components (don't touch these much)
│       ├── button.tsx
│       ├── card.tsx
│       └── ... (40+ files)
│
├── contexts/        ← GLOBAL STATE (like login/user data)
│   └── AuthContext.tsx   ← Handles user authentication
│
├── hooks/           ← CUSTOM REUSABLE LOGIC
│   ├── use-mobile.tsx    ← Detects if user is on mobile
│   └── use-toast.ts      ← Shows popup notifications
│
├── lib/             ← UTILITIES
│   └── utils.ts          ← Helper functions (like combining CSS classes)
│
├── App.tsx          ← MAIN APP (routes configuration)
├── main.tsx         ← ENTRY POINT (don't touch much)
└── index.css        ← GLOBAL STYLES (Tailwind imports)
```
