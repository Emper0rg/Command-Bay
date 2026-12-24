# COMMAND Bay — Personal Tracker & Journal Blueprint

> Public, multi-user personal planner, progress tracker, and daily journal PWA designed for Laptop (`>= 1200px`), iPad (`700–1199px`), and Phone (`< 700px`, Nothing 4a).

---

## 1. Concept

One clean, dark-glass command bay that opens on **Home** (Today overview), keeps every section one tap away, syncs across laptop, iPad, and phone (including offline), and archives completed items rather than losing them. Built as a **public multi-user site** where anyone can sign in with **Email + OTP** or **Phone + OTP** and manage their own private workspace.

---

## 2. How It Works (Core Rules)

1. **Adding (`+ Add`)**: One global `+ Add` button opens a unified creator where you choose **Task**, **Goal**, **To-buy**, or **Skill**, showing only the fields relevant to that type.
2. **Tasks**:
   - Ticking a task moves it to **Archive** (`status = 'done'`, `completedAt = now`) and automatically includes it in today's Journal completed list.
   - **Repeating chores** (`repeat`: `daily | weekly | monthly`) automatically advance `dueAt` to the next scheduled occurrence when ticked (while also logging a completion record for today's Journal and weekly activity).
   - Unfinished tasks past `dueAt` turn **red (`#FF3B3B`)** with an `overdue` indicator.
3. **Goals & Skills**:
   - Both contain ordered **milestones / steps** (`steps[]`).
   - Progress percentage (`0–100%`) updates automatically as you tick off milestones or steps.
   - When all steps are completed (or manually marked complete), the goal/skill can be archived or reviewed.
4. **To-buy (Wishlist)**:
   - Each item has a target `price` and `savedAmount`.
   - You can log incremental savings (`+ Save` / edit saved amount), updating the **To-buy saved** ring and **Total still to buy** calculation.
   - Marking an item **Bought** sets `status = 'bought'` and moves it to **Archive**.
5. **Journal**:
   - One **autosaved** entry per calendar day (`yyyy-mm-dd`).
   - Displays a mood selector, freeform reflection notes, tags, and an automatic live list of tasks/chores/items completed on that date, plus a timeline of past days.
6. **Sync & Offline**:
   - Local-first IndexedDB cache + mutation queue works seamlessly offline on all three devices and catches up automatically when connectivity returns.

---

## 3. Site Map & User Customization

Every user gets clean starter categories (with an option in Settings to rename, add, or remove custom subgroups such as business ventures, study subjects, or hobbies):

| View / Section | Purpose | Key Fields |
|---|---|---|
| **Home** | Command bay dashboard: 4 progress rings, `THIS WEEK` dot-matrix activity, Today/Overdue tasks, Goals, Skills & Hobbies, To-buy summary | Auto-computed from user items |
| **Tasks** | Chores, To-do / Education, and Business/Work subgroups (filter pills) | `title`, `subgroup`, `dueAt`, `repeat`, `priority`, `status` |
| **Goals** | Long-term goals with `Why` statement and milestone checklist | `title`, `why`, `targetDate`, `steps[]`, `progress` |
| **To-buy** | Items to purchase (`All`, `Need`, `Want`, `Bought` filters) + savings progress | `title`, `price`, `savedAmount`, `priority`, `link`, `tier` |
| **Skills** | Skills & Hobbies cards with projects and step checklists | `title`, `subgroup`, `steps[]`, `nextStep`, `progress` |
| **Journal** | Daily autosaved entry + timeline + auto-populated daily completions | `date`, `text`, `mood`, `tags[]`, `completedItems[]` |
| **Archive** | Completed tasks, bought items, and dropped items with restore/delete | `completedAt`, `type`, `subgroup` |

---

## 4. Visual System (NORVEX Palette + Glassmorphism + Chrome)

Combines the **Glass** responsive layouts (`COMMAND Bay`, halftone dot backdrop, SVG rings, dot-matrix progress bars) with the **NORVEX** color palette and liquid-chrome accents:

| Token | Value | Role |
|---|---|---|
| Neural Black | `#010101` | Base canvas + radial halftone dot backdrop |
| Deep Signal | `#162329` | Frosted glass surface (`rgba(22, 35, 41, 0.56)` + `blur(16px)`) |
| Cryo Slate | `#3D616D` | Active rings, accent gradients, secondary highlights |
| Neural Mist | `#8FA8AD` | Muted labels, timestamps, chrome borders (`rgba(143, 168, 173, 0.25)`) |
| Synapse White | `#DBEAE5` | Primary typography, active pills, dot-matrix fills |
| Chrome Specular | `linear-gradient(135deg, #DBEAE5 0%, #8FA8AD 45%, #3D616D 100%)` | Liquid-chrome borders, `+ Add` / badge accents, SVG ring pointers |
| Alert Red | `#FF3B3B` | Overdue tasks & critical alerts |

### Typography
- **Display / Telemetry**: `Doto` (`900`) — `COMMAND`, dates, section headers, percentages, `THIS WEEK`
- **Editorial Serif**: `Instrument Serif` (`italic`) — *Bay*, daily quote, journal dates
- **Body / UI**: `Inter` (`500`, `700`) — task rows, forms, buttons, notes

### Responsive Breakpoints
- **Laptop (`>= 1200px`)**: Top header with brand + pill nav (`Home`, `Tasks`, `Goals`, `To-buy`, `Skills`, `Journal`, `Archive`, `+ Add`), top row (4 SVG rings + `THIS WEEK` dot-matrix), 3-column bento body (`TASKS`, `GOALS` + `SKILLS & HOBBIES`, `TO-BUY`).
- **iPad (`700–1199px`)**: Compact top header (`Journal`, `+ Add`), full-width 4-ring card, `THIS WEEK` card, 2-column middle (`TASKS` | `GOALS` + `SKILLS & HOBBIES`), full-width `TO-BUY`, bottom pill nav (`Home`, `Tasks`, `Goals`, `To-buy`, `Skills`, `Archive`).
- **Phone (`< 700px`)**: Single-column vertical stack, 72px compact rings, `THIS WEEK` dot-matrix, horizontal section switcher pills (`Tasks`, `Goals`, `To-buy`, `Skills`), active section card, fixed 5-tab bottom bar (`Home`, `Journal`, `+ Add`, `Archive`, `More`).

---

## 5. Tech Stack & Multi-User Architecture

- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS + `vite-plugin-pwa` (installable PWA on Laptop, iPad, Nothing 4a).
- **Auth (Public Multi-User)**: Supabase Auth supporting **Email OTP** and **Phone Number OTP**, keeping a persistent session across devices.
- **Database & Security**: Supabase Postgres with Row-Level Security (`user_id = auth.uid()`).
- **Offline Sync**: IndexedDB local store + outbox mutation queue that syncs with Supabase on reconnect and browser focus.
- **Backup**: One-click **Export JSON** download of all personal items, sections, and journal entries.

---

## 6. Data Model

### `user_sections` (customizable subgroups per user)
```ts
{
  id: string;
  user_id: string;
  kind: 'chore' | 'todo' | 'business' | 'education' | 'hobby';
  name: string;        // e.g. "VLK Car Care", "DBMS", "Automobiles", or user's own
  sort_order: number;
  created_at: string;
}
```

### `items` (unified table for Task, Goal, To-buy, Skill)
```ts
{
  id: string;
  user_id: string;
  kind: 'task' | 'goal' | 'to_buy' | 'skill';
  category: string;    // e.g. 'chore' | 'todo' | 'business' | 'education' | 'hobby'
  subgroup: string | null;
  title: string;
  notes: string;
  why?: string;        // goals
  status: 'todo' | 'doing' | 'done' | 'bought' | 'dropped';
  priority: 'low' | 'medium' | 'high';
  due_at: string | null;
  repeat: 'none' | 'daily' | 'weekly' | 'monthly';
  steps: { id: string; title: string; done: boolean }[]; // goals & skills
  price: number | null;        // to_buy
  saved_amount: number | null; // to_buy
  tier: 'need' | 'want' | null;// to_buy
  link: string | null;         // to_buy
  tags: string[];
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}
```

### `completion_logs` (powers `THIS WEEK` dot-matrix & Journal completed list)
```ts
{
  id: string;
  user_id: string;
  item_id: string;
  item_title: string;
  item_kind: 'task' | 'goal' | 'to_buy' | 'skill';
  completed_date: string; // YYYY-MM-DD
  completed_at: string;
}
```

### `journal_entries` (one autosaved entry per user per day)
```ts
{
  id: string;
  user_id: string;
  entry_date: string; // YYYY-MM-DD (unique per user_id)
  text: string;
  mood: 1 | 2 | 3 | 4 | 5 | null;
  tags: string[];
  updated_at: string;
}
```

---

## 7. Build Phases

1. **Phase 1 — Shell & Core Rules (Offline-first Local Store)**: Responsive Laptop / iPad / Phone UI with NORVEX glassmorphism + chrome styling, bundled fonts, `+ Add`, Task completion/repeat/overdue, Goal & Skill step progress, To-buy savings & Bought archive, Journal autosave, Archive, and JSON export.
2. **Phase 2 — Public Auth & Supabase Sync**: Dedicated Supabase project, schema + RLS policies, Email OTP & Phone OTP sign-in, and IndexedDB-to-Supabase offline sync queue.
3. **Phase 3 — PWA & Verification**: Service worker installability, daily quote, responsive checks at `1280×800`, `820×1180`, and `412×915`, and deployment.
