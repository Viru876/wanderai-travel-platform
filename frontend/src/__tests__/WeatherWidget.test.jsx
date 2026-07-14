/**
 * Render tests for WeatherWidget — Task 14.4
 *
 * Verifies the widget renders the normalized weather object (location, rounded
 * temperature, condition) and degrades to an "unavailable" fallback when no
 * weather data is provided.
 *
 * Requirements: 9.4
 */

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import WeatherWidget from '../components/WeatherWidget';

const sampleWeather = {
  location: 'Kyoto, JP',
  temp: 22.6,
  feelsLike: 21.4,
  condition: 'Clear',
  description: 'clear sky',
  humidity: 55,
  windSpeed: 3.2,
};

describe('WeatherWidget', () => {
  it('renders the location, rounded temperature and condition', () => {
    render(<WeatherWidget weather={sampleWeather} />);

    expect(screen.getByText('Kyoto, JP')).toBeInTheDocument();
    // 22.6 rounds to 23.
    expect(screen.getByText('23°')).toBeInTheDocument();
    expect(screen.getByText('Clear')).toBeInTheDocument();
  });

  it('shows the unavailable fallback when weather is null', () => {
    render(<WeatherWidget weather={null} />);

    expect(screen.getByText(/weather unavailable/i)).toBeInTheDocument();
  });
});
