import { STATII_METEO, MOUNTAINS } from '../data/mountains';

/**
 * Weather service using Open-Meteo API and real Avalanche data from GitHub
 */
export interface WeatherData {
    temperature: number;      // Max Temperature (08-20)
    windSpeed: number;        // Max Wind Speed (08-20)
    windGusts: number;        // Max Wind Gusts (08-20)
    precipitation: number;    // Total precipitation (08-20)
    maxPrecipHour: number;    // Max hourly precipitation (08:00 - 20:00)
    snowfall: number;         // Total snowfall (08-20)
    snowDepth: number;        // Current snow depth (cm)
    windChill: number;        // Apparent temperature (lowest 08-20)
    weatherCode: number;
    precipProb: number;       // Max precipitation probability (08-20)
    uvIndex: number;          // Max UV factor
    visibility: number;       // Min visibility (08-20) (meters)
    visibilitySnapshots: {    // Specific snapshots for evolution
        h08: number;
        h12: number;
        h16: number;
    };
    humidity: number;         // Average relative humidity (08-20)
    condition: string;
    sunrise: string;
    sunset: string;
    anmSnowDepth?: number;
    anmStationName?: string;
    anmUpdatedAt?: string;
    trailSnow?: {
        min: number;
        max: number;
    };
    avalancheRisk?: {
        level: number;
        text: string;
        message?: string;
        updatedAt?: string;
    };
}


const AVALANCHE_DATA_URL = 'https://raw.githubusercontent.com/SIG212/Scraper-nivologie/main/date_nivologie.json';
const ANM_DATA_URL = '/api/anm';

type AnmStation = { name: string; altitude: number };

// Mapping for ANM Stations (High/Low altitude)
const ANM_STATION_MAPPING: Record<string, { high: AnmStation; low: AnmStation }> = {
    'bucegi': { high: { name: 'VARFUL OMU', altitude: 2504 }, low: { name: 'SINAIA 1500', altitude: 1500 } },
    'fagaras': { high: { name: 'BALEA LAC', altitude: 2038 }, low: { name: 'VOINEASA', altitude: 587 } },
    'rodnei': { high: { name: 'IEZER', altitude: 1785 }, low: { name: 'SIGHETUL MARMATIEI', altitude: 370 } },
    'retezat': { high: { name: 'PARANG', altitude: 1585 }, low: { name: 'STRAJA', altitude: 1445 } },
    'piatra_craiului': { high: { name: 'VARFUL OMU', altitude: 2504 }, low: { name: 'PREDEAL', altitude: 1090 } },
    'bistritei': { high: { name: 'CALIMANI (RETITIS)', altitude: 2021 }, low: { name: 'POIANA STAMPEI', altitude: 910 } },
    'ceahlau': { high: { name: 'CEAHLAU TOACA', altitude: 1897 }, low: { name: 'TOPLITA', altitude: 650 } },
    'calimani': { high: { name: 'CALIMANI (RETITIS)', altitude: 2021 }, low: { name: 'POIANA STAMPEI', altitude: 910 } },
    'hasmas': { high: { name: 'CEAHLAU TOACA', altitude: 1897 }, low: { name: 'JOSENI', altitude: 750 } },
    'maramuresului': { high: { name: 'IEZER', altitude: 1785 }, low: { name: 'SIGHETUL MARMATIEI', altitude: 370 } },
    'parang_sureanu': { high: { name: 'PARANG', altitude: 1585 }, low: { name: 'STRAJA', altitude: 1445 } },
    'ciucas_piatra_mare': { high: { name: 'SINAIA 1500', altitude: 1500 }, low: { name: 'PREDEAL', altitude: 1090 } },
    'tarcu_godeanu': { high: { name: 'TARCU', altitude: 2180 }, low: { name: 'CUNTU', altitude: 1450 } },
    'buila': { high: { name: 'VOINEASA', altitude: 587 }, low: { name: 'POLOVRAGI', altitude: 525 } },
    'cozia': { high: { name: 'VOINEASA', altitude: 587 }, low: { name: 'POLOVRAGI', altitude: 525 } },
    'iezer': { high: { name: 'VARFUL OMU', altitude: 2504 }, low: { name: 'SINAIA 1500', altitude: 1500 } },
    'baiului': { high: { name: 'SINAIA 1500', altitude: 1500 }, low: { name: 'PREDEAL', altitude: 1090 } },
    'cindrel': { high: { name: 'PALTINIS', altitude: 1440 }, low: { name: 'PALTINIS', altitude: 1440 } },
    'mehedinti_cernei': { high: { name: 'CUNTU', altitude: 1450 }, low: { name: 'BAILE HERCULANE', altitude: 160 } },
    'apuseni': { high: { name: 'VLADEASA 1800', altitude: 1800 }, low: { name: 'BAISOARA', altitude: 1360 } }
};

