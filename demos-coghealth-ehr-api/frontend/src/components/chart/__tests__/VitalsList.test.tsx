import { cloneElement, type ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { VitalsList } from '../VitalsList'
import type { Vital } from '../../../types'

vi.mock('recharts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('recharts')>()),
  ResponsiveContainer: ({ children }: { children: ReactElement<{ width?: number; height?: number }> }) =>
    cloneElement(children, { width: 600, height: 240 }),
}))

const vitals: Vital[] = [
  {
    id: 2, patientId: 1, recordedAt: '2024-03-02T10:30:00',
    bloodPressureSystolic: 185, bloodPressureDiastolic: 95, heartRate: 55, temperature: 98.6,
    oxygenSaturation: 97, respiratoryRate: 16, height: 70, weight: 180, bmi: 25.8, painLevel: 0,
  },
  {
    id: 1, patientId: 1, recordedAt: '2024-03-01T08:00:00',
    bloodPressureSystolic: 120, bloodPressureDiastolic: 80, heartRate: 72, temperature: 101,
    oxygenSaturation: 89, respiratoryRate: 18, weight: 182,
  },
]

const historyRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1)

describe('VitalsList', () => {
  it('renders the latest vitals with status colouring', () => {
    render(<VitalsList vitals={vitals} />)
    expect(screen.getByText('Vital Signs')).toBeInTheDocument()
    expect(screen.getByText('Latest Vitals - 03/02/2024 10:30 AM')).toBeInTheDocument()

    const bp = screen.getByText('Blood Pressure', { selector: 'div' }).parentElement!
    expect(bp).toHaveClass('bg-danger-100')
    expect(within(bp).getByText('185/95')).toBeInTheDocument()

    const hr = screen.getByText('Heart Rate', { selector: 'div' }).parentElement!
    expect(hr).toHaveClass('bg-warning-50')

    const temp = screen.getByText('Temperature', { selector: 'div' }).parentElement!
    expect(temp).toHaveClass('bg-white')
  })

  it('lists every reading in the history table with abnormal values highlighted', () => {
    render(<VitalsList vitals={vitals} />)
    const rows = historyRows()
    expect(rows).toHaveLength(2)
    expect(within(rows[0]).getByText('185/95')).toHaveClass('font-bold')
    expect(within(rows[1]).getByText('101')).toHaveClass('text-danger-600')
    expect(within(rows[1]).getByText('89%')).toHaveClass('font-bold')
    expect(within(rows[1]).getAllByText('--')).toHaveLength(1)
  })

  it('switches the trend chart between blood pressure and a single vital', async () => {
    const user = userEvent.setup()
    const { container } = render(<VitalsList vitals={vitals} />)
    const select = screen.getByRole('combobox')
    expect(select).toHaveValue('bloodPressure')
    expect(container.querySelectorAll('.recharts-line')).toHaveLength(2)
    expect(container.querySelector('.recharts-line-curve[stroke="#ef4444"]')).toBeInTheDocument()

    await user.selectOptions(select, 'heartRate')
    expect(container.querySelectorAll('.recharts-line')).toHaveLength(1)
    expect(container.querySelector('.recharts-line-curve[stroke="#ef4444"]')).not.toBeInTheDocument()
  })

  it('shows an empty state and opens the record modal when no vitals exist', async () => {
    const user = userEvent.setup()
    render(<VitalsList vitals={[]} onAdd={vi.fn()} />)
    expect(screen.getByText('No vital signs have been recorded for this patient')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    await user.click(screen.getAllByRole('button', { name: /Record Vitals/ })[0])
    expect(screen.getByText('Record Vital Signs')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Additional notes...')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('Record Vital Signs')).not.toBeInTheDocument()
  })

  it('hides the record button when no onAdd handler is provided', () => {
    render(<VitalsList vitals={vitals} />)
    expect(screen.queryByRole('button', { name: /Record Vitals/ })).not.toBeInTheDocument()
  })

  it('renders a compact summary of the latest reading', () => {
    render(<VitalsList vitals={vitals} compact />)
    expect(screen.getByText('Recent Vitals')).toBeInTheDocument()
    expect(screen.getByText('03/02/2024')).toBeInTheDocument()
    expect(screen.getByText('185/95 mmHg')).toHaveClass('font-bold')
    expect(screen.getByText('55 bpm')).toHaveClass('text-warning-600')
    expect(screen.getByText('97%')).toHaveClass('text-success-600')
    expect(screen.getByText('180 lbs')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('renders a compact empty message when there are no vitals', () => {
    render(<VitalsList vitals={[]} compact />)
    expect(screen.getByText('No vitals recorded')).toBeInTheDocument()
  })
})
