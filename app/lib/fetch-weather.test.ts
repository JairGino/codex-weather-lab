import {
  fetchWeather,
  fetchWeatherForCity,
  getWeatherDescription,
  searchCities,
} from "./fetch-weather";
import type { CityOption } from "../types/weather";

describe("fetch-weather helpers", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns all geocoding matches so the UI can ask the user to choose", async () => {
    const controller = new AbortController();

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        results: [
          {
            id: 1,
            latitude: 48.8566,
            longitude: 2.3522,
            name: "Paris",
            country: "FR",
          },
          {
            id: 2,
            latitude: 33.6609,
            longitude: -95.5555,
            name: "Paris",
            country: "US",
          },
        ],
      }),
    } as Response);

    await expect(searchCities("Paris", controller.signal)).resolves.toEqual([
      {
        id: "1",
        latitude: 48.8566,
        longitude: 2.3522,
        name: "Paris",
        country: "FR",
      },
      {
        id: "2",
        latitude: 33.6609,
        longitude: -95.5555,
        name: "Paris",
        country: "US",
      },
    ]);

    expect(fetchMock).toHaveBeenCalledWith(
      "https://geocoding-api.open-meteo.com/v1/search?name=Paris",
      { signal: controller.signal }
    );
  });

  it("returns current weather and a 5-day forecast for a valid city", async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          results: [{ latitude: 51.5, longitude: -0.12, name: "London" }],
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          current_weather: {
            temperature: 17.4,
            weathercode: 2,
            windspeed: 11.2,
          },
          daily: {
            time: [
              "2026-04-16",
              "2026-04-17",
              "2026-04-18",
              "2026-04-19",
              "2026-04-20",
            ],
            temperature_2m_max: [20, 21, 22, 23, 24],
            temperature_2m_min: [10, 11, 12, 13, 14],
          },
        }),
      } as Response);

    await expect(fetchWeather("London", 5)).resolves.toEqual({
      city: "London",
      dailyForecast: [
        { date: "2026-04-16", maxTemperature: 20, minTemperature: 10 },
        { date: "2026-04-17", maxTemperature: 21, minTemperature: 11 },
        { date: "2026-04-18", maxTemperature: 22, minTemperature: 12 },
        { date: "2026-04-19", maxTemperature: 23, minTemperature: 13 },
        { date: "2026-04-20", maxTemperature: 24, minTemperature: 14 },
      ],
      description: "Partly cloudy",
      temperature: 17.4,
      windspeed: 11.2,
    });
  });

  it("fetches weather for a selected city option and includes forecast_days in the query", async () => {
    const controller = new AbortController();
    const parisTexas: CityOption = {
      id: "2",
      latitude: 33.6609,
      longitude: -95.5555,
      name: "Paris",
      country: "US",
    };

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        current_weather: {
          temperature: 26,
          weathercode: 1,
          windspeed: 7,
        },
        daily: {
          time: ["2026-04-16", "2026-04-17", "2026-04-18"],
          temperature_2m_max: [28, 29, 30],
          temperature_2m_min: [17, 18, 19],
        },
      }),
    } as Response);

    await expect(
      fetchWeatherForCity(parisTexas, 3, controller.signal)
    ).resolves.toEqual({
      city: "Paris",
      dailyForecast: [
        { date: "2026-04-16", maxTemperature: 28, minTemperature: 17 },
        { date: "2026-04-17", maxTemperature: 29, minTemperature: 18 },
        { date: "2026-04-18", maxTemperature: 30, minTemperature: 19 },
      ],
      description: "Mostly clear",
      temperature: 26,
      windspeed: 7,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.open-meteo.com/v1/forecast?latitude=33.6609&longitude=-95.5555&current_weather=true&daily=temperature_2m_max%2Ctemperature_2m_min&forecast_days=3&timezone=auto",
      { signal: controller.signal }
    );
  });

  it("supports a 14-day forecast query", async () => {
    const city: CityOption = {
      id: "tokyo",
      latitude: 35.6762,
      longitude: 139.6503,
      name: "Tokyo",
      country: "JP",
    };

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        current_weather: {
          temperature: 24,
          weathercode: 0,
          windspeed: 9,
        },
        daily: {
          time: Array.from({ length: 14 }, (_, index) => `2026-04-${16 + index}`),
          temperature_2m_max: Array.from({ length: 14 }, (_, index) => 25 + index),
          temperature_2m_min: Array.from({ length: 14 }, (_, index) => 15 + index),
        },
      }),
    } as Response);

    await fetchWeatherForCity(city, 14);

    expect(fetchMock.mock.calls[0]?.[0]).toContain("forecast_days=14");
  });

  it("stops after geocoding when a city cannot be found", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ results: [] }),
    } as Response);

    await expect(searchCities("InvalidCity123")).rejects.toThrow(
      "City not found. Please try again."
    );
  });

  it("rejects blank input before any API request is made", async () => {
    await expect(searchCities("   ")).rejects.toThrow(
      "Please enter a city name."
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows a specific rate-limit message when the weather API returns 429", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({
        error: true,
        reason: "Too Many Requests",
      }),
    } as Response);

    await expect(
      fetchWeatherForCity({
        id: "1",
        latitude: 51.5,
        longitude: -0.12,
        name: "London",
        country: "GB",
      }, 5)
    ).rejects.toThrow("Muitas solicitações. Tente novamente em alguns minutos");
  });

  it("shows a parsing-safe message when the daily payload shape changes", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        current_weather: {
          temperature: 17.4,
          weathercode: 2,
          windspeed: 11.2,
        },
        daily: {
          time: ["2026-04-16", "2026-04-17"],
          temperature_2m_max: [22],
          temperature_2m_min: [12, 13],
        },
      }),
    } as Response);

    await expect(
      fetchWeatherForCity(
        {
          id: "1",
          latitude: 51.5,
          longitude: -0.12,
          name: "London",
        },
        3
      )
    ).rejects.toThrow("Dados meteorológicos indisponíveis");
  });

  it("surfaces a retryable error when the weather API fails", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: async () => ({}),
    } as Response);

    await expect(
      fetchWeatherForCity(
        {
          id: "1",
          latitude: 51.5,
          longitude: -0.12,
          name: "London",
        },
        5
      )
    ).rejects.toThrow(
      "Weather service is currently unavailable. Please try again later."
    );
  });
});

describe("getWeatherDescription", () => {
  it("returns a fallback label for unknown weather codes", () => {
    expect(getWeatherDescription(999)).toBe("Current conditions unavailable");
  });
});
