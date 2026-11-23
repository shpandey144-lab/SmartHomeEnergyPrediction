# EcoPredict — Frontend Dashboard

Responsive React dashboard for the **Smart Home Energy Consumption Prediction**
machine learning project. It talks to the Django API in the parent directory.

## Stack

- **React 19** + **Vite**
- **Tailwind CSS v4** (`@tailwindcss/vite`, CSS-first theme in `src/index.css`)
- **Recharts** for model comparison charts (lazy-loaded)
- **lucide-react** for icons

## Getting started

```bash
npm install
npm run dev
```

The app runs at <http://localhost:5173>. The Django backend must be running at
<http://127.0.0.1:8000>:

```bash
# from the repository root
venv\Scripts\activate
python manage.py runserver 8000
```

## Environment

`frontend/.env`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api
```

Vite only exposes variables prefixed with `VITE_`.

## Features

- **Prediction studio** — appliance, season, outdoor temperature, household
  size, hour, month and weekday inputs with live validation, loading and error
  states. Sends `POST /api/predict/` and shows the estimated kWh (plus Wh).
- **Model comparison** — R² bar chart, MAE/RMSE comparison chart and a sortable
  metrics table built from `GET /api/metrics/`.
- **Session history** — recent predictions persisted in `localStorage`.
- **Dark / light theme** — remembered across visits, no flash on load.
- **Responsive** — mobile-first layout with sticky navigation and adaptive
  charts/tables.
- **API health indicator** — header pill reflects backend reachability.

## API contract

```http
POST /api/predict/
Content-Type: application/json

{
  "appliance_type": "Fridge",
  "temperature": 24.5,
  "season": "Summer",
  "household_size": 3,
  "hour": 14,
  "month": 6,
  "day_of_week": 2
}
```

```json
{ "predicted_kwh": 0.2994 }
```

```http
GET /api/metrics/
```

```json
{
  "metrics": [
    {
      "Model": "Polynomial Regression (deg=2)",
      "MAE": 0.476,
      "MSE": 0.341,
      "RMSE": 0.5839,
      "R2 Score": 0.7576
    }
  ]
}
```

## Scripts

| Command           | Description                     |
| ----------------- | ------------------------------- |
| `npm run dev`     | Start the Vite dev server       |
| `npm run build`   | Production build to `dist/`     |
| `npm run preview` | Preview the production build    |
| `npm run lint`    | Run Oxlint                      |

## Project structure

```
src/
├── components/   # Layout, prediction form/result, charts, table, history
├── hooks/        # Theme, metrics fetching, prediction history
├── lib/          # API client, constants, formatters
├── App.jsx       # Page composition and prediction flow
└── index.css     # Tailwind import, theme tokens, custom styles
```