const SNOW_MODEL_WEIGHTS: Record<string, number> = {
    snow_depth_icon_eu: 3,
    snow_depth_gfs_seamless: 1,
    snow_depth_ecmwf_ifs: 1,
};
const ANM_SNOW_WEIGHT = 3;
const ALTITUDE_SNOW_GRADIENT = 0.05;
const ALTITUDE_SNOW_CAP_M = 2500;
const VALLEY_SNOW_FACTOR = 2.7;

// Mapping between our mountain IDs and the JSON keys from date_nivologie.json
const AVALANCHE_MAPPING: Record<string, string> = {
    'bucegi': 'bucegi',
    'fagaras': 'fagaras',
    'rodnei': 'rodnei',
    'retezat': 'retezat',
    'piatra_craiului': 'piatra_craiului',
    'bistritei': 'bistritei',
    'ceahlau': 'ceahlau',
    'calimani': 'calimani',
    'hasmas': 'hasmas',
    'parang_sureanu': 'parang',
    'tarcu_godeanu': 'tarcu',
    'apuseni': 'apuseni',
    'iezer': 'iezer_papusa',
    'baiului': 'baiului',
    'ciucas_piatra_mare': 'ciucas'
};

function snowSampleIndex(times: string[], date: string): number {
    if (date === bucharestDate(new Date())) {
        const hour = bucharestHour(new Date()).toString().padStart(2, '0');
        const current = times.findIndex(time => time.startsWith(`${date}T${hour}`));
        if (current !== -1) return current;
    }

    const noon = times.findIndex(time => time.startsWith(`${date}T12:`));
    return noon !== -1 ? noon : times.findIndex(time => time.startsWith(date));
}

function bucharestDate(date: Date): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest' }).format(date);
}

function bucharestHour(date: Date): number {
    return Number(new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Bucharest',
        hour: '2-digit',
        hourCycle: 'h23',
    }).format(date));
}

// H_base is the massif average. The displayed range keeps that average as the
// low end and uses valley accumulation (altitude correction × 2.7) as the high end.
function estimateTrailSnow(
    modelJson: { hourly?: { time?: string[]; [key: string]: unknown } },
    date: string,
    altitude: number,
    referenceAltitude: number,
    stationSnowCm?: number,
): { min: number; max: number } | undefined {
    const times = modelJson.hourly?.time || [];
    const index = snowSampleIndex(times, date);
    if (index < 0) return undefined;

    const samples: { cm: number; weight: number }[] = [];
    for (const [key, weight] of Object.entries(SNOW_MODEL_WEIGHTS)) {
        const series = modelJson.hourly?.[key];
        const meters = Array.isArray(series) ? series[index] : undefined;
        if (typeof meters === 'number' && !Number.isNaN(meters)) {
            samples.push({ cm: meters * 100, weight });
        }
    }
    if (stationSnowCm !== undefined) {
        samples.push({ cm: stationSnowCm, weight: ANM_SNOW_WEIGHT });
    }
    if (samples.length === 0) return undefined;

    const weightSum = samples.reduce((sum, sample) => sum + sample.weight, 0);
    const baseCm = samples.reduce((sum, sample) => sum + sample.cm * sample.weight, 0) / weightSum;
    const altitudeFactor = Math.max(
        0,
        1 + ALTITUDE_SNOW_GRADIENT * (Math.min(altitude, ALTITUDE_SNOW_CAP_M) - referenceAltitude) / 100,
    );
    const min = Math.max(0, Math.round(baseCm));
    const max = Math.max(min, Math.round(baseCm * altitudeFactor * VALLEY_SNOW_FACTOR));
    if (max === 0) return undefined;

    return { min, max };
}

