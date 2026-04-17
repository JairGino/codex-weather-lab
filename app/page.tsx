"use client";

import { type ChangeEvent, type FormEvent, useEffect, useId, useRef, useState } from "react";
import { fetchWeatherForCity, searchCities } from "./lib/fetch-weather";
import {
  cacheSearchResults,
  cacheWeather,
  getCachedSearchResults,
  getCachedWeather,
} from "./lib/weather-cache";
import type { CityOption, ForecastDays, WeatherData } from "./types/weather";

const RETRYABLE_ERROR_MESSAGE =
  "Weather service is currently unavailable. Please try again later.";
const EMPTY_CITY_MESSAGE = "Please enter a city name.";
const TOO_MANY_REQUESTS_MESSAGE =
  "Muitas solicita\u00E7\u00F5es. Tente novamente em alguns minutos";
const WEATHER_DATA_UNAVAILABLE_MESSAGE =
  "Dados meteorol\u00F3gicos indispon\u00EDveis";
const OFFLINE_CACHE_MESSAGE =
  "Showing saved weather data because the latest update is unavailable.";
const OFFLINE_SEARCH_CACHE_MESSAGE =
  "Showing saved city matches because the latest search is unavailable.";
const FORECAST_DAY_OPTIONS: ForecastDays[] = [3, 5, 14];

function formatCityOption(city: CityOption): string {
  return city.country ? `${city.name}, ${city.country}` : city.name;
}

function formatForecastDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    weekday: "short",
  });
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

