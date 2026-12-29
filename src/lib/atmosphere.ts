import { useCallback, useEffect, useState } from 'react';

export type TimePhase = 'morning' | 'afternoon' | 'sunset' | 'night';
export type WeatherKind = 'clear' | 'cloudy' | 'rain' | 'snow' | 'storm' | 'fog';
export type AtmosphereMode = 'auto' | 'clear' | 'sunset' | 'rain' | 'snow' | 'night';

export interface CityPreset {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

export interface WeatherData {
  tempC: number;
  kind: WeatherKind;
  label: string;
  emoji: string;
  isDay: boolean;
  city: string;
  fetchedAt: number;
}

export const TURKEY_CITIES: CityPreset[] = [
  { id: 'istanbul', name: 'İstanbul', lat: 41.0082, lon: 28.9784 },
  { id: 'ankara', name: 'Ankara', lat: 39.9334, lon: 32.8597 },
  { id: 'izmir', name: 'İzmir', lat: 38.4237, lon: 27.1428 },
  { id: 'bursa', name: 'Bursa', lat: 40.1885, lon: 29.061 },
  { id: 'antalya', name: 'Antalya', lat: 36.8969, lon: 30.7133 },
  { id: 'adana', name: 'Adana', lat: 37.0, lon: 35.3213 },
  { id: 'konya', name: 'Konya', lat: 37.8746, lon: 32.4932 },
  { id: 'trabzon', name: 'Trabzon', lat: 41.0027, lon: 39.7168 },
  { id: 'eskisehir', name: 'Eskişehir', lat: 39.7767, lon: 30.5206 },
  { id: 'gaziantep', name: 'Gaziantep', lat: 37.0662, lon: 37.3833 },
  { id: 'kayseri', name: 'Kayseri', lat: 38.7312, lon: 35.4787 },
  { id: 'mersin', name: 'Mersin', lat: 36.8121, lon: 34.6415 },
];

export const ATMOSPHERE_MODE_OPTIONS: Array<{
  id: AtmosphereMode;
  label: string;
  emoji: string;
}> = [
  { id: 'auto', label: 'Canlı', emoji: '✨' },
  { id: 'clear', label: 'Güneş', emoji: '☀️' },
  { id: 'sunset', label: 'Gün Batımı', emoji: '🌇' },
  { id: 'rain', label: 'Yağmur', emoji: '🌧️' },
  { id: 'snow', label: 'Kar', emoji: '❄️' },
  { id: 'night', label: 'Gece', emoji: '🌙' },
];

const CITY_KEY = 'olu_weather_city_v1';
const CACHE_KEY = 'olu_weather_cache_v1';
const MODE_KEY = 'olu_atmosphere_mode_v1';
const CACHE_TTL_MS = 30 * 60 * 1000;
const SYNC_EVENT = 'olu:atmosphere';

const DEFAULT_CITY = TURKEY_CITIES[0];

function notifyAtmosphereChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SYNC_EVENT));
  }
}

export function getTimePhase(date = new Date()): TimePhase {
  const hour = date.getHours();
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 20) return 'sunset';
  return 'night';
}

export function getTimeGreeting(phase: TimePhase): { text: string; emoji: string } {
  switch (phase) {
    case 'morning':
      return { text: 'Günaydın', emoji: '☀️' };
    case 'afternoon':
      return { text: 'İyi günler', emoji: '🌤️' };
    case 'sunset':
      return { text: 'İyi akşamlar', emoji: '🌇' };
    case 'night':
    default:
      return { text: 'İyi geceler', emoji: '🌙' };
  }
}

function readStoredCity(): CityPreset {
  if (typeof window === 'undefined') return DEFAULT_CITY;
  try {
    const raw = localStorage.getItem(CITY_KEY);
    if (!raw) return DEFAULT_CITY;
    const parsed = JSON.parse(raw) as CityPreset;
    if (typeof parsed?.lat === 'number' && typeof parsed?.lon === 'number' && parsed?.name) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_CITY;
}

function writeStoredCity(city: CityPreset) {
  try {
    localStorage.setItem(CITY_KEY, JSON.stringify(city));
  } catch {
    // ignore
  }
}

function readStoredMode(): AtmosphereMode {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = localStorage.getItem(MODE_KEY) as AtmosphereMode | null;
    if (raw && ['auto', 'clear', 'sunset', 'rain', 'snow', 'night'].includes(raw)) {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'auto';
}

function writeStoredMode(mode: AtmosphereMode) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // ignore
  }
}

