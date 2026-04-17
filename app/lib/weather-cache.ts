import type { CityOption, ForecastDays, WeatherData } from "../types/weather";

const SEARCH_CACHE_PREFIX = "weather-search:";
const WEATHER_CACHE_PREFIX = "weather-data:";
const SEARCH_CACHE_TTL_MS = 1000 * 60 * 60 * 24;
const WEATHER_CACHE_TTL_MS = 1000 * 60 * 30;

type CacheRecord<T> = {
  storedAt: number;
  value: T;
};

function getStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage;
}

function readCache<T>(key: string, ttlMs: number): T | null {
  const storage = getStorage();

  if (!storage) {
    return null;
  }

  try {
    const rawValue = storage.getItem(key);

    if (!rawValue) {
      return null;
    }

    const parsed = JSON.parse(rawValue) as CacheRecord<T>;

    if (Date.now() - parsed.storedAt > ttlMs) {
      storage.removeItem(key);
      return null;
    }

    return parsed.value;
  } catch {
    storage.removeItem(key);
    return null;
  }
}

function writeCache<T>(key: string, value: T): void {
  const storage = getStorage();

  if (!storage) {
    return;
  }

  const record: CacheRecord<T> = {
    storedAt: Date.now(),
    value,
  };

  storage.setItem(key, JSON.stringify(record));
}

function getSearchCacheKey(query: string): string {
  return `${SEARCH_CACHE_PREFIX}${query.trim().toLowerCase()}`;
}

function getWeatherCacheKey(city: CityOption, forecastDays: ForecastDays): string {
  return `${WEATHER_CACHE_PREFIX}${city.id}:${forecastDays}`;
}

export function getCachedSearchResults(query: string): CityOption[] | null {
  return readCache(getSearchCacheKey(query), SEARCH_CACHE_TTL_MS);
}

export function cacheSearchResults(query: string, results: CityOption[]): void {
  writeCache(getSearchCacheKey(query), results);
}

export function getCachedWeather(
  city: CityOption,
  forecastDays: ForecastDays
): WeatherData | null {
  return readCache(getWeatherCacheKey(city, forecastDays), WEATHER_CACHE_TTL_MS);
}

export function cacheWeather(
  city: CityOption,
  forecastDays: ForecastDays,
  weather: WeatherData
): void {
  writeCache(getWeatherCacheKey(city, forecastDays), weather);
}
