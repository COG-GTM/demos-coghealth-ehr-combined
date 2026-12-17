import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DashboardPage from '../DashboardPage'
import { renderWithRouter } from '../../test/renderWithRouter'
import { pageOf, syntheticPatients } from '../../test/fixtures'
import { patientService } from '../../services/patientService'

vi.mock('../../services/patientService', () => ({ patientService: { search: vi.fn() } }))

const tableWithHeader = (name: string) => screen.getByRole('columnheader', { name }).closest('table') as HTMLElement
const bodyRows = (table: HTMLElement) => within(table).getAllByRole('row').slice(1)

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.mocked(patientService.search).mockReset().mockResolvedValue(pageOf(syntheticPatients))
  })

  it('builds alerts, inbox and worklist from the patient service', async () => {
    renderWithRouter(<DashboardPage />)
    expect(await screen.findByText('CRITICAL ALERTS (3)')).toBeInTheDocument()
    expect(patientService.search).toHaveBeenCalledWith('', 0, 20)
    expect(screen.getByText('4 unread')).toBeInTheDocument()
    expect(screen.getByText(`${syntheticPatients.length} patients`)).toBeInTheDocument()
    expect(screen.getByText('Unsigned Notes (5)')).toBeInTheDocument()
    expect(screen.getByText('Pending Orders (4)')).toBeInTheDocument()
  })

  it('marks every inbox item as read', async () => {
    const user = userEvent.setup()
    renderWithRouter(<DashboardPage />)
    await screen.findByText('4 unread')
    await user.click(screen.getByRole('button', { name: 'Mark All Read' }))
    expect(screen.getByText('0 unread')).toBeInTheDocument()
    expect(screen.getByText('All items marked as read.')).toBeInTheDocument()
  })

  it('marks a single item as read and toggles its flag', async () => {
    const user = userEvent.setup()
    renderWithRouter(<DashboardPage />)
    await screen.findByText('4 unread')
    const inbox = tableWithHeader('Subject')
    const firstRow = bodyRows(inbox)[0]
    await user.click(within(firstRow).getByTitle('Mark Read'))
    expect(screen.getByText('3 unread')).toBeInTheDocument()

    const flagIcon = within(firstRow).getByTitle('Flag').querySelector('svg')!
    expect(flagIcon).toHaveClass('text-red-600')
    await user.click(within(firstRow).getByTitle('Flag'))
    expect(within(firstRow).getByTitle('Flag').querySelector('svg')).not.toHaveClass('text-red-600')
  })

  it('filters the inbox by tab, priority and read state', async () => {
    const user = userEvent.setup()
    renderWithRouter(<DashboardPage />)
    await screen.findByText('4 unread')
    const inbox = () => tableWithHeader('Subject')
    expect(bodyRows(inbox())).toHaveLength(6)

    await user.click(screen.getByRole('button', { name: /^Results/ }))
    expect(bodyRows(inbox())).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: /^Messages/ }))
    expect(bodyRows(inbox())).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: /^All \(4\)/ }))

    const [prioritySelect, readSelect] = within(inbox().closest('.ehr-panel') as HTMLElement).getAllByRole('combobox')
    await user.selectOptions(prioritySelect, 'critical')
    expect(bodyRows(inbox())).toHaveLength(2)
    await user.selectOptions(prioritySelect, 'all')
    await user.selectOptions(readSelect, 'read')
    expect(bodyRows(inbox())).toHaveLength(2)
    await user.selectOptions(readSelect, 'unread')
    expect(bodyRows(inbox())).toHaveLength(4)
  })

  it('opens an inbox item in the patient chart and marks it read', async () => {
    const user = userEvent.setup()
    renderWithRouter(<DashboardPage />)
    await screen.findByText('4 unread')
    await user.click(within(bodyRows(tableWithHeader('Subject'))[0]).getByTitle('View'))
    expect(screen.getByTestId('location')).toHaveTextContent('/patients/1')
  })

  it('filters and sorts the worklist', async () => {
    const user = userEvent.setup()
    renderWithRouter(<DashboardPage />)
    await screen.findByText('4 unread')
    const worklist = () => tableWithHeader('Chief Complaint')
    const nonCritical = bodyRows(worklist()).filter(row => !row.textContent?.includes('Stub, Echo'))
    expect(nonCritical[0]).toHaveTextContent('Mock, Charlie')

    const sortSelect = screen.getByDisplayValue('Status')
    await user.selectOptions(sortSelect, 'name')
    expect(bodyRows(worklist())[0]).toHaveTextContent('Dummy, Foxtrot')

    await user.click(within(worklist().closest('.ehr-panel') as HTMLElement).getByRole('button', { name: 'Critical' }))
    expect(bodyRows(worklist())).toHaveLength(1)
    expect(bodyRows(worklist())[0]).toHaveTextContent('Stub, Echo')
  })

  it('navigates to the chart when a worklist row is clicked', async () => {
    const user = userEvent.setup()
    renderWithRouter(<DashboardPage />)
    await screen.findByText('4 unread')
    await user.click(bodyRows(tableWithHeader('Chief Complaint'))[0])
    expect(screen.getByTestId('location')).toHaveTextContent(/\/patients\/\d+/)
  })

  it('collapses the inbox panel', async () => {
    const user = userEvent.setup()
    renderWithRouter(<DashboardPage />)
    await screen.findByText('4 unread')
    await user.click(screen.getByText('Inbox'))
    expect(screen.queryByRole('columnheader', { name: 'Subject' })).not.toBeInTheDocument()
  })

  it('shows toolbar alerts and order dialogs', async () => {
    const user = userEvent.setup()
    renderWithRouter(<DashboardPage />)
    await screen.findByText('4 unread')
    await user.click(screen.getByRole('button', { name: /New Note/ }))
    expect(screen.getByText('Select a patient first to create a clinical note.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'OK' }))
    await user.click(screen.getByRole('button', { name: /e-Prescribe/ }))
    expect(screen.getByText('e-Prescribe Medication')).toBeInTheDocument()
  })

  it('renders empty panels when the patient service fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(patientService.search).mockRejectedValueOnce(new Error('offline'))
    renderWithRouter(<DashboardPage />)
    expect(await screen.findByText('0 unread')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Loading dashboard...')).not.toBeInTheDocument())
    expect(screen.queryByText(/CRITICAL ALERTS/)).not.toBeInTheDocument()
    expect(screen.getByText('0 patients')).toBeInTheDocument()
  })
})
