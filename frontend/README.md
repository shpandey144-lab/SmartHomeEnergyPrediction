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

- **Prediction studio** — smart sliders for time, weather and the 16 monitored
  circuit loads, with quick presets (weekday morning, weekend midday, evening
  peak, overnight). Sends all 30 features to `POST /api/predict/` and shows the
  estimated total household load in kW.
- **Model comparison** — R² bar chart, MAE/RMSE comparison chart and a sortable
  metrics table built from `GET /api/metrics/`.
- **Session history** — recent predictions persisted in `localStorage`.
- **Dark / light theme** — remembered across visits, no flash on load.
- **Responsive** — mobile-first layout with sticky navigation and adaptive
  charts/tables.
- **API health indicator** — header pill reflects backend reachability.

## API contract

`POST /api/predict/` accepts the 30 numeric features produced by the HomeC
dataset (missing keys fall back to their training defaults):

```http
POST /api/predict/
Content-Type: application/json

{
  "hour": 19,
  "day": 4,
  "day_of_week": 0,
  "month": 1,
  "temperature": 50.5,
  "humidity": 0.68,
  "windSpeed": 6,
  "pressure": 1017,
  "Furnace 2 [kW]": 0.15,
  "Well [kW]": 0.0,
  "Kitchen 14 [kW]": 0.0
}
```

```json
{
  "predicted_kw": 0.8421,
  "predicted_kwh": 0.8421,
  "target": "House overall [kW]",
  "model": "Random Forest"
}
```

```http
GET /api/features/
GET /api/metrics/
```

```json
{
  "metrics": [
    {
      "Model": "Random Forest",
      "MAE": 0.0998,
      "MSE": 0.0483,
      "RMSE": 0.2198,
      "R2 Score": 0.9565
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
