import type {
  CityOption,
  DailyForecast,
  ForecastDays,
  WeatherData,
} from "../types/weather";

const SERVICE_UNAVAILABLE_MESSAGE =
  "Weather service is currently unavailable. Please try again later.";
const CITY_NOT_FOUND_MESSAGE = "City not found. Please try again.";
const EMPTY_CITY_MESSAGE = "Please enter a city name.";
const TOO_MANY_REQUESTS_MESSAGE =
  "Muitas solicita\u00E7\u00F5es. Tente novamente em alguns minutos";
const WEATHER_DATA_UNAVAILABLE_MESSAGE =
  "Dados meteorol\u00F3gicos indispon\u00EDveis";

const WEATHER_CODE_LABELS: Record<number, string> = {
  0: "Clear sky",
  1: "Mostly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Foggy",
  48: "Rime fog",
  51: "Light drizzle",
  53: "Moderate drizzle",
  55: "Dense drizzle",
  56: "Light freezing drizzle",
  57: "Dense freezing drizzle",
  61: "Light rain",
  63: "Moderate rain",
  65: "Heavy rain",
  66: "Light freezing rain",
  67: "Heavy freezing rain",
  71: "Light snow",
  73: "Moderate snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Light rain showers",
  81: "Moderate rain showers",
  82: "Heavy rain showers",
  85: "Light snow showers",
  86: "Heavy snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm with light hail",
  99: "Thunderstorm with heavy hail",
};

type GeocodingResult = {
  country?: string;
  id?: number;
  latitude: number;
  longitude: number;
  name: string;
};

type GeocodingResponse = {
  results?: GeocodingResult[];
};

type ForecastResponse = {
  current_weather?: {
    temperature: number;
    weathercode: number;
    windspeed: number;
  };
  daily?: {
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    time?: string[];
  };
};

/**
 * Converts an Open-Meteo weather code into a human-readable label for display.
 *
 * @param code - Numeric weather code returned by the Open-Meteo API.
 * @returns A descriptive weather label. Falls back to a generic message for unknown codes.
 *
 * @example
 * ```ts
 * const description = getWeatherDescription(2);
 * console.log(description); // "Partly cloudy"
 * ```
 */
export function getWeatherDescription(code: number): string {
  return WEATHER_CODE_LABELS[code] ?? "Current conditions unavailable";
}

function getApiErrorMessage(response: Response): string {
  if (response.status === 429) {
    return TOO_MANY_REQUESTS_MESSAGE;
  }

  return SERVICE_UNAVAILABLE_MESSAGE;
}

function mapCityOption(result: GeocodingResult): CityOption {
  return {
    country: result.country,
    id: String(
      result.id ?? `${result.name}-${result.latitude}-${result.longitude}`
    ),
    latitude: result.latitude,
    longitude: result.longitude,
    name: result.name,
  };
}

function parseDailyForecast(
  daily: ForecastResponse["daily"],
  forecastDays: ForecastDays
): DailyForecast[] {
  if (
    !daily ||
    !Array.isArray(daily.time) ||
    !Array.isArray(daily.temperature_2m_max) ||
    !Array.isArray(daily.temperature_2m_min) ||
    daily.time.length < forecastDays ||
    daily.temperature_2m_max.length < forecastDays ||
    daily.temperature_2m_min.length < forecastDays
  ) {
    throw new Error(WEATHER_DATA_UNAVAILABLE_MESSAGE);
  }

  return daily.time.slice(0, forecastDays).map((date, index) => {
    const maxTemperature = daily.temperature_2m_max?.[index];
    const minTemperature = daily.temperature_2m_min?.[index];

    if (
      typeof date !== "string" ||
      typeof maxTemperature !== "number" ||
      typeof minTemperature !== "number"
    ) {
      throw new Error(WEATHER_DATA_UNAVAILABLE_MESSAGE);
    }

    return {
      date,
      maxTemperature,
      minTemperature,
    };
  });
}

