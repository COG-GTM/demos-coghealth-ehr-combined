import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { pageOf, syntheticPatients } from './test/fixtures'
import { patientService } from './services/patientService'
import { logLogout } from './services/auditService'

vi.mock('./services/patientService', () => ({ patientService: { search: vi.fn(), getById: vi.fn() } }))
vi.mock('./services/auditService', () => ({ logLogout: vi.fn(), logPatientAccess: vi.fn() }))

describe('App', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/')
    vi.mocked(patientService.search).mockResolvedValue(pageOf(syntheticPatients))
    vi.mocked(patientService.getById).mockResolvedValue(syntheticPatients[0])
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders the dashboard with the shell, nav and status bar', async () => {
    render(<App />)
    expect(screen.getByText('CogHealth EHR')).toBeInTheDocument()
    expect(screen.getByText('Session: 15:00')).toBeInTheDocument()
    expect(screen.getByText('HIPAA Compliant')).toBeInTheDocument()
    expect(await screen.findByText('CRITICAL ALERTS (3)')).toBeInTheDocument()
  })

  it('routes to pages from the navigation bar', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getAllByRole('link', { name: /Lab Results/ })[0])
    expect(screen.getByText('Laboratory Results')).toBeInTheDocument()
    expect(window.location.pathname).toBe('/labs')
    await user.click(screen.getAllByRole('link', { name: /Vitals/ })[0])
    expect(screen.getByText('Vital Signs Flowsheet')).toBeInTheDocument()
  })

  it('searches patients globally and opens the selected chart', async () => {
    const user = userEvent.setup()
    render(<App />)
    const search = screen.getByPlaceholderText('Patient search...')
    await user.type(search, 'zz')
    expect(within(search.parentElement!.parentElement as HTMLElement).getByText('No patients found')).toBeInTheDocument()
    await user.clear(search)
    await user.type(search, 'j')
    expect(within(search.parentElement!.parentElement as HTMLElement).queryByText('Smith, John')).not.toBeInTheDocument()
    await user.type(search, 'oh')
    const dropdown = within(search.parentElement!.parentElement as HTMLElement)
    expect(dropdown.getByText('Johnson, Sarah')).toBeInTheDocument()
    await user.click(dropdown.getByText('Smith, John'))
    expect(window.location.pathname).toBe('/patients/1')
    expect(search).toHaveValue('')
    expect(await screen.findByText('Type 2 Diabetes Mellitus')).toBeInTheDocument()
    expect(patientService.getById).toHaveBeenCalledWith(1)
  })

  it('asks for confirmation before logging out and can be cancelled', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /Logout/ }))
    expect(screen.getByText('Confirm Logout')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('Confirm Logout')).not.toBeInTheDocument()
    expect(logLogout).not.toHaveBeenCalled()
  })

  it('warns before the session times out, resets on activity, and expires', () => {
    vi.useFakeTimers()
    render(<App />)
    act(() => vi.advanceTimersByTime(60_000))
    expect(screen.getByText('Session: 14:00')).toBeInTheDocument()
    fireEvent.click(window)
    expect(screen.getByText('Session: 15:00')).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(13 * 60_000))
    expect(screen.getByText('Session Timeout Warning')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Continue Session' }))
    expect(screen.queryByText('Session Timeout Warning')).not.toBeInTheDocument()

    act(() => vi.advanceTimersByTime(15 * 60_000))
    expect(screen.getByText('Session Expired')).toBeInTheDocument()
  })
})
