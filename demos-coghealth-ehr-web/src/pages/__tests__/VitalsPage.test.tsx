import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import VitalsPage from '../VitalsPage'

describe('VitalsPage', () => {
  it('renders the flowsheet header with the patient and all readings', () => {
    render(<VitalsPage />)
    expect(screen.getByText('Vital Signs Flowsheet')).toBeInTheDocument()
    expect(screen.getByText(/Smith, John \(MRN001234\) - 58yo M - Room 412A/)).toBeInTheDocument()
    expect(screen.getByText('8 readings displayed')).toBeInTheDocument()
    expect(screen.getByText('RN Smith')).toBeInTheDocument()
  })

  it('highlights critical values and leaves normal values unstyled', () => {
    render(<VitalsPage />)
    const criticalSystolic = screen.getByText('182').closest('td')!
    expect(criticalSystolic).toHaveStyle({ background: '#ffcccc' })
    const abnormalSystolic = screen.getByText('158').closest('td')!
    expect(abnormalSystolic).toHaveStyle({ background: '#fff3cd' })
    const normalSystolic = screen.getByText('138').closest('td')!
    expect(normalSystolic.getAttribute('style') ?? '').not.toContain('background')
  })

  it('formats temperatures to one decimal place and draws sparklines', () => {
    const { container } = render(<VitalsPage />)
    expect(screen.getAllByText('98.6').length).toBeGreaterThan(0)
    expect(screen.getAllByText('101.4').length).toBeGreaterThan(0)
    expect(container.querySelectorAll('polyline').length).toBe(8)
  })

  it('opens the reading detail modal when a cell is clicked', async () => {
    const user = userEvent.setup()
    render(<VitalsPage />)
    await user.click(screen.getByText('182'))
    expect(screen.getByText('Vital Signs Detail')).toBeInTheDocument()
    expect(screen.getByText('2024-01-17 14:00')).toBeInTheDocument()
    const close = screen.getAllByRole('button').find((b) => b.textContent === 'Close')!
    await user.click(close)
    expect(screen.queryByText('Vital Signs Detail')).not.toBeInTheDocument()
  })

  it('opens and cancels the record vitals form', async () => {
    const user = userEvent.setup()
    render(<VitalsPage />)
    await user.click(screen.getByRole('button', { name: /Record Vitals/ }))
    expect(screen.getByText('Record Vital Signs')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Additional notes...')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('Record Vital Signs')).not.toBeInTheDocument()
  })

  it('changes the time range selection', async () => {
    const user = userEvent.setup()
    render(<VitalsPage />)
    const select = screen.getByRole('combobox')
    await user.selectOptions(select, '7d')
    expect(select).toHaveValue('7d')
  })
})
