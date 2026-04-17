# Weather Application

A modern, responsive weather forecasting web application built with **Next.js** and **React**. Search for any city worldwide and get real-time weather conditions along with multi-day forecasts (3, 5, or 14 days ahead). The application features intelligent caching, robust error handling, and seamless offline support.

---

## Project Overview

**Weather Application** is a full-stack web application designed to provide accurate, up-to-date weather information with minimal latency. The app leverages the **Open-Meteo API**—a free, open-source weather data provider—to deliver current conditions, wind speeds, and extended forecasts without requiring API keys or authentication.

### Core Value Proposition

- **Zero Authentication Required**: Access weather data without managing API keys
- **Client-Side Caching**: Fast, repeated searches with intelligent cache invalidation
- **Offline Fallback**: Display cached weather data when the network is unavailable
- **Multi-Day Forecasts**: Flexible forecast duration (3, 5, or 14 days)
- **Responsive Design**: Optimized for desktop and mobile devices using Tailwind CSS
- **Type-Safe Development**: Full TypeScript support with strict type checking

---

## Installation Instructions

### Prerequisites

Ensure you have the following installed:

- **Node.js** (v18.0 or higher)
- **pnpm** (v8.0 or higher) — [Installation Guide](https://pnpm.io/installation)

### Step 1: Clone the Repository

Choose your preferred cloning method and navigate into the directory:

**HTTPS** (Standard)
```bash
git clone https://github.com/JairGino/codex-weather-lab.git
cd codex-weather-lab
```

**SSH**
```bash
git clone git@github.com:JairGino/codex-weather-lab.git
cd codex-weather-lab
```

**GitHub CLI**
```bash 
gh repo clone JairGino/codex-weather-lab
cd codex-weather-lab
```

### Step 2: Install Dependencies

Using **pnpm** (recommended):

```bash
pnpm install
```

Alternatively, with npm or yarn:

```bash
npm install
# or
yarn install
```

### Step 3: Verify Installation

Confirm that all dependencies are installed correctly:

```bash
pnpm list
```

### Step 4: Environment Configuration

This project does **not** require environment variables. The Open-Meteo API is publicly accessible with no authentication needed.

---

## Usage Guide

### Development Mode

Start the development server with hot-reload enabled:

```bash
pnpm dev
```

The application will be available at:

```
http://localhost:3000
```

### Production Build

Create an optimized production build:

```bash
pnpm build
```

Start the production server:

```bash
pnpm start
```

### Running Tests

Execute the complete test suite:

```bash
pnpm test
```

Watch mode for continuous testing during development:

```bash
pnpm test:watch
```

### Linting Code

Check code quality and compliance with ESLint rules:

```bash
pnpm lint
```

### User Interface Walkthrough

1. **City Input Field**: Enter a city name (e.g., "New York", "London", "Tokyo")
2. **City Search Suggestions**: As you type, matching cities appear in a dropdown list
3. **Forecast Duration Selector**: Choose between 3, 5, or 14-day forecasts
4. **Submit Button**: Click to fetch weather data for the selected city
5. **Weather Display Panel**:
   - Current temperature (in Celsius)
   - Weather conditions (e.g., "Partly cloudy")
   - Wind speed (in km/h)
   - Daily forecast with high/low temperatures
   - Formatted dates with weekday information

---

## Key Features

- **🌍 Global City Search**: Autocomplete city lookup using the Open-Meteo Geocoding API
- **📊 Real-Time Weather Data**: Current temperature, conditions, and wind speed
- **📅 Extended Forecasts**: Choose between 3-day, 5-day, or 14-day forecasts
- **💾 Smart Client-Side Caching**: 
  - Search results cached for 24 hours
  - Weather data cached for 30 minutes
  - Automatic cache invalidation based on TTL
- **📱 Offline Support**: Display cached data when the network is unavailable
- **⚡ Request Debouncing**: Cancel outdated search requests when a new search begins
- **🎯 Comprehensive Error Handling**: User-friendly messages for network failures and invalid inputs
- **🧪 Full Test Coverage**: Unit tests for core functionality using Vitest and React Testing Library
- **♿ Accessible UI**: Semantic HTML and ARIA attributes for accessibility
- **🎨 Responsive Design**: Tailwind CSS for mobile-first styling

---

## Error Handling

The application implements robust error handling across multiple layers:

### Input Validation

- **Empty City Input**: Displays "Please enter a city name." when the search field is empty
- **Invalid City Name**: Returns "City not found. Please try again." if no matches are found in the geocoding API

### Network Errors

- **Service Unavailability (5xx)**: Shows "Weather service is currently unavailable. Please try again later."
- **Rate Limiting (429)**: Displays "Muitas solicitações. Tente novamente em alguns minutos" (Too many requests. Please try again in a few minutes.)
- **Aborted Requests**: Gracefully cancels in-flight requests when a user initiates a new search

### Data Validation

- **Missing Temperature Data**: Throws "Dados meteorológicos indisponíveis" (Weather data unavailable) if the API response lacks required forecast fields
- **Corrupted Cache**: Automatically removes corrupted cache entries and retries the API request
- **Incomplete Forecast Data**: Validates that all required daily forecast arrays contain the requested number of days

### Offline Fallback

- **Search Cache Fallback**: If the city search API fails, displays previously cached search results with the message: "Showing saved city matches because the latest search is unavailable."
- **Weather Cache Fallback**: If the forecast API fails, displays previously cached weather with: "Showing saved weather data because the latest update is unavailable."

---

## API Documentation

### Open-Meteo Geocoding API

**Purpose**: Search for cities and retrieve latitude/longitude coordinates.

**Endpoint**: `https://geocoding-api.open-meteo.com/v1/search`

**Official Documentation**: [Open-Meteo Geocoding API Docs](https://open-meteo.com/en/docs/geocoding-api#api_documentation)

**Request Parameters**:

| Parameter | Type   | Description                   | Required |
|-----------|--------|-------------------------------|----------|
| `name`    | string | City name (user input)        | ✓        |
| `count`   | number | Maximum results (default: 10) | ✗        |
| `language`| string | Response language (default: en)| ✗        |

**Example Request**:

```
https://geocoding-api.open-meteo.com/v1/search?name=London&count=10
```

**Response Format**:

```json
{
  "results": [
    {
      "id": 2643743,
      "name": "London",
      "latitude": 51.5085,
      "longitude": -0.1257,
      "country": "United Kingdom"
    }
  ]
}
```

### Open-Meteo Weather Forecast API

**Purpose**: Retrieve current weather and daily forecast data for a specific location.

**Endpoint**: `https://api.open-meteo.com/v1/forecast`

**Official Documentation**: [Open-Meteo Forecast API Docs](https://open-meteo.com/en/docs#api_documentation)

**Request Parameters**:

| Parameter              | Type   | Description                      | Required |
|------------------------|--------|----------------------------------|----------|
| `latitude`             | number | Location latitude                | ✓        |
| `longitude`            | number | Location longitude               | ✓        |
| `current_weather`      | bool   | Include current weather data     | ✓        |
| `daily`                | string | Comma-separated daily variables  | ✓        |
| `forecast_days`        | number | Number of forecast days (1-16)   | ✓        |
| `temperature_unit`     | string | Temperature unit (Celsius/Fahrenheit) | ✗ |

**Example Request**:

```
https://api.open-meteo.com/v1/forecast?latitude=51.5085&longitude=-0.1257&current_weather=true&daily=temperature_2m_max,temperature_2m_min&forecast_days=5
```

**Response Format**:

```json
{
  "current_weather": {
    "temperature": 12.5,
    "windspeed": 18.3,
    "weathercode": 2
  },
  "daily": {
    "time": ["2024-04-16", "2024-04-17", "2024-04-18", "2024-04-19", "2024-04-20"],
    "temperature_2m_max": [14.2, 16.1, 15.8, 17.3, 18.5],
    "temperature_2m_min": [8.3, 9.5, 9.2, 10.1, 11.2]
  }
}
```

### Weather Code Mapping (WMO Weather interpretation codes). The application maps these to human-readable descriptions:

| Code | Description               |
|------|---------------------------|
| 0    | Clear sky                |
| 2    | Partly cloudy            |
| 3    | Overcast                 |
| 61   | Light rain               |
| 71   | Light snow               |
| 95   | Thunderstorm             |

**Official Documentation**: [WMO Weather Interpretation Codes](https://open-meteo.com/en/docs#weather_variable_documentation)
| 71   | Light snow               |
| 95   | Thunderstorm             |

*(See the full mapping in [app/lib/fetch-weather.ts](app/lib/fetch-weather.ts))*

### Authentication

**No authentication is required.** The Open-Meteo API is free and open-source. However, note the following:

- **Rate Limits**: Fair-use rate limiting applies. Excessive requests (429 status) will be throttled.
- **Data Freshness**: Current weather updates every 15 minutes; forecasts update every 6 hours.

---

## Example Output

### Successful Search and Forecast Display

**Input**: User searches for "Paris" and selects "Paris, France" with a 5-day forecast.

**Output**:

```
┌─────────────────────────────────────────────────┐
│ Weather in Paris, France                        │
│                                                 │
│ Current Temperature: 15°C                       │
│ Conditions: Partly cloudy                       │
│ Wind Speed: 12.5 km/h                           │
│                                                 │
│ 5-Day Forecast:                                 │
│ ─────────────────────────────────────────────── │
│ Tue, Apr 16  │ High: 18°C  │ Low: 12°C         │
│ Wed, Apr 17  │ High: 20°C  │ Low: 13°C         │
│ Thu, Apr 18  │ High: 19°C  │ Low: 14°C         │
│ Fri, Apr 19  │ High: 21°C  │ Low: 15°C         │
│ Sat, Apr 20  │ High: 22°C  │ Low: 16°C         │
│                                                 │
└─────────────────────────────────────────────────┘
```

### Error Handling Example

**Input**: User enters an empty city name and clicks submit.

**Output**:

```
Error: Please enter a city name.
```

**Input**: User's internet connection drops while viewing cached weather.

**Output**:

```
⚠️ Showing saved weather data because the latest update is unavailable.

Weather in New York, United States
Current Temperature: 18°C
Conditions: Mostly clear
Wind Speed: 8.2 km/h
```

---

## Project Structure

```
weather/
├── app/
│   ├── globals.css           # Global styles
│   ├── layout.tsx            # Root layout component
│   ├── page.tsx              # Main application page
│   ├── page.test.tsx         # UI component tests
│   ├── lib/
│   │   ├── fetch-weather.ts  # API integration (geocoding & forecast)
│   │   ├── fetch-weather.test.ts
│   │   ├── weather-cache.ts  # Client-side caching logic
│   │   └── weather-cache.test.ts
│   └── types/
│       └── weather.ts        # TypeScript type definitions
├── public/                   # Static assets
├── package.json              # Dependencies & scripts
├── tsconfig.json             # TypeScript configuration
├── next.config.ts            # Next.js configuration
├── tailwind.config.mjs        # Tailwind CSS configuration
├── vitest.config.mjs         # Vitest configuration
├── vitest.setup.ts           # Vitest setup & globals
└── README.md                 # This file
```

---

## Technology Stack

- **Framework**: [Next.js 16](https://nextjs.org) with App Router
- **Frontend**: [React 19](https://react.dev)
- **Language**: [TypeScript 5](https://www.typescriptlang.org)
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com)
- **Testing**: [Vitest 4](https://vitest.dev) + [React Testing Library](https://testing-library.com/react)
- **Package Manager**: [pnpm](https://pnpm.io)
- **Linting**: [ESLint 9](https://eslint.org)

---

## Contributing

Contributions are welcome! To contribute:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -am 'Add new feature'`)
4. Push to the branch (`git push origin feature/your-feature`)
5. Open a Pull Request

Please ensure all tests pass and code adheres to ESLint rules before submitting.

---

## License

This project is licensed under the MIT License. See the LICENSE file for details.

---

## Support & Resources

- **Next.js Documentation**: https://nextjs.org/docs
- **React Documentation**: https://react.dev
- **Open-Meteo API**: https://open-meteo.com/en/docs
- **Tailwind CSS**: https://tailwindcss.com/docs
- **TypeScript Handbook**: https://www.typescriptlang.org/docs/

---

## Deployment

The application is ready for production deployment on [Vercel](https://vercel.com) (recommended for Next.js projects):

1. Push your code to a GitHub repository
2. Connect the repository to Vercel
3. Vercel will automatically detect the Next.js project and configure build settings
4. Deploy with a single click

For other hosting platforms, ensure Node.js v18+ is available and run:

```bash
pnpm build
pnpm start
```
