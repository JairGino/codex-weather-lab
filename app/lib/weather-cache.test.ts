import {
  cacheSearchResults,
  cacheWeather,
  getCachedSearchResults,
  getCachedWeather,
} from "./weather-cache";

describe("weather-cache", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useRealTimers();
  });

  it("stores and retrieves cached search results", () => {
    const results = [
      {
        id: "paris-fr",
        latitude: 48.8566,
        longitude: 2.3522,
        name: "Paris",
        country: "FR",
      },
    ];

    cacheSearchResults("Paris", results);

    expect(getCachedSearchResults("Paris")).toEqual(results);
  });

  it("stores and retrieves cached weather for a selected city", () => {
    const city = {
      id: "paris-us",
      latitude: 33.6609,
      longitude: -95.5555,
      name: "Paris",
      country: "US",
    };
    const weather = {
      city: "Paris",
      dailyForecast: [
        { date: "2026-04-16", maxTemperature: 28, minTemperature: 17 },
      ],
      description: "Clear sky",
      temperature: 24,
      windspeed: 8,
    };

    cacheWeather(city, 5, weather);

    expect(getCachedWeather(city, 5)).toEqual(weather);
  });

  it("stores weather separately per forecast horizon", () => {
    const city = {
      id: "london",
      latitude: 51.5,
      longitude: -0.12,
      name: "London",
      country: "GB",
    };

    cacheWeather(city, 3, {
      city: "London",
      dailyForecast: [
        { date: "2026-04-16", maxTemperature: 20, minTemperature: 10 },
      ],
      description: "Clear sky",
      temperature: 18,
      windspeed: 5,
    });
    cacheWeather(city, 14, {
      city: "London",
      dailyForecast: [
        { date: "2026-04-16", maxTemperature: 21, minTemperature: 11 },
        { date: "2026-04-17", maxTemperature: 22, minTemperature: 12 },
      ],
      description: "Clear sky",
      temperature: 19,
      windspeed: 6,
    });

    expect(getCachedWeather(city, 3)?.dailyForecast).toHaveLength(1);
    expect(getCachedWeather(city, 14)?.dailyForecast).toHaveLength(2);
  });
});
