import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FoodAllocationStory } from '../components/FoodAllocationStory';

afterEach(cleanup);

describe('Interactive allocation story', () => {
  it('conserves supply and respects all centre demands at empty, partial, and full stock', () => {
    render(<FoodAllocationStory guided />);
    const slider = screen.getByRole('slider', { name: 'Available food stock in kilograms' });
    expect(screen.getByText('72 / 120 kg')).toBeInTheDocument();
    expect(screen.getByText('108 / 180 kg')).toBeInTheDocument();
    expect(screen.getByText('180 / 300 kg')).toBeInTheDocument();
    fireEvent.change(slider, { target: { value: '0' } });
    for (const demand of [120, 180, 300]) expect(screen.getByText(`0 / ${demand} kg`)).toBeInTheDocument();
    fireEvent.change(slider, { target: { value: '600' } });
    for (const demand of [120, 180, 300]) expect(screen.getByText(`${demand} / ${demand} kg`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset story' }));
    expect(slider).toHaveValue('360');
    expect(screen.getByRole('button', { name: /Verify stock/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('allows playback to be paused and stages to be selected without changing allocations', () => {
    render(<FoodAllocationStory guided />);
    fireEvent.click(screen.getByRole('button', { name: 'Pause allocation animation' }));
    expect(screen.getByRole('button', { name: 'Play allocation animation' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: /Find the split/ }));
    expect(screen.getByRole('button', { name: /Find the split/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('72 / 120 kg')).toBeInTheDocument();
  });
});
