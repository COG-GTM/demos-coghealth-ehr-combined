import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LabResultsPage from '../LabResultsPage'

describe('LabResultsPage', () => {
  it('summarises critical and abnormal counts across all panels', () => {
    render(<LabResultsPage />)
    expect(screen.getByText('Laboratory Results')).toBeInTheDocument()
    expect(screen.getByText('4 Critical')).toBeInTheDocument()
    expect(screen.getByText('6 panel(s) displayed')).toBeInTheDocument()
  })

  it('expands BMP and Cardiac panels by default and toggles a panel on click', async () => {
    const user = userEvent.setup()
    render(<LabResultsPage />)
    expect(screen.getByText('Potassium')).toBeInTheDocument()
    expect(screen.getByText('Troponin I')).toBeInTheDocument()
    expect(screen.queryByText('Platelets')).not.toBeInTheDocument()

    await user.click(screen.getByText('Complete Blood Count (CBC)'))
    expect(screen.getByText('Platelets')).toBeInTheDocument()

    await user.click(screen.getByText('Basic Metabolic Panel (BMP)'))
    expect(screen.queryByText('Potassium')).not.toBeInTheDocument()
  })

  it('filters to panels with critical results only', async () => {
    const user = userEvent.setup()
    render(<LabResultsPage />)
    const [statusSelect] = screen.getAllByRole('combobox')
    await user.selectOptions(statusSelect, 'critical')
    expect(screen.getByText('2 panel(s) displayed')).toBeInTheDocument()
    expect(screen.queryByText('Urinalysis')).not.toBeInTheDocument()

    await user.selectOptions(statusSelect, 'abnormal')
    expect(screen.getByText('5 panel(s) displayed')).toBeInTheDocument()
  })

  it('filters by patient and shows an empty state when nothing matches', async () => {
    const user = userEvent.setup()
    render(<LabResultsPage />)
    const [statusSelect, patientSelect] = screen.getAllByRole('combobox')
    await user.selectOptions(patientSelect, 'MRN001236')
    expect(screen.getByText('1 panel(s) displayed')).toBeInTheDocument()
    expect(screen.getByText('Urinalysis')).toBeInTheDocument()

    await user.selectOptions(statusSelect, 'critical')
    expect(screen.getByText('No lab results match the selected filters')).toBeInTheDocument()
  })

  it('opens the result detail modal with a critical value alert and closes it', async () => {
    const user = userEvent.setup()
    render(<LabResultsPage />)
    await user.click(screen.getByText('Potassium'))
    expect(screen.getByText('Lab Result Detail')).toBeInTheDocument()
    expect(screen.getByText('CRITICAL VALUE ALERT')).toBeInTheDocument()

    const footerClose = screen.getAllByRole('button').find((b) => b.textContent === 'Close')!
    await user.click(footerClose)
    expect(screen.queryByText('Lab Result Detail')).not.toBeInTheDocument()
  })

  it('does not show a critical alert for a normal result', async () => {
    const user = userEvent.setup()
    render(<LabResultsPage />)
    await user.click(screen.getByText('Sodium'))
    const dialogTitle = screen.getByText('Lab Result Detail')
    expect(dialogTitle).toBeInTheDocument()
    expect(screen.queryByText('CRITICAL VALUE ALERT')).not.toBeInTheDocument()
    const dateSelect = screen.getAllByRole('combobox')[2]
    await user.selectOptions(dateSelect, 'month')
    expect(within(dateSelect as HTMLElement).getByRole('option', { name: 'Past 30 Days' })).toHaveProperty('selected', true)
  })
})
