import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PreferencesProvider } from '../components/PreferencesProvider';
import { ToastProvider } from '../components/ToastProvider';
import { AllocationEnginePage } from '../pages/AllocationEnginePage';
import { ResourceInventoryPage } from '../pages/ResourceInventoryPage';

describe('Multi-Commodity FEFO UI Integration', () => {
  it('renders FEFO inventory sort and nutritional metadata on ResourceInventoryPage', () => {
    render(
      <MemoryRouter>
        <PreferencesProvider>
          <ToastProvider>
            <ResourceInventoryPage />
          </ToastProvider>
        </PreferencesProvider>
      </MemoryRouter>
    );

    expect(screen.getByLabelText('Sort inventory')).toBeInTheDocument();
    expect(screen.getByText('FEFO Shelf Window')).toBeInTheDocument();
    expect(screen.getByText('Nutrition / kg')).toBeInTheDocument();
  });

  it('renders Multi-Commodity FEFO engine and requires auth before running backend solver', () => {
    render(
      <MemoryRouter>
        <PreferencesProvider>
          <ToastProvider>
            <AllocationEnginePage />
          </ToastProvider>
        </PreferencesProvider>
      </MemoryRouter>
    );

    const runBtn = screen.getByRole('button', { name: /Run Multi-Commodity FEFO/i });
    expect(runBtn).toBeInTheDocument();
    fireEvent.click(runBtn);
    expect(
      screen.getByText(/Sign in with an active FastAPI session to run OR-Tools multi-commodity FEFO optimization/i)
    ).toBeInTheDocument();
  });
});
