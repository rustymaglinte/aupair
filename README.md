# Au Pair Central

A site that connects au pairs with host families. Live at https://rustymaglinte.com/aupaircentral/.

This is currently a front-end only React app. Sign-in and sign-up forms validate input, but no accounts are created until a backend is connected.

## Stack

- React 18 + Vite 4
- React Router 7 (`basename` is taken from `base` in `vite.config.js`)
  - Pinned to exactly `7.18.6`: it is the newest release that still supports React 18 (7.18.7+ requires React 19). Lift the pin when upgrading to React 19.
- React Bootstrap 5 for UI, Font Awesome SVG icons

## Development

```bash
npm install
npm run dev      # http://localhost:5173/aupaircentral/
npm run lint
npm run build    # outputs to dist/
npm run preview
```

## Deployment

The app is built to be served from `/aupaircentral/`. To host it under a different path, change `base` in `vite.config.js`; routes pick it up automatically.

Because it uses browser routing, the server must serve `index.html` for any path under `/aupaircentral/` so deep links like `/aupaircentral/login` work on refresh.

## Structure

```
src/
  App.jsx              routes
  components/
    Layout.jsx         navbar + page + footer, used by every route
    Navigation.jsx     fixed top navbar (offcanvas menu on mobile)
    Landing.jsx        home page: hero (Home.jsx) + MissionAndVision.jsx
    Login.jsx, Register.jsx, Auth.css
    Footer.jsx         contact info; set URLs in SOCIAL_LINKS to show social icons
    NotFound.jsx       404 page
  utils/validation.js  form validation rules and role definitions
```