function readCachedWeather(): WeatherData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherData;
    if (typeof parsed?.tempC === 'number' && parsed?.kind && parsed?.city) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeCachedWeather(data: WeatherData) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function mapWmoCode(code: number, isDay: boolean): {
  kind: WeatherKind;
  label: string;
  emoji: string;
} {
  if (code === 0) {
    return { kind: 'clear', label: isDay ? 'Güneşli' : 'Açık', emoji: isDay ? '☀️' : '🌙' };
  }
  if (code === 1 || code === 2) {
    return { kind: 'clear', label: isDay ? 'Az Bulutlu' : 'Açık', emoji: isDay ? '🌤️' : '🌙' };
  }
  if (code === 3) {
    return { kind: 'cloudy', label: 'Bulutlu', emoji: '☁️' };
  }
  if (code === 45 || code === 48) {
    return { kind: 'fog', label: 'Sisli', emoji: '🌫️' };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { kind: 'rain', label: 'Yağmurlu', emoji: '🌧️' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { kind: 'snow', label: 'Karlı', emoji: '❄️' };
  }
  if (code >= 95) {
    return { kind: 'storm', label: 'Fırtınalı', emoji: '⛈️' };
  }
  return { kind: 'cloudy', label: 'Parçalı Bulutlu', emoji: isDay ? '⛅' : '☁️' };
}

export async function fetchOpenMeteo(
  lat: number,
  lon: number,
  cityName: string,
): Promise<WeatherData | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current=temperature_2m,weather_code,is_day&timezone=auto`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number; is_day?: number };
    };
    const cur = json.current;
    if (!cur || typeof cur.temperature_2m !== 'number') return null;
    const isDay = cur.is_day !== 0;
    const mapped = mapWmoCode(Number(cur.weather_code ?? 0), isDay);
    const data: WeatherData = {
      tempC: Math.round(cur.temperature_2m),
      kind: mapped.kind,
      label: mapped.label,
      emoji: mapped.emoji,
      isDay,
      city: cityName,
      fetchedAt: Date.now(),
    };
    writeCachedWeather(data);
    return data;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

let inFlightWeatherPromise: Promise<WeatherData | null> | null = null;

function refreshWeatherShared(city: CityPreset, force = false) {
  const cached = readCachedWeather();
  if (
    !force &&
    cached &&
    cached.city === city.name &&
    Date.now() - cached.fetchedAt < CACHE_TTL_MS
  ) {
    return;
  }
  if (inFlightWeatherPromise) return;
  inFlightWeatherPromise = fetchOpenMeteo(city.lat, city.lon, city.name)
    .then((fresh) => {
      if (fresh) notifyAtmosphereChange();
      return fresh;
    })
    .finally(() => {
      inFlightWeatherPromise = null;
    });
}

export function useAtmosphere() {
  const [city, setCityState] = useState<CityPreset>(() => readStoredCity());
  const [mode, setModeState] = useState<AtmosphereMode>(() => readStoredMode());
  const [weather, setWeather] = useState<WeatherData | null>(() => readCachedWeather());
  const [timePhase, setTimePhase] = useState<TimePhase>(() => getTimePhase());
  const [geoBusy, setGeoBusy] = useState(false);

  useEffect(() => {
    const sync = () => {
      setCityState(readStoredCity());
      setModeState(readStoredMode());
      setWeather(readCachedWeather());
      setTimePhase(getTimePhase());
    };
    window.addEventListener(SYNC_EVENT, sync);
    const tick = window.setInterval(() => setTimePhase(getTimePhase()), 5 * 60 * 1000);
    return () => {
      window.removeEventListener(SYNC_EVENT, sync);
      window.clearInterval(tick);
    };
  }, []);

  useEffect(() => {
    refreshWeatherShared(city, false);
  }, [city]);

  const setMode = useCallback((next: AtmosphereMode) => {
    writeStoredMode(next);
    setModeState(next);
    notifyAtmosphereChange();
  }, []);

  const selectCity = useCallback((preset: CityPreset) => {
    writeStoredCity(preset);
    setCityState(preset);
    notifyAtmosphereChange();
    refreshWeatherShared(preset, true);
  }, []);

  const useGeolocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const customCity: CityPreset = {
          id: 'gps',
          name: 'Konumum',
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        };
        writeStoredCity(customCity);
        setCityState(customCity);
        await fetchOpenMeteo(customCity.lat, customCity.lon, customCity.name);
        setGeoBusy(false);
        notifyAtmosphereChange();
      },
      () => {
        setGeoBusy(false);
      },
      { timeout: 6000, maximumAge: 600_000 },
    );
  }, []);

  const effectivePhase: TimePhase =
    mode === 'sunset'
      ? 'sunset'
      : mode === 'night'
        ? 'night'
        : mode === 'clear'
          ? 'afternoon'
          : timePhase;

  const effectiveWeather: WeatherKind =
    mode === 'rain'
      ? 'rain'
      : mode === 'snow'
        ? 'snow'
        : mode === 'clear' || mode === 'sunset' || mode === 'night'
          ? 'clear'
          : weather?.kind || 'clear';

  const greeting = getTimeGreeting(effectivePhase);

  return {
    weather,
    timePhase,
    effectiveWeather,
    effectivePhase,
    greeting,
    mode,
    city,
    setMode,
    selectCity,
    useGeolocation,
    geoBusy,
  };
}
