/**
 * WanderAI — WeatherWidget ("Golden Hour Travel" redesign)
 *
 * A glass card that presents the normalized weather object returned by the
 * backend Weather_Service (`/api/weather`). It is purely presentational: it maps
 * the provider-agnostic condition string to an appropriate Lucide icon, shows
 * the headline temperature with supporting detail (feels-like, humidity, wind),
 * and renders an optional 5-day forecast strip when `forecast` is present.
 *
 * Dynamic condition theming
 * --------------------------
 * The card's background is no longer a static dark surface — it now paints a
 * gradient that matches the current `condition` (Clear/Clouds/Rain/Snow/...),
 * layered on top of `.glass-card` via an inline `backgroundImage`. Clear skies
 * use a bright sunny gradient, which is light enough that body text flips to a
 * dark navy palette for contrast (see the `isBright` flag below) — every other
 * condition keeps the usual light text.
 *
 * Each condition also gets a small, tasteful CSS-only animation layered behind
 * the headline (a slow-spinning sun, drifting clouds, or falling raindrops),
 * plus a one-line contextual travel tip under the description.
 *
 * The widget degrades gracefully: when `weather` is null/undefined or
 * `weather.temp` is null it shows a muted "weather unavailable" state rather
 * than crashing, matching the design's error-handling table for unknown
 * locations. OpenWeather icon artwork is used as fallback imagery when a
 * matching Lucide glyph is not available.
 *
 * Props (UNCHANGED — do not alter this contract, PlanDetail.jsx depends on it):
 *   - weather {object|null} Normalized shape:
 *       { location, temp, feelsLike, condition, description, icon, humidity,
 *         windSpeed, forecast?: [{ date, temp, condition, icon }] }
 *
 * Author: Virendra Singh <shekhawatvirendrasingh876@gmail.com>
 * Plan Smarter. Travel Better. Powered by AI.
 */

import {
  Sun,
  Cloud,
  CloudRain,
  CloudSnow,
  CloudLightning,
  CloudFog,
  CloudDrizzle,
  Droplets,
  Wind,
  Thermometer,
  CloudOff,
} from 'lucide-react';

/** Build the OpenWeather artwork URL used as fallback imagery. */
const iconUrl = (icon) => `https://openweathermap.org/img/wn/${icon}@2x.png`;

/**
 * Map an OpenWeather `condition` (e.g. "Rain", "Clouds") to a Lucide icon.
 * Falls back to a generic cloud for unrecognized conditions.
 * @param {string} [condition]
 * @returns {React.ComponentType}
 */
function iconForCondition(condition) {
  switch ((condition ?? '').toLowerCase()) {
    case 'clear':
      return Sun;
    case 'clouds':
      return Cloud;
    case 'rain':
      return CloudRain;
    case 'drizzle':
      return CloudDrizzle;
    case 'snow':
      return CloudSnow;
    case 'thunderstorm':
      return CloudLightning;
    case 'mist':
    case 'fog':
    case 'haze':
    case 'smoke':
      return CloudFog;
    default:
      return Cloud;
  }
}

/**
 * Resolve the dynamic gradient theme + animation key for a given condition.
 * `isBright` flags conditions whose background is light enough that the
 * card needs to flip to dark text for contrast (currently just "Clear").
 * @param {string} [condition]
 * @returns {{ gradient: string, isBright: boolean, key: 'clear'|'clouds'|'rain'|'snow'|'default' }}
 */
function themeForCondition(condition) {
  const c = (condition ?? '').toLowerCase();

  if (c === 'clear') {
    return { gradient: 'linear-gradient(135deg, #fbbf24, #f97316)', isBright: true, key: 'clear' };
  }
  if (['clouds', 'mist', 'fog', 'haze', 'smoke'].includes(c)) {
    return { gradient: 'linear-gradient(135deg, #64748b, #334155)', isBright: false, key: 'clouds' };
  }
  if (['rain', 'drizzle', 'thunderstorm'].includes(c)) {
    return { gradient: 'linear-gradient(135deg, #0c1445, #1e3a5f)', isBright: false, key: 'rain' };
  }
  if (c === 'snow') {
    return { gradient: 'linear-gradient(135deg, #38bdf8, #0891b2)', isBright: false, key: 'snow' };
  }
  return { gradient: 'linear-gradient(135deg, #0f172a, #1e1b4b)', isBright: false, key: 'default' };
}

