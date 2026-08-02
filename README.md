# Timer App

A fun little timer app built with Next.js 13+, Tailwind CSS, and minimalist UI—perfect for Pomodoro sessions and quick countdowns.

---

## What's Inside
- **Next.js 13+ App Router** – Keeping things fresh with the latest routing.
- **Tailwind CSS** – Styling made easy (and pretty).
- **Custom UI Components** – Buttons, dropdowns, progress rings… you name it.
- **Sound Alerts** – Get a friendly *ding!* when your timer is up.
- **Charts** – Quick glance at your timing stats.

---

## Tech Stack
- [Next.js 13+](https://nextjs.org/)
- [React 18](https://react.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- TypeScript for type safety
- PNPM for package management

---

## Getting Started

1. **Clone the repo**
   ```bash
   git clone https://github.com/lwhsd/pomod.git
   cd pomod
   ```

2. **Install dependencies**
   ```bash
   pnpm install
   ```
   *(You can use `npm` or `yarn` too, but we’re pnpm fans here.)*

3. **Run the dev server**
   ```bash
   pnpm dev
   ```

4. **Open it up**
   Go to [http://localhost:3000](http://localhost:3000) and see it in action.

---

## Project Structure
```
src/
  app/
    page.tsx         # Main page
    layout.tsx       # App layout
    styles/          # Global & animations CSS
    lib/             # Data & helper functions
    ui/              # Reusable UI components
public/              # Static assets & sounds
```

---

## Configuration
- Environment variables (if needed) should go in `.env.local` (check `.env.example` if available).
- Tailwind config is in `tailwind.config.ts`.
- Next.js settings live in `next.config.ts`.

---

## Ideas for Future
- Dark mode (because why not?)
- Multiple timer presets
- Sync timers between devices

---

## Credits
Made with caffeine, TypeScript, and way too much fiddling with CSS animations.

---
