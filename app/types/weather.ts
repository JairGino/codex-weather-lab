export type CityOption = {
  country?: string;
  id: string;
  latitude: number;
  longitude: number;
  name: string;
};

export type ForecastDays = 3 | 5 | 14;

export type DailyForecast = {
  date: string;
  maxTemperature: number;
  minTemperature: number;
};

export type WeatherData = {
  city: string;
  dailyForecast: DailyForecast[];
  description: string;
  temperature: number;
  windspeed: number;
};
