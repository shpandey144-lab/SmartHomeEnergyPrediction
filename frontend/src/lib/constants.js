export const APPLIANCES = [
  'Air Conditioning',
  'Computer',
  'Dishwasher',
  'Fridge',
  'Heater',
  'Lights',
  'Microwave',
  'Oven',
  'TV',
  'Washing Machine',
]

export const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter']

export const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
]

// The API expects 0 = Monday … 6 = Sunday.
export const DAYS = [
  { value: 0, label: 'Monday' },
  { value: 1, label: 'Tuesday' },
  { value: 2, label: 'Wednesday' },
  { value: 3, label: 'Thursday' },
  { value: 4, label: 'Friday' },
  { value: 5, label: 'Saturday' },
  { value: 6, label: 'Sunday' },
]

export const SEASON_BY_MONTH = {
  1: 'Winter',
  2: 'Winter',
  3: 'Spring',
  4: 'Spring',
  5: 'Spring',
  6: 'Summer',
  7: 'Summer',
  8: 'Summer',
  9: 'Fall',
  10: 'Fall',
  11: 'Fall',
  12: 'Winter',
}

export const DEFAULT_FORM = {
  appliance_type: 'Fridge',
  temperature: 24.5,
  season: 'Summer',
  household_size: 3,
  hour: 14,
  month: 6,
  day_of_week: 2,
}

export const MODEL_SHORT_NAMES = {
  'Linear Regression': 'Linear',
  'Polynomial Regression (deg=2)': 'Polynomial (2)',
  'Decision Tree Regression': 'Decision Tree',
  'Random Forest Regression': 'Random Forest',
}
