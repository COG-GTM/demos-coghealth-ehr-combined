import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import PatientChartPage from '../PatientChartPage'
import { renderWithRouter } from '../../test/renderWithRouter'
import { syntheticPatients } from '../../test/fixtures'
import { patientService } from '../../services/patientService'
import { logPatientAccess } from '../../services/auditService'

vi.mock('../../services/patientService', () => ({ patientService: { getById: vi.fn() } }))
vi.mock('../../services/auditService', () => ({ logPatientAccess: vi.fn() }))

const renderChart = () => renderWithRouter(<PatientChartPage />, { path: '/patients/:id', route: '/patients/101' })

describe('PatientChartPage', () => {
  beforeEach(() => {
    vi.mocked(patientService.getById).mockReset().mockResolvedValue(syntheticPatients[0])
    vi.mocked(logPatientAccess).mockReset()
  })

  it('loads the patient from the route id and audits chart access', async () => {
    renderChart()
    expect(screen.getByText('Loading patient...')).toBeInTheDocument()
    expect(await screen.findByText('Type 2 Diabetes Mellitus')).toBeInTheDocument()
    expect(patientService.getById).toHaveBeenCalledWith(101)
    expect(logPatientAccess).toHaveBeenCalledWith('101', 'TST000101', 'Tester, Alpha')
  })

  it('collapses and expands the active problems panel', async () => {
    const user = userEvent.setup()
    renderChart()
    const header = await screen.findByText(/Active Problems \(2\)/)
    await user.click(header)
    expect(screen.queryByText('Type 2 Diabetes Mellitus')).not.toBeInTheDocument()
    await user.click(header)
    expect(screen.getByText('Type 2 Diabetes Mellitus')).toBeInTheDocument()
  })

  it('shows toolbar alerts and dialogs', async () => {
    const user = userEvent.setup()
    renderChart()
    await screen.findByText('Type 2 Diabetes Mellitus')
    await user.click(screen.getByRole('button', { name: /^Call$/ }))
    expect(screen.getByText('Initiating call to 555-0101...')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'OK' }))

    await user.click(screen.getAllByRole('button', { name: /e-Prescribe/ })[0])
    expect(screen.getByText('e-Prescribe Medication')).toBeInTheDocument()
  })

  it('switches tabs away from the summary', async () => {
    const user = userEvent.setup()
    renderChart()
    await screen.findByText('Type 2 Diabetes Mellitus')
    await user.click(screen.getByRole('button', { name: /^Encounters$/ }))
    expect(screen.queryByText('Type 2 Diabetes Mellitus')).not.toBeInTheDocument()
  })

  it('stays on the loading state when the patient cannot be fetched', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(patientService.getById).mockRejectedValueOnce(new Error('not found'))
    renderChart()
    await vi.waitFor(() => expect(console.error).toHaveBeenCalled())
    expect(screen.getByText('Loading patient...')).toBeInTheDocument()
    expect(logPatientAccess).not.toHaveBeenCalled()
  })
})