export default function Page() {
  const cityFieldId = useId();
  const forecastDaysFieldId = useId();
  const helperTextId = useId();

  const [city, setCity] = useState("");
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [forecastDays, setForecastDays] = useState<ForecastDays>(5);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingSelection, setPendingSelection] = useState<CityOption[]>([]);
  const [selectedCity, setSelectedCity] = useState<CityOption | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const selectedCityLabel = selectedCity
    ? formatCityOption(selectedCity)
    : weather?.city ?? "";

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const beginRequest = () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    return controller;
  };

  const clearWeatherState = () => {
    setWeather(null);
    setPendingSelection([]);
    setSelectedCity(null);
  };

  const executeWeatherLookup = async (
    selectedOption: CityOption,
    days: ForecastDays,
    controller: AbortController
  ) => {
    try {
      const data = await fetchWeatherForCity(
        selectedOption,
        days,
        controller.signal
      );

      if (abortControllerRef.current !== controller) {
        return;
      }

      cacheWeather(selectedOption, days, data);
      setSelectedCity(selectedOption);
      setWeather(data);
      setPendingSelection([]);
      setError("");
      setNotice("");
    } catch (err: unknown) {
      if (abortControllerRef.current !== controller || isAbortError(err)) {
        return;
      }

      const cachedWeather = getCachedWeather(selectedOption, days);

      if (cachedWeather) {
        setSelectedCity(selectedOption);
        setWeather(cachedWeather);
        setPendingSelection([]);
        setError("");
        setNotice(OFFLINE_CACHE_MESSAGE);
        return;
      }

      const message =
        err instanceof Error ? err.message : RETRYABLE_ERROR_MESSAGE;

      setSelectedCity(selectedOption);
      setWeather(null);
      setError(message);
      setNotice("");
    } finally {
      if (abortControllerRef.current === controller) {
        setLoading(false);
      }
    }
  };

  const handleSearch = async (
    cityToSearch = city,
    daysToSearch = forecastDays
  ) => {
    const trimmedCity = cityToSearch.trim();

    if (!trimmedCity) {
      setError(EMPTY_CITY_MESSAGE);
      setNotice("");
      clearWeatherState();
      return;
    }

    const controller = beginRequest();

    try {
      setLoading(true);
      setError("");
      setNotice("");
      clearWeatherState();

      const matches = await searchCities(trimmedCity, controller.signal);

      if (abortControllerRef.current !== controller) {
        return;
      }

      setCity(trimmedCity);
      cacheSearchResults(trimmedCity, matches);

      if (matches.length > 1) {
        setPendingSelection(matches);
        setLoading(false);
        return;
      }

      await executeWeatherLookup(matches[0], daysToSearch, controller);
    } catch (err: unknown) {
      if (abortControllerRef.current !== controller || isAbortError(err)) {
        return;
      }

      const cachedMatches = getCachedSearchResults(trimmedCity);

      if (cachedMatches) {
        setCity(trimmedCity);
        setError("");
        setNotice(OFFLINE_SEARCH_CACHE_MESSAGE);

        if (cachedMatches.length > 1) {
          setPendingSelection(cachedMatches);
          setLoading(false);
          return;
        }

        await executeWeatherLookup(cachedMatches[0], daysToSearch, controller);
        return;
      }

      const message =
        err instanceof Error ? err.message : RETRYABLE_ERROR_MESSAGE;

      setError(message);
      setNotice("");
      clearWeatherState();
      setLoading(false);
    }
  };

  const handleSelectCity = async (option: CityOption, days = forecastDays) => {
    const controller = beginRequest();

    setLoading(true);
    setError("");
    setNotice("");
    setWeather(null);

    await executeWeatherLookup(option, days, controller);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await handleSearch();
  };

  const handleForecastDaysChange = async (
    event: ChangeEvent<HTMLSelectElement>
  ) => {
    const nextForecastDays = Number(event.target.value) as ForecastDays;
    setForecastDays(nextForecastDays);

    if (selectedCity) {
      await handleSelectCity(selectedCity, nextForecastDays);
    }
  };

  const showRetry =
    (error === RETRYABLE_ERROR_MESSAGE ||
      error === TOO_MANY_REQUESTS_MESSAGE ||
      error === WEATHER_DATA_UNAVAILABLE_MESSAGE) &&
    !loading;

  const retrySearch = () => {
    if (selectedCity) {
      return void handleSelectCity(selectedCity);
    }

    return void handleSearch();
  };

  return (
    <main className="min-h-screen bg-slate-200 px-4 py-10 text-slate-950 sm:px-6">
      <section className="mx-auto w-full max-w-3xl rounded-3xl border border-slate-300 bg-white p-6 shadow-xl shadow-slate-400/20 sm:p-8">
        <div className="space-y-2">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-800">
            Local weather
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            Weather App
          </h1>
          <p className="text-base leading-7 text-slate-700">
            Search for a city and review current conditions plus a daily
            temperature outlook. The experience is optimized for keyboard use,
            clear focus states, and readable status feedback.
          </p>
        </div>

        <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
            <div className="space-y-2">
              <label
                htmlFor={cityFieldId}
                className="block text-sm font-semibold text-slate-900"
              >
                City
              </label>
              <input
                id={cityFieldId}
                name="city"
                type="text"
                autoComplete="address-level2"
                placeholder="Enter city"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                aria-describedby={helperTextId}
                aria-invalid={Boolean(error)}
                className="w-full rounded-xl border border-slate-400 bg-white px-4 py-3 text-base text-slate-950 placeholder:text-slate-500 focus:outline-none focus-visible:border-sky-700 focus-visible:ring-4 focus-visible:ring-sky-200"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor={forecastDaysFieldId}
                className="block text-sm font-semibold text-slate-900"
              >
                Forecast length
              </label>
              <select
                id={forecastDaysFieldId}
                name="forecastDays"
                value={forecastDays}
                onChange={(event) => void handleForecastDaysChange(event)}
                className="w-full rounded-xl border border-slate-400 bg-white px-4 py-3 text-base text-slate-950 focus:outline-none focus-visible:border-sky-700 focus-visible:ring-4 focus-visible:ring-sky-200"
              >
                {FORECAST_DAY_OPTIONS.map((days) => (
                  <option key={days} value={days}>
                    {days} days
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p id={helperTextId} className="text-sm text-slate-700">
            Enter a city name, choose the forecast range, then press Enter or
            activate the search button.
          </p>

          {error && (
            <p className="text-sm font-medium text-red-700" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl bg-sky-800 px-4 py-3 text-base font-semibold text-white transition hover:bg-sky-900 focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-300 disabled:cursor-not-allowed disabled:bg-slate-500"
            >
              {loading ? "Searching..." : "Search weather"}
            </button>
            {showRetry && (
              <button
                type="button"
                onClick={retrySearch}
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-400 bg-white px-4 py-3 text-base font-semibold text-slate-900 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300"
              >
                Retry
              </button>
            )}
          </div>
        </form>

        <div
          aria-live="polite"
          aria-atomic="true"
          className="mt-4 min-h-6 text-sm font-medium text-slate-800"
        >
          {loading && <p>Loading weather data...</p>}
        </div>

        {notice && (
          <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
            {notice}
          </p>
        )}

        {pendingSelection.length > 1 && !loading && !error && (
          <section
            aria-labelledby="city-selection-title"
            className="mt-6 rounded-2xl border border-slate-300 bg-slate-50 p-5"
          >
            <h2
              id="city-selection-title"
              className="text-lg font-semibold text-slate-950"
            >
              Choose a city
            </h2>
            <p className="mt-2 text-sm text-slate-700">
              We found multiple matches for &quot;{city}&quot;. Select the correct
              city to load the weather.
            </p>
            <ul className="mt-4 space-y-3">
              {pendingSelection.map((option) => (
                <li key={option.id}>
                  <button
                    type="button"
                    onClick={() => void handleSelectCity(option)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-4 py-3 text-left text-base font-medium text-slate-900 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-200"
                  >
                    <span>{formatCityOption(option)}</span>
                    <span className="text-sm text-slate-600">Select</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {weather && !error && (
          <>
            <section
              aria-labelledby="weather-results"
              className="mt-6 rounded-2xl border border-slate-300 bg-slate-50 p-5"
            >
              <div className="flex flex-col gap-1 border-b border-slate-200 pb-4">
                <h2
                  id="weather-results"
                  className="text-lg font-semibold text-slate-950"
                >
                  Current conditions
                </h2>
                <p className="text-base font-medium text-slate-900">
                  {selectedCityLabel}
                </p>
                <p className="text-sm text-slate-700">{weather.description}</p>
              </div>

              <dl className="mt-4 space-y-3 text-base text-slate-900">
                <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
                  <dt className="font-medium text-slate-700">Temperature</dt>
                  <dd className="font-semibold">{weather.temperature} deg C</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="font-medium text-slate-700">Wind speed</dt>
                  <dd className="font-semibold">{weather.windspeed} km/h</dd>
                </div>
              </dl>
            </section>

            <section
              aria-labelledby="daily-forecast"
              className="mt-6 rounded-2xl border border-slate-300 bg-slate-50 p-5"
            >
              <div className="flex flex-col gap-2 border-b border-slate-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2
                    id="daily-forecast"
                    className="text-lg font-semibold text-slate-950"
                  >
                    Daily forecast
                  </h2>
                  <p className="text-sm text-slate-700">
                    Max and min temperatures for the next {forecastDays} days.
                  </p>
                </div>
              </div>

              <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {weather.dailyForecast.map((day) => (
                  <li
                    key={day.date}
                    className="rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <p className="text-sm font-semibold text-slate-900">
                      {formatForecastDate(day.date)}
                    </p>
                    <dl className="mt-3 space-y-2 text-sm text-slate-800">
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-600">High</dt>
                        <dd className="font-semibold">
                          {day.maxTemperature} deg C
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-slate-600">Low</dt>
                        <dd className="font-semibold">
                          {day.minTemperature} deg C
                        </dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </section>
    </main>
  );
}