export const weatherService = {
    getForecast: async (mountainId: string, date: string, altitude: number): Promise<WeatherData> => {
        const mountain = MOUNTAINS.find(m => m.id === mountainId);
        const coords = STATII_METEO[mountainId];

        if (!coords || !mountain) {
            throw new Error(`Coordinates not found for mountain: ${mountainId}`);
        }

        const isHigh = altitude > mountain.thresholdAltitude;
        const lat = isHigh ? coords.lat_high : coords.lat;
        const lon = isHigh ? coords.lon_high : coords.lon;
        const station = ANM_STATION_MAPPING[mountainId];
        const stationRef = station ? (isHigh ? station.high : station.low) : undefined;
        const snowReferenceAltitude = stationRef?.altitude ?? Math.min(altitude, ALTITUDE_SNOW_CAP_M);

        // Fetch Weather and Avalanche data in parallel
        const [weatherRes, avalancheRes, anmRes, snowModelRes] = await Promise.all([
            fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&elevation=${altitude}&daily=uv_index_max,sunrise,sunset&hourly=temperature_2m,apparent_temperature,rain,showers,snowfall,snow_depth,visibility,weather_code,wind_speed_80m,wind_speed_10m,windgusts_10m,relative_humidity_2m,precipitation_probability,precipitation&timezone=Europe/Bucharest&windspeed_unit=kmh&precipitation_unit=mm&forecast_days=16&models=ecmwf_ifs`),
            fetch(AVALANCHE_DATA_URL).catch(() => null),
            fetch(ANM_DATA_URL).catch(() => null),
            fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&elevation=${snowReferenceAltitude}&hourly=snow_depth&models=icon_eu,gfs_seamless,ecmwf_ifs&timezone=Europe/Bucharest&forecast_days=16`).catch(() => null)
        ]);



        if (!weatherRes.ok) {
            throw new Error('Failed to fetch weather data from Open-Meteo');
        }

        const weatherData = await weatherRes.json();
        let avalancheRisk;
        let anmSnowDepth;
        let anmStationName;
        let anmUpdatedAt;
        let avalancheUpdatedAt;

        // Parse ANM Data

        if (anmRes && anmRes.ok) {
            try {
                const anmJson = await anmRes.json();
                const mapping = ANM_STATION_MAPPING[mountainId];
                if (mapping) {
                    const targetStation = isHigh ? mapping.high : mapping.low;
                    const feature = anmJson.features.find((f: any) =>
                        f.properties.nume && f.properties.nume.toUpperCase() === targetStation.name.toUpperCase()
                    );

                    if (feature && feature.properties.zapada && feature.properties.zapada !== 'indisponibil') {
                        const zapStr = feature.properties.zapada;
                        const match = zapStr.match(/(\d+)/);
                        const snowVal = match ? parseInt(match[1]) : (zapStr.includes('sub') ? 0 : undefined);

                        if (snowVal !== undefined) {
                            anmSnowDepth = snowVal;
                            anmStationName = feature.properties.nume;

                            anmUpdatedAt = feature.properties.actualizat ? feature.properties.actualizat.replace(/&nbsp;/g, ' ') : undefined;
                        }
                    }
                }

            } catch (e) {
                console.warn("Failed to parse ANM data", e);
            }
        }

        if (avalancheRes && avalancheRes.ok) {
            const avalancheJson = await avalancheRes.json();
            avalancheUpdatedAt = avalancheJson.data_actualizare;
            const mappingKey = AVALANCHE_MAPPING[mountainId];

            if (mappingKey && avalancheJson[mappingKey]) {
                // Determine altitude category for avalanche
                const category = altitude >= 1800 ? 'peste_1800' : 'sub_1800';
                const riskLevel = avalancheJson[mappingKey][category];
                
                if (riskLevel !== undefined) {
                    // Map numeric level to text description
                    const riskLevels: Record<number, string> = {
                        1: 'Mic',
                        2: 'Moderat',
                        3: 'Considerabil',
                        4: 'Mare',
                        5: 'Foarte Mare'
                    };

                    avalancheRisk = {
                        level: riskLevel,
                        text: riskLevels[riskLevel] || 'Necunoscut',
                        updatedAt: avalancheUpdatedAt
                    };
                }
            }
        }

        // 1. Daily Data Parsing
        const dailyTime = weatherData.daily?.time || [];
        const dayIndex = dailyTime.findIndex((t: string) => t === date);
        const idxDaily = dayIndex !== -1 ? dayIndex : 0;
        const uvIndex = weatherData.daily?.uv_index_max?.[idxDaily] || 0;

        // Sunrise/Sunset parsing
        const sunriseISO = weatherData.daily?.sunrise?.[idxDaily];
        const sunsetISO = weatherData.daily?.sunset?.[idxDaily];
        const formatTime = (iso: string) => iso ? iso.split('T')[1] : '--:--';


        // 2. Hourly Data Parsing
        const hourlyTimes = weatherData.hourly.time;
        const dayStartIndex = hourlyTimes.findIndex((t: string) => t.startsWith(date));

        if (dayStartIndex === -1) {
            throw new Error(`Data for date ${date} not available in Open-Meteo response`);
        }

        let maxPrecipHour = 0;
        let totalPrecip = 0;
        let totalSnowfall = 0;
        let maxWindSpeed = 0;
        let maxGusts = 0;
        let minApparentTemp = 999;
        let maxPrecipProb = 0;
        let maxTemp = -999;
        let minVisibility = 99999;
        let sumHumidity = 0;
        let countHumidity = 0;
        let maxSnowDepth = 0;
        let midDayWeatherCode = 0;

        let vis08 = 0, vis12 = 0, vis16 = 0;

        // Scan the window 08:00 - 20:00 (13 hours)
        for (let i = 8; i <= 20; i++) {
            const hIdx = dayStartIndex + i;
            if (!hourlyTimes[hIdx]) break;

            const hPrecip = weatherData.hourly.precipitation[hIdx] || 0;
            if (hPrecip > maxPrecipHour) maxPrecipHour = hPrecip;
            totalPrecip += hPrecip;

            totalSnowfall += weatherData.hourly.snowfall[hIdx] || 0;

            const hWind = weatherData.hourly.wind_speed_80m?.[hIdx] || weatherData.hourly.wind_speed_10m?.[hIdx] || 0;

            if (hWind > maxWindSpeed) maxWindSpeed = hWind;

            const hGusts = weatherData.hourly.windgusts_10m?.[hIdx] || hWind || 0;

            if (hGusts > maxGusts) maxGusts = hGusts;

            const hApparent = weatherData.hourly.apparent_temperature[hIdx];
            if (hApparent < minApparentTemp) minApparentTemp = hApparent;

            const hTemp = weatherData.hourly.temperature_2m[hIdx];
            if (hTemp > maxTemp) maxTemp = hTemp;

            const hVisibility = weatherData.hourly.visibility[hIdx] || 24000;
            if (hVisibility < minVisibility) minVisibility = hVisibility;

            const hSnowDepth = weatherData.hourly.snow_depth[hIdx] || 0;
            if (hSnowDepth > maxSnowDepth) maxSnowDepth = hSnowDepth;

            sumHumidity += weatherData.hourly.relative_humidity_2m[hIdx] || 50;
            countHumidity++;

            const hProb = weatherData.hourly.precipitation_probability[hIdx] || 0;
            if (hProb > maxPrecipProb) maxPrecipProb = hProb;

            if (i === 12) midDayWeatherCode = weatherData.hourly.weather_code[hIdx];

            // Snapshots
            if (i === 8) vis08 = hVisibility;
            if (i === 12) vis12 = hVisibility;
            if (i === 16) vis16 = hVisibility;
        }

        return {
            temperature: Math.round(maxTemp),
            windSpeed: Math.round(maxWindSpeed),
            windGusts: Math.round(maxGusts),
            precipitation: Math.round(totalPrecip * 10) / 10,
            maxPrecipHour: Math.round(maxPrecipHour * 10) / 10,
            snowfall: Math.round(totalSnowfall * 10) / 10,
            snowDepth: Math.round(maxSnowDepth * 100),
            weatherCode: midDayWeatherCode,
            windChill: Math.round(minApparentTemp),
            precipProb: maxPrecipProb,
            uvIndex: uvIndex,
            visibility: Math.round(minVisibility),
            visibilitySnapshots: {
                h08: Math.round(vis08),
                h12: Math.round(vis12),
                h16: Math.round(vis16)
            },
            humidity: countHumidity > 0 ? Math.round(sumHumidity / countHumidity) : 0,
            condition: totalPrecip > 0 ? (maxTemp <= 1 ? 'Snowy' : (totalSnowfall > totalPrecip / 2 ? 'Snowy' : 'Rainy')) : 'Clear/Cloudy',

            sunrise: formatTime(sunriseISO),
            sunset: formatTime(sunsetISO),
            avalancheRisk,
            anmSnowDepth,
            anmStationName,
            anmUpdatedAt,
            trailSnow: snowModelRes && snowModelRes.ok
                ? estimateTrailSnow(await snowModelRes.json(), date, altitude, snowReferenceAltitude, anmSnowDepth)
                : undefined
        };
    }
};
