# Employee Dashboard (React + Vite)

A React dashboard that loads employee data from a public API and demonstrates the component lifecycle and the `useEffect` Hook.

## Features

- Fetches user data from [JSONPlaceholder](https://jsonplaceholder.typicode.com/users) on mount
- Loading indicator and API error message with retry
- Search by name, username or email
- Filter by company
- Refresh button with "last refreshed" time
- Live dashboard clock (timer)
- Window resize and keyboard (`/` to focus search) event listeners
- Cleanup of timers, event listeners and in-flight requests on unmount
- No unnecessary API requests (filtering is done in render, not in effects)

## Concepts Covered

`useEffect`, dependency arrays, cleanup functions, `AbortController`, derived state with `useMemo`, avoiding infinite loops and stale closures

## Getting Started

```bash
npm install
npm run dev
```

Open http://localhost:5173

## Tech Stack

React, Vite, JavaScript