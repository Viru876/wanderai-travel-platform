/**
 * Render tests for PlanCard — Task 14.4
 *
 * Verifies the presentational card renders the plan's title, destination and
 * duration, and that pressing the like control invokes onLike with the plan id.
 *
 * Requirements: 9.4
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import PlanCard from '../components/PlanCard';

const samplePlan = {
  id: 'plan-42',
  title: 'Kyoto in Autumn',
  destination: 'Kyoto',
  country: 'Japan',
  duration: 5,
  budgetType: 'moderate',
  travelStyle: 'culture',
  likes: 3,
};

function renderCard(props = {}) {
  return render(
    <MemoryRouter>
      <PlanCard plan={samplePlan} {...props} />
    </MemoryRouter>
  );
}

describe('PlanCard', () => {
  it('renders the title, destination and duration', () => {
    renderCard();

    expect(screen.getByText('Kyoto in Autumn')).toBeInTheDocument();
    expect(screen.getByText('Kyoto, Japan')).toBeInTheDocument();
    expect(screen.getByText(/5 days/i)).toBeInTheDocument();
  });

  it('calls onLike with the plan id when the like button is pressed', () => {
    const onLike = vi.fn();
    renderCard({ onLike });

    fireEvent.click(screen.getByRole('button', { name: /like kyoto in autumn/i }));

    expect(onLike).toHaveBeenCalledTimes(1);
    expect(onLike).toHaveBeenCalledWith('plan-42');
  });

  it('renders a non-interactive like count when onLike is omitted', () => {
    renderCard();

    const likeButton = screen.getByRole('button', { name: /3 likes/i });
    expect(likeButton).toBeDisabled();
  });
});
