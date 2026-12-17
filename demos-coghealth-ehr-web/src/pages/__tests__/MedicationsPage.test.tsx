import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MedicationsPage from '../MedicationsPage'
import { renderWithRouter } from '../../test/renderWithRouter'

const orderRows = () => within(screen.getAllByRole('table')[0]).getAllByRole('row').slice(1)

describe('MedicationsPage', () => {
  it('preselects the controlled opioid order and shows its safety alerts', () => {
    renderWithRouter(<MedicationsPage />)
    expect(screen.getByText('Drug Interaction: Sertraline')).toBeInTheDocument()
    expect(screen.getByText('Increased risk of serotonin syndrome')).toBeInTheDocument()
    expect(screen.getByText('Geriatric Alert')).toBeInTheDocument()
  })

  it('filters orders by search text', async () => {
    const user = userEvent.setup()
    renderWithRouter(<MedicationsPage />)
    const total = orderRows().length
    await user.type(screen.getByPlaceholderText('Medication, patient, Rx#...'), 'lisinopril')
    expect(orderRows()).toHaveLength(1)
    expect(orderRows()[0]).toHaveTextContent('Lisinopril')
    await user.clear(screen.getByPlaceholderText('Medication, patient, Rx#...'))
    await user.type(screen.getByPlaceholderText('Medication, patient, Rx#...'), 'RX-2024-00152')
    expect(orderRows()[0]).toHaveTextContent('Atorvastatin')
    await user.clear(screen.getByPlaceholderText('Medication, patient, Rx#...'))
    expect(orderRows()).toHaveLength(total)
  })

  it('signs a pending order from the pending filter', async () => {
    const user = userEvent.setup()
    renderWithRouter(<MedicationsPage />)
    await user.click(screen.getByRole('button', { name: 'Pending' }))
    expect(orderRows().every((row) => !row.textContent?.includes('Lisinopril'))).toBe(true)
    const omeprazoleRow = orderRows().find((row) => row.textContent?.includes('Omeprazole'))!
    await user.click(within(omeprazoleRow).getByRole('button', { name: 'Sign' }))
    expect(screen.getByText('Omeprazole 20mg has been signed and sent to pharmacy.')).toBeInTheDocument()
  })

  it('restricts the list to controlled and discontinued orders', async () => {
    const user = userEvent.setup()
    renderWithRouter(<MedicationsPage />)
    await user.click(screen.getByRole('button', { name: 'Controlled' }))
    expect(orderRows().every((row) => !row.textContent?.includes('Metformin'))).toBe(true)
    expect(orderRows().some((row) => row.textContent?.includes('Hydrocodone'))).toBe(true)

    await user.click(screen.getAllByRole('button', { name: 'D/C' })[0])
    expect(orderRows().some((row) => row.textContent?.includes('Levothyroxine'))).toBe(true)
    expect(orderRows().every((row) => !row.textContent?.includes('Amlodipine'))).toBe(true)
  })

  it('sends a renewal and shows details for a newly selected order', async () => {
    const user = userEvent.setup()
    renderWithRouter(<MedicationsPage />)
    const lisinoprilRow = orderRows().find((row) => row.textContent?.includes('Lisinopril'))!
    await user.click(within(lisinoprilRow).getByRole('button', { name: 'Renew' }))
    expect(screen.getByText('Renewal request for Lisinopril has been sent to pharmacy.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'OK' }))

    await user.click(lisinoprilRow)
    expect(screen.getByText('ACE Inhibitor')).toBeInTheDocument()
    expect(screen.getByText('May increase risk of hyperkalemia')).toBeInTheDocument()
  })

  it('groups orders by patient and toggles a patient group', async () => {
    const user = userEvent.setup()
    renderWithRouter(<MedicationsPage />)
    await user.click(screen.getByRole('button', { name: 'By Patient' }))
    const header = screen.getByText('MRN001237').parentElement!
    expect(header).toHaveTextContent('+')
    await user.click(header)
    expect(header).toHaveTextContent('-')
    expect(screen.getAllByText(/Amlodipine/).length).toBeGreaterThan(0)
  })

  it('navigates to the patient chart from the order detail', async () => {
    const user = userEvent.setup()
    renderWithRouter(<MedicationsPage />)
    await user.click(screen.getByRole('button', { name: /Chart/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/patients/5')
  })
})