/**
 * Searches the Open-Meteo geocoding API for city matches based on free-form user input.
 *
 * @param city - The raw city name entered by the user. Leading and trailing whitespace is trimmed.
 * @param signal - Optional abort signal used to cancel an in-flight request when a newer search starts.
 * @returns A promise that resolves to one or more normalized city options that can be shown in the UI.
 *
 * @example
 * ```ts
 * const controller = new AbortController();
 * const matches = await searchCities("Paris", controller.signal);
 *
 * if (matches.length > 1) {
 *   console.log(matches.map((city) => city.name));
 * }
 * ```
 */
export async function searchCities(
  city: string,
  signal?: AbortSignal
): Promise<CityOption[]> {
  const trimmedCity = city.trim();

  if (!trimmedCity) {
    throw new Error(EMPTY_CITY_MESSAGE);
  }

  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.append("name", trimmedCity);

  const geoRes = await fetch(url.toString(), { signal });

  if (!geoRes.ok) {
    throw new Error(getApiErrorMessage(geoRes));
  }

  const geoData = (await geoRes.json()) as GeocodingResponse;

  if (!geoData.results || geoData.results.length === 0) {
    throw new Error(CITY_NOT_FOUND_MESSAGE);
  }

  return geoData.results.map(mapCityOption);
}

/**
 * Fetches the current weather and daily forecast for a selected city option.
 *
 * @param city - The normalized city option containing the coordinates required by the weather API.
 * @param forecastDays - Number of forecast days to retrieve. Supported values are 3, 5, and 14.
 * @param signal - Optional abort signal used to cancel an outdated weather request.
 * @returns A promise that resolves to the weather payload rendered by the page.
 *
 * @example
 * ```ts
 * const weather = await fetchWeatherForCity(
 *   {
 *     id: "paris-fr",
 *     name: "Paris",
 *     country: "FR",
 *     latitude: 48.8566,
 *     longitude: 2.3522,
 *   },
 *   5
 * );
 *
 * console.log(weather.dailyForecast[0]?.maxTemperature);
 * ```
 */
export async function fetchWeatherForCity(
  city: CityOption,
  forecastDays: ForecastDays,
  signal?: AbortSignal
): Promise<WeatherData> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.append("latitude", city.latitude.toString());
  url.searchParams.append("longitude", city.longitude.toString());
  url.searchParams.append("current_weather", "true");
  url.searchParams.append("daily", "temperature_2m_max,temperature_2m_min");
  url.searchParams.append("forecast_days", forecastDays.toString());
  url.searchParams.append("timezone", "auto");

  const weatherRes = await fetch(url.toString(), { signal });

  if (!weatherRes.ok) {
    throw new Error(getApiErrorMessage(weatherRes));
  }

  const weatherData = (await weatherRes.json()) as ForecastResponse;

  if (
    !weatherData.current_weather ||
    typeof weatherData.current_weather.temperature !== "number" ||
    typeof weatherData.current_weather.weathercode !== "number" ||
    typeof weatherData.current_weather.windspeed !== "number"
  ) {
    throw new Error(WEATHER_DATA_UNAVAILABLE_MESSAGE);
  }

  return {
    city: city.name,
    dailyForecast: parseDailyForecast(weatherData.daily, forecastDays),
    description: getWeatherDescription(weatherData.current_weather.weathercode),
    temperature: weatherData.current_weather.temperature,
    windspeed: weatherData.current_weather.windspeed,
  };
}

/**
 * Convenience helper that searches for a city and immediately returns the weather for the first match.
 *
 * Use this when the caller does not need to present multiple city choices to the user.
 *
 * @param city - The city name typed by the user.
 * @param forecastDays - Number of forecast days to retrieve for the first match.
 * @param signal - Optional abort signal used to cancel the combined geocoding and weather flow.
 * @returns A promise that resolves to the weather for the first matching city.
 *
 * @example
 * ```ts
 * const weather = await fetchWeather("London", 5);
 * console.log(weather.dailyForecast.length);
 * ```
 */
export async function fetchWeather(
  city: string,
  forecastDays: ForecastDays,
  signal?: AbortSignal
): Promise<WeatherData> {
  const matches = await searchCities(city, signal);
  return fetchWeatherForCity(matches[0], forecastDays, signal);
}
