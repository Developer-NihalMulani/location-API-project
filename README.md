# Wanderpin: Pinterest-style travel discovery

A beginner-friendly travel app built with plain HTML, CSS and JavaScript. It shows random places from around the world in a masonry grid, lets you save, like and comment on them, and shows nearby hotels and restaurants for every place.

## Folder structure

```
wanderpin/
├── index.html          Home page (random feed, search results, filters)
├── css/style.css       All styles, including the dark theme
├── js/app.js           All JavaScript, split into 8 commented sections
└── page/
    ├── detail.html     Place details, nearby places, comments
    ├── saved.html      Your saved places
    └── profile.html    Edit profile, API key, create and manage posts
```

## Setup (3 steps)

1. Subscribe to **Real-Time Tripadvisor Data** on RapidAPI (the free plan works): https://rapidapi.com/letscrape-6bRBa3QguO5/api/real-time-tripadvisor-data
2. Open `index.html` in a browser (double-click it, or use VS Code's Live Server).
3. Go to **Profile**, paste your RapidAPI key and press **Save profile**. Go back to Home.

The key is stored only in your browser (localStorage). Do not put it in code you publish.

## Features

| Feature | Where |
|---|---|
| Random, mixed location cards (Pinterest-style masonry) | Home, button "Shuffle" loads new cities |
| Search for cities, hotels, restaurants, attractions | Search bar in the header |
| Filters: category chips, minimum rating, sort | Home |
| Save button (bookmarks) | Every card, list on the Saved page |
| Create, read, update, delete posts | Profile (create, edit, delete); Home "Recent posts" (read) |
| Like | Every card and detail page |
| Comment (add, delete) | Detail page |
| Customise profile (name, bio, avatar) | Profile |
| Detail page with nearby hotels, restaurants, things to do | Click any card |
| Dark and light mode | Button in the header, remembers your choice |
| Loading skeletons and friendly errors with "Try again" | Everywhere data loads |

## API endpoints used

All are `GET` requests with the headers `x-rapidapi-key` and `x-rapidapi-host`.

| Endpoint | Used for |
|---|---|
| `location-search` | Search box, and finding a city's id |
| `attractions-search` | Home feed and "Things to do nearby" |
| `hotels-search` | Nearby hotels |
| `restaurants-search` | Nearby restaurants |
| `location-details` | Description, address, phone, photos |

"Nearby" works like this: the detail page gets the place's coordinates, loads hotels and restaurants of the same city, and sorts them by distance (kilometres, straight line).

## How the code is organised (`js/app.js`)

1. **Settings**: API host and the list of cities. Start here to customise.
2. **Helpers**: small tools such as `get`/`put` (localStorage) and `esc` (safe text).
3. **API**: one `api()` function that adds the key, handles errors and caches results for 24 hours.
4. **Cards**: `toCard()` and `cardHTML()` build the pin you see in the grid.
5. **Header and theme**: navigation bar and dark mode.
6. **Pages**: one function per page (`homePage`, `detailPage`, `savedPage`, `profilePage`).
7. **Events**: one click listener and one submit listener handle every button and form.
8. **Start**: draws the header and the right page.

## Good to know

- The free RapidAPI plan has a small monthly quota. Results are cached for 24 hours, so reopening a place costs nothing.
- Posts, likes, saves and comments are stored in your browser, not on a server. Clearing browser data removes them.
- Endpoint names and the API host come from the provider's documentation. If a call returns "not found", compare the path and host with the RapidAPI endpoint page and edit `API_HOST` or the path in `app.js`.

## Troubleshooting

| Message | Fix |
|---|---|
| "Add your RapidAPI key..." | Save your key on the Profile page |
| "RapidAPI rejected your key" | Check the key and that you subscribed to this API |
| "Too many requests" | Wait a minute, or upgrade your plan |
| Empty or odd results | Open the browser console (F12) and compare the response with `toCard()` |


URL :- https://drive.google.com/file/d/1e6sjnsYfuHUmd_qqETJkgR_e3KnKZ4TX/view?usp=sharing