/**
 * A short, encouraging travel tip that matches the current condition.
 * @param {'clear'|'clouds'|'rain'|'snow'|'default'} themeKey
 * @returns {string}
 */
function travelTipForTheme(themeKey) {
  switch (themeKey) {
    case 'clear':
      return 'Perfect for travel! ☀️';
    case 'clouds':
      return 'Good travel weather 🌥️';
    case 'rain':
      return 'Pack an umbrella! 🌧️';
    case 'snow':
      return 'Bundle up and enjoy the snow! ❄️';
    default:
      return 'Check the forecast before you go.';
  }
}

/**
 * Small, decorative, CSS-only weather flourish layered behind the headline.
 * Purely presentational (aria-hidden, pointer-events-none) and never blocks
 * or overlaps readable text — callers stack their content at a higher z-index.
 * @param {{ themeKey: 'clear'|'clouds'|'rain'|'snow'|'default', isBright: boolean }} props
 */
function WeatherAnimation({ themeKey, isBright }) {
  if (themeKey === 'clear') {
    return (
      <div
        className="pointer-events-none absolute inset-0 z-0 flex items-center justify-end overflow-hidden pr-1"
        aria-hidden="true"
      >
        <Sun
          size={88}
          className="animate-spin-slow"
          style={{ opacity: isBright ? 0.22 : 0.35 }}
          color={isBright ? '#0f172a' : '#fef3c7'}
        />
      </div>
    );
  }

  if (themeKey === 'clouds') {
    return (
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
        <Cloud
          size={26}
          className="animate-cloud-drift absolute"
          style={{ top: '10%', right: '20%', opacity: 0.3, animationDelay: '0s' }}
        />
        <Cloud
          size={18}
          className="animate-cloud-drift absolute"
          style={{ top: '40%', right: '6%', opacity: 0.22, animationDelay: '3s' }}
        />
        <Cloud
          size={14}
          className="animate-cloud-drift absolute"
          style={{ top: '60%', right: '30%', opacity: 0.18, animationDelay: '6s' }}
        />
      </div>
    );
  }

  if (themeKey === 'rain') {
    return (
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden="true">
        {/* Scoped keyframes for the falling-rain flourish — index.css has no
            equivalent utility, so a tiny local <style> block covers it. */}
        <style>{`
          @keyframes rain-fall {
            0% { transform: translateY(-10px); opacity: 0; }
            50% { opacity: 1; }
            100% { transform: translateY(30px); opacity: 0; }
          }
          .wanderai-raindrop {
            animation: rain-fall 1s linear infinite;
          }
        `}</style>
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="wanderai-raindrop absolute"
            style={{
              top: 0,
              right: `${8 + i * 12}%`,
              width: '2px',
              height: '18px',
              background: 'linear-gradient(180deg, rgba(186,230,253,0.85), rgba(186,230,253,0))',
              animationDelay: `${i * 0.18}s`,
            }}
          />
        ))}
      </div>
    );
  }

  return null;
}

/**
 * A single labelled metric (feels-like / humidity / wind). `dark` flips the
 * palette to navy tones for the bright "Clear" gradient background.
 * @param {{ icon: React.ComponentType, label: string, value: React.ReactNode, dark?: boolean }} props
 */
function Metric({ icon: Icon, label, value, dark }) {
  const iconColor = dark ? '#0f172a' : 'var(--sunset-orange)';
  const labelColor = dark ? 'rgba(15, 23, 42, 0.65)' : 'var(--text-muted)';
  const valueColor = dark ? '#0f172a' : 'var(--text-primary)';

  return (
    <div className="flex items-center gap-2">
      <Icon size={16} color={iconColor} aria-hidden="true" />
      <div className="flex flex-col leading-tight">
        <span className="text-xs" style={{ color: labelColor }}>
          {label}
        </span>
        <span className="text-sm font-medium" style={{ color: valueColor }}>
          {value}
        </span>
      </div>
    </div>
  );
}

/**
 * Real-time weather card.
 * @param {{ weather: object|null }} props
 * @returns {JSX.Element}
 */
