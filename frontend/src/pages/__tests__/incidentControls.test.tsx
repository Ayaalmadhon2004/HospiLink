import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '../../i18n';
import { IncidentCard } from '../../components/Incidents/IncidentCard';
import type { Incident } from '../../components/Incidents/incidentTypes';

const incident: Incident = {
  id: 'i1', code: 'INC-0091', title: 'Fire', type: 'FIRE', severity: 'LOW', status: 'ACTIVE',
  location: 'Bay', teams: 0, progress: 10, createdAt: new Date().toISOString(),
};

const renderCard = (canManage: boolean, onStatusChange = vi.fn().mockResolvedValue(undefined)) => {
  render(
    <IncidentCard incident={incident} updating={false} canManage={canManage} timeAgo={() => 'now'}
      onStatusChange={onStatusChange} onEdit={vi.fn()} onDelete={vi.fn()} />,
  );
  return onStatusChange;
};

describe('IncidentCard controls', () => {
  it('saves the progress once, when the slider is released', () => {
    const onStatusChange = renderCard(true);
    const slider = screen.getByRole('slider');
    fireEvent.change(slider, { target: { value: '30' } });
    fireEvent.change(slider, { target: { value: '60' } });
    expect(onStatusChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(slider);
    fireEvent.blur(slider);
    expect(onStatusChange).toHaveBeenCalledTimes(1);
    expect(onStatusChange).toHaveBeenCalledWith('i1', 'ACTIVE', 60);
  });

  it('offers no edit, delete or progress controls to a role the API would refuse', () => {
    renderCard(false);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  });
});
