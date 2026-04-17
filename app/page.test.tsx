import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import Page from "./page";
import { fetchWeatherForCity, searchCities } from "./lib/fetch-weather";

vi.mock("./lib/fetch-weather", () => ({
  fetchWeatherForCity: vi.fn(),
  searchCities: vi.fn(),
}));

const searchCitiesMock = vi.mocked(searchCities);
const fetchWeatherForCityMock = vi.mocked(fetchWeatherForCity);

function createDeferred<T>() {
  let resolve!: (value: T) => void;

  const promise = new Promise<T>((promiseResolve) => {
    resolve = promiseResolve;
  });

  return { promise, resolve };
}

function createWeatherResult(city = "London") {
  return {
    city,
    dailyForecast: [
      { date: "2026-04-16", maxTemperature: 20, minTemperature: 10 },
      { date: "2026-04-17", maxTemperature: 21, minTemperature: 11 },
      { date: "2026-04-18", maxTemperature: 22, minTemperature: 12 },
      { date: "2026-04-19", maxTemperature: 23, minTemperature: 13 },
      { date: "2026-04-20", maxTemperature: 24, minTemperature: 14 },
    ],
    description: "Partly cloudy",
    temperature: 18,
    windspeed: 14,
  };
}

describe("Page", () => {
  beforeEach(() => {
    searchCitiesMock.mockReset();
    fetchWeatherForCityMock.mockReset();
    window.localStorage.clear();
  });

  it("renders the happy path for a valid city search with a daily forecast", async () => {
    const london = {
      id: "1",
      latitude: 51.5,
      longitude: -0.12,
      name: "London",
      country: "GB",
    };
    const weatherLookup = createDeferred<
      Awaited<ReturnType<typeof fetchWeatherForCity>>
    >();

    searchCitiesMock.mockResolvedValueOnce([london]);
    fetchWeatherForCityMock.mockReturnValueOnce(weatherLookup.promise);

    render(<Page />);

    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "London" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search weather" }));

    expect(searchCitiesMock).toHaveBeenCalledWith(
      "London",
      expect.any(AbortSignal)
    );
    await waitFor(() => {
      expect(fetchWeatherForCityMock).toHaveBeenCalledWith(
        london,
        5,
        expect.any(AbortSignal)
      );
    });

    await act(async () => {
      weatherLookup.resolve(createWeatherResult());
    });

    expect(await screen.findByText("London, GB")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Daily forecast" })).toBeInTheDocument();
    expect(screen.getByText("Max and min temperatures for the next 5 days.")).toBeInTheDocument();
    expect(screen.getAllByText("High")).toHaveLength(5);
    expect(screen.getAllByText("Low")).toHaveLength(5);
  });

  it("lets the user change the forecast range to 14 days for a selected city", async () => {
    const london = {
      id: "1",
      latitude: 51.5,
      longitude: -0.12,
      name: "London",
      country: "GB",
    };

    searchCitiesMock.mockResolvedValueOnce([london]);
    fetchWeatherForCityMock
      .mockResolvedValueOnce(createWeatherResult())
      .mockResolvedValueOnce({
        ...createWeatherResult(),
        dailyForecast: Array.from({ length: 14 }, (_, index) => ({
          date: `2026-04-${16 + index}`,
          maxTemperature: 20 + index,
          minTemperature: 10 + index,
        })),
      });

    render(<Page />);

    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "London" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search weather" }));

    expect(await screen.findByText("London, GB")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Forecast length"), {
      target: { value: "14" },
    });

    await waitFor(() => {
      expect(fetchWeatherForCityMock).toHaveBeenLastCalledWith(
        london,
        14,
        expect.any(AbortSignal)
      );
    });

    expect(
      await screen.findByText("Max and min temperatures for the next 14 days.")
    ).toBeInTheDocument();
  });

  it("renders a city selection list when geocoding returns homonymous cities", async () => {
    searchCitiesMock.mockResolvedValueOnce([
      {
        id: "fr",
        latitude: 48.8566,
        longitude: 2.3522,
        name: "Paris",
        country: "FR",
      },
      {
        id: "us",
        latitude: 33.6609,
        longitude: -95.5555,
        name: "Paris",
        country: "US",
      },
    ]);

    fetchWeatherForCityMock.mockResolvedValueOnce({
      ...createWeatherResult("Paris"),
      dailyForecast: [
        { date: "2026-04-16", maxTemperature: 28, minTemperature: 17 },
        { date: "2026-04-17", maxTemperature: 29, minTemperature: 18 },
        { date: "2026-04-18", maxTemperature: 30, minTemperature: 19 },
        { date: "2026-04-19", maxTemperature: 31, minTemperature: 20 },
        { date: "2026-04-20", maxTemperature: 32, minTemperature: 21 },
      ],
      description: "Clear sky",
      temperature: 26,
      windspeed: 7,
    });

    render(<Page />);

    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "Paris" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search weather" }));

    expect(await screen.findByRole("heading", { name: "Choose a city" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Paris, US/i }));

    expect(fetchWeatherForCityMock).toHaveBeenCalledWith(
      {
        id: "us",
        latitude: 33.6609,
        longitude: -95.5555,
        name: "Paris",
        country: "US",
      },
      5,
      expect.any(AbortSignal)
    );
    expect(await screen.findByText("Paris, US")).toBeInTheDocument();
  });

  it("blocks empty input before any external call is attempted", async () => {
    render(<Page />);

    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search weather" }));

    expect(
      await screen.findByText("Please enter a city name.")
    ).toBeInTheDocument();
    expect(searchCitiesMock).not.toHaveBeenCalled();
  });

  it("keeps the latest search result when repeated clicks resolve out of order", async () => {
    const paris = {
      id: "paris",
      latitude: 48.8566,
      longitude: 2.3522,
      name: "Paris",
      country: "FR",
    };
    const rome = {
      id: "rome",
      latitude: 41.9028,
      longitude: 12.4964,
      name: "Rome",
      country: "IT",
    };
    const tokyo = {
      id: "tokyo",
      latitude: 35.6762,
      longitude: 139.6503,
      name: "Tokyo",
      country: "JP",
    };

    const firstSearch = createDeferred<[typeof paris]>();
    const secondSearch = createDeferred<[typeof rome]>();
    const thirdSearch = createDeferred<[typeof tokyo]>();
    const latestWeather = createDeferred<
      Awaited<ReturnType<typeof fetchWeatherForCity>>
    >();

    searchCitiesMock
      .mockReturnValueOnce(firstSearch.promise)
      .mockReturnValueOnce(secondSearch.promise)
      .mockReturnValueOnce(thirdSearch.promise);

    fetchWeatherForCityMock.mockReturnValue(latestWeather.promise);

    render(<Page />);

    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "Paris" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search weather" }));

    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "Rome" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Searching..." }));

    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "Tokyo" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Searching..." }));

    const firstSignal = searchCitiesMock.mock.calls[0]?.[1];
    const secondSignal = searchCitiesMock.mock.calls[1]?.[1];
    const thirdSignal = searchCitiesMock.mock.calls[2]?.[1];

    expect(firstSignal?.aborted).toBe(true);
    expect(secondSignal?.aborted).toBe(true);
    expect(thirdSignal?.aborted).toBe(false);

    await act(async () => {
      thirdSearch.resolve([tokyo]);
      secondSearch.resolve([rome]);
      firstSearch.resolve([paris]);
    });

    await waitFor(() => {
      expect(fetchWeatherForCityMock).toHaveBeenCalledTimes(1);
      expect(fetchWeatherForCityMock).toHaveBeenCalledWith(
        tokyo,
        5,
        expect.any(AbortSignal)
      );
    });

    await act(async () => {
      latestWeather.resolve({
        ...createWeatherResult("Tokyo"),
        dailyForecast: [
          { date: "2026-04-16", maxTemperature: 24, minTemperature: 10 },
          { date: "2026-04-17", maxTemperature: 25, minTemperature: 11 },
          { date: "2026-04-18", maxTemperature: 26, minTemperature: 12 },
          { date: "2026-04-19", maxTemperature: 27, minTemperature: 13 },
          { date: "2026-04-20", maxTemperature: 28, minTemperature: 14 },
        ],
        description: "Clear sky",
        temperature: 24,
        windspeed: 10,
      });
    });

    expect(await screen.findByText("Tokyo, JP")).toBeInTheDocument();
  });

  it("shows a specific message for rate limiting instead of a generic system failure", async () => {
    const london = {
      id: "1",
      latitude: 51.5,
      longitude: -0.12,
      name: "London",
      country: "GB",
    };

    searchCitiesMock.mockResolvedValueOnce([london]);
    fetchWeatherForCityMock.mockRejectedValueOnce(
      new Error("Muitas solicitações. Tente novamente em alguns minutos")
    );

    render(<Page />);

    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "London" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search weather" }));

    expect(
      await screen.findByText(
        "Muitas solicitações. Tente novamente em alguns minutos"
      )
    ).toBeInTheDocument();
  });

  it("shows a safe parsing message when the weather payload is corrupted", async () => {
    const london = {
      id: "1",
      latitude: 51.5,
      longitude: -0.12,
      name: "London",
      country: "GB",
    };

    searchCitiesMock.mockResolvedValueOnce([london]);
    fetchWeatherForCityMock.mockRejectedValueOnce(
      new Error("Dados meteorológicos indisponíveis")
    );

    render(<Page />);

    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "London" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search weather" }));

    expect(
      await screen.findByText("Dados meteorológicos indisponíveis")
    ).toBeInTheDocument();
  });

  it("shows a retry action after a weather service failure", async () => {
    const london = {
      id: "1",
      latitude: 51.5,
      longitude: -0.12,
      name: "London",
      country: "GB",
    };

    searchCitiesMock.mockResolvedValueOnce([london]);
    fetchWeatherForCityMock
      .mockRejectedValueOnce(
        new Error("Weather service is currently unavailable. Please try again later.")
      )
      .mockResolvedValueOnce(createWeatherResult());

    render(<Page />);

    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "London" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search weather" }));

    expect(
      await screen.findByText(
        "Weather service is currently unavailable. Please try again later."
      )
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(fetchWeatherForCityMock).toHaveBeenCalledTimes(2);
    expect(await screen.findByText("London, GB")).toBeInTheDocument();
  });

  it("falls back to cached weather for the selected forecast horizon when offline", async () => {
    const cachedParis = {
      id: "paris-us",
      latitude: 33.6609,
      longitude: -95.5555,
      name: "Paris",
      country: "US",
    };

    window.localStorage.setItem(
      "weather-search:paris",
      JSON.stringify({
        storedAt: Date.now(),
        value: [cachedParis],
      })
    );
    window.localStorage.setItem(
      "weather-data:paris-us:14",
      JSON.stringify({
        storedAt: Date.now(),
        value: {
          city: "Paris",
          dailyForecast: Array.from({ length: 14 }, (_, index) => ({
            date: `2026-04-${16 + index}`,
            maxTemperature: 27 + index,
            minTemperature: 17 + index,
          })),
          description: "Cached clear sky",
          temperature: 27,
          windspeed: 5,
        },
      })
    );

    searchCitiesMock.mockRejectedValueOnce(new Error("Network unavailable"));
    fetchWeatherForCityMock.mockRejectedValueOnce(new Error("Network unavailable"));

    render(<Page />);

    fireEvent.change(screen.getByLabelText("Forecast length"), {
      target: { value: "14" },
    });
    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "Paris" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search weather" }));

    expect(
      await screen.findByText(
        "Showing saved weather data because the latest update is unavailable."
      )
    ).toBeInTheDocument();
    expect(screen.getByText("Paris, US")).toBeInTheDocument();
    expect(
      screen.getByText("Max and min temperatures for the next 14 days.")
    ).toBeInTheDocument();
  });
});
