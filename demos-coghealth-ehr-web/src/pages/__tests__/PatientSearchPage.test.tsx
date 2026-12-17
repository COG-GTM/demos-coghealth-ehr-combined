import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PatientSearchPage from '../PatientSearchPage'
import { renderWithRouter } from '../../test/renderWithRouter'
import { pageOf, syntheticPatients } from '../../test/fixtures'
import { patientService } from '../../services/patientService'

vi.mock('../../services/patientService', () => ({ patientService: { search: vi.fn() } }))

const resultRows = () => within(screen.getAllByRole('table')[0]).getAllByRole('row').slice(1)

describe('PatientSearchPage', () => {
  beforeEach(() => {
    vi.mocked(patientService.search).mockReset().mockResolvedValue(pageOf(syntheticPatients))
  })

  it('loads patients from the patient service on mount', async () => {
    renderWithRouter(<PatientSearchPage />)
    expect(await screen.findByText('TST000101')).toBeInTheDocument()
    expect(patientService.search).toHaveBeenCalledWith('', 0, 100)
    expect(resultRows()).toHaveLength(syntheticPatients.length)
  })

  it('searches by name and MRN', async () => {
    const user = userEvent.setup()
    renderWithRouter(<PatientSearchPage />)
    await screen.findByText('TST000101')
    await user.type(screen.getByPlaceholderText('Name, MRN, DOB, Phone...'), 'bravo')
    await user.click(screen.getByRole('button', { name: 'Find' }))
    expect(resultRows()).toHaveLength(1)
    expect(resultRows()[0]).toHaveTextContent('Sample, Bravo')

    await user.clear(screen.getByPlaceholderText('Name, MRN, DOB, Phone...'))
    await user.type(screen.getByPlaceholderText('Name, MRN, DOB, Phone...'), 'nobody')
    await user.click(screen.getByRole('button', { name: 'Find' }))
    expect(screen.getByText('No patients found')).toBeInTheDocument()
  })

  it('applies status filters, counts them, and clears them', async () => {
    const user = userEvent.setup()
    renderWithRouter(<PatientSearchPage />)
    await screen.findByText('TST000101')
    await user.click(screen.getByRole('checkbox', { name: 'INACTIVE' }))
    await user.click(screen.getByRole('checkbox', { name: 'DECEASED' }))
    await user.click(screen.getByRole('button', { name: 'Apply Filters' }))
    expect(resultRows()).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: /Clear \(2\)/ }))
    expect(resultRows()).toHaveLength(syntheticPatients.length)
  })

  it('filters by quick filters such as outstanding balance', async () => {
    const user = userEvent.setup()
    renderWithRouter(<PatientSearchPage />)
    await screen.findByText('TST000101')
    await user.click(screen.getByRole('checkbox', { name: 'Outstanding Balance' }))
    await user.click(screen.getByRole('button', { name: 'Apply Filters' }))
    expect(screen.getByText('No patients found')).toBeInTheDocument()
  })

  it('shows patient details on select and opens the chart', async () => {
    const user = userEvent.setup()
    renderWithRouter(<PatientSearchPage />)
    await user.click(await screen.findByText('TST000101'))
    expect(screen.getByText('Patient Details')).toBeInTheDocument()
    expect(screen.getByText(/Testville, TS 00001/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Open Chart/ }))
    expect(screen.getByTestId('location')).toHaveTextContent('/patients/101')
  })

  it('opens the chart on double click', async () => {
    const user = userEvent.setup()
    renderWithRouter(<PatientSearchPage />)
    await user.dblClick(await screen.findByText('TST000102'))
    expect(screen.getByTestId('location')).toHaveTextContent('/patients/102')
  })

  it('reports an error when patients fail to load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(patientService.search).mockRejectedValueOnce(new Error('offline'))
    renderWithRouter(<PatientSearchPage />)
    expect(await screen.findByText('Failed to load patients from server.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('No patients found')).toBeInTheDocument())
  })
})