export default function WeatherWidget({ weather }) {
  // Graceful empty state — no data or an unknown location.
  if (!weather || weather.temp == null) {
    return (
      <div
        className="glass-card flex flex-col items-center justify-center gap-2 p-6 text-center"
        role="status"
      >
        <CloudOff size={28} color="var(--sunset-amber)" style={{ opacity: 0.55 }} aria-hidden="true" />
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Weather unavailable
        </p>
      </div>
    );
  }

  const {
    location,
    temp,
    feelsLike,
    condition,
    description,
    icon,
    humidity,
    windSpeed,
    forecast,
  } = weather;

  const ConditionIcon = iconForCondition(condition);
  const theme = themeForCondition(condition);
  const { isBright } = theme;
  const travelTip = travelTipForTheme(theme.key);

  const textPrimaryColor = isBright ? '#0f172a' : 'var(--text-primary)';
  const textMutedColor = isBright ? 'rgba(15, 23, 42, 0.7)' : 'var(--text-muted)';
  const dividerColor = isBright ? 'rgba(15, 23, 42, 0.18)' : 'var(--border-glass)';
  const fallbackIconColor = isBright ? '#0f172a' : 'var(--sunset-amber)';

  return (
    <div
      className="glass-card relative overflow-hidden p-5"
      style={{ backgroundImage: theme.gradient }}
      aria-label={`Weather for ${location ?? 'destination'}`}
    >
      {/* Decorative, condition-matched CSS animation — purely presentational */}
      <WeatherAnimation themeKey={theme.key} isBright={isBright} />

      {/* Foreground content sits above the decorative flourish */}
      <div className="relative z-10">
        {/* Header: location + condition */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium" style={{ color: textMutedColor }}>
              {location ?? 'Destination'}
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-5xl font-bold" style={{ color: textPrimaryColor }}>
                {Math.round(temp)}°
              </span>
              {condition && (
                <span
                  className={isBright ? 'text-sm font-medium' : 'text-sm font-medium gradient-text'}
                  style={isBright ? { color: '#0f172a' } : undefined}
                >
                  {condition}
                </span>
              )}
            </div>
            {description && (
              <p className="mt-0.5 text-sm capitalize" style={{ color: textMutedColor }}>
                {description}
              </p>
            )}
            <p className="mt-1.5 text-xs font-medium" style={{ color: textPrimaryColor, opacity: 0.85 }}>
              {travelTip}
            </p>
          </div>

          {/* Prefer the mapped Lucide glyph; provider art is a graceful fallback. */}
          <div className="shrink-0" aria-hidden="true">
            {icon ? (
              <img
                src={iconUrl(icon)}
                alt=""
                width={64}
                height={64}
                className="h-16 w-16"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : (
              <ConditionIcon size={56} color={fallbackIconColor} />
            )}
          </div>
        </div>

        {/* Supporting metrics */}
        <div
          className="mt-4 grid grid-cols-3 gap-3 border-t pt-4"
          style={{ borderColor: dividerColor }}
        >
          {feelsLike != null && (
            <Metric
              icon={Thermometer}
              label="Feels like"
              value={`${Math.round(feelsLike)}°`}
              dark={isBright}
            />
          )}
          {humidity != null && (
            <Metric icon={Droplets} label="Humidity" value={`${humidity}%`} dark={isBright} />
          )}
          {windSpeed != null && (
            <Metric icon={Wind} label="Wind" value={`${windSpeed} m/s`} dark={isBright} />
          )}
        </div>

        {/* Optional 5-day forecast strip */}
        {Array.isArray(forecast) && forecast.length > 0 && (
          <div
            className="mt-4 grid grid-cols-5 gap-2 border-t pt-4"
            style={{ borderColor: dividerColor }}
          >
            {forecast.slice(0, 5).map((day, index) => {
              const DayIcon = iconForCondition(day.condition);
              return (
                <div
                  key={day.date ?? index}
                  className="flex flex-col items-center gap-1 text-center"
                >
                  <span
                    className="text-[11px]"
                    style={{ color: isBright ? 'rgba(15, 23, 42, 0.65)' : 'var(--text-warm)' }}
                  >
                    {day.date ?? '--'}
                  </span>
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-full"
                    style={{ backgroundColor: 'rgba(249, 115, 22, 0.08)' }}
                  >
                    {day.icon ? (
                      <img
                        src={iconUrl(day.icon)}
                        alt={day.condition ?? ''}
                        width={28}
                        height={28}
                        className="h-7 w-7"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    ) : (
                      <DayIcon size={20} color="var(--sunset-orange)" aria-hidden="true" />
                    )}
                  </div>
                  <span className="text-xs font-semibold" style={{ color: textPrimaryColor }}>
                    {day.temp != null ? `${Math.round(day.temp)}°` : '--'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
