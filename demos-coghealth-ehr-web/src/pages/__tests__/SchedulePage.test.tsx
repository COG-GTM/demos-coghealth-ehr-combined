import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SchedulePage from '../SchedulePage'
import { renderWithRouter } from '../../test/renderWithRouter'

const statText = (text: string) => screen.getByText((_, el) => el?.tagName === 'SPAN' && el.textContent === text)
const appointmentRows = () => within(screen.getAllByRole('table')[0]).getAllByRole('row').slice(1)

describe('SchedulePage', () => {
  it('summarises appointment counts by status', () => {
    renderWithRouter(<SchedulePage />)
    expect(statText('Total: 10')).toBeInTheDocument()
    expect(statText('Completed: 3')).toBeInTheDocument()
    expect(statText('In Progress: 1')).toBeInTheDocument()
    expect(statText('Waiting: 2')).toBeInTheDocument()
    expect(statText('Upcoming: 4')).toBeInTheDocument()
  })

  it('filters the appointment list by status tab', async () => {
    const user = userEvent.setup()
    renderWithRouter(<SchedulePage />)
    expect(appointmentRows()).toHaveLength(10)
    await user.click(screen.getByRole('button', { name: 'Completed' }))
    expect(appointmentRows()).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'Waiting' }))
    expect(appointmentRows()).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'In Progress' }))
    expect(appointmentRows()).toHaveLength(1)
  })

  it('checks in a planned patient and updates the waiting count', async () => {
    const user = userEvent.setup()
    renderWithRouter(<SchedulePage />)
    await user.click(screen.getAllByRole('button', { name: 'Check In' })[0])
    expect(screen.getByText('Garcia, Carlos has been checked in successfully.')).toBeInTheDocument()
    expect(statText('Waiting: 3')).toBeInTheDocument()
    expect(statText('Upcoming: 3')).toBeInTheDocument()
  })

  it('rooms an arrived patient', async () => {
    const user = userEvent.setup()
    renderWithRouter(<SchedulePage />)
    await user.click(screen.getByRole('button', { name: 'Room' }))
    expect(screen.getByText('Martinez, Ana has been roomed in Room 104.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'OK' }))
    expect(screen.queryByText('Patient Roomed')).not.toBeInTheDocument()
  })

  it('starts a visit and navigates to the patient chart', async () => {
    const user = userEvent.setup()
    renderWithRouter(<SchedulePage />)
    await user.click(screen.getAllByRole('button', { name: 'Start' })[0])
    expect(screen.getByTestId('location')).toHaveTextContent('/patients/5')
  })

  it('shows details for the selected appointment and opens the new appointment dialog', async () => {
    const user = userEvent.setup()
    renderWithRouter(<SchedulePage />)
    await user.click(screen.getByText('Lee, David'))
    expect(screen.getByText('MRN001242')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /New Appt/ }))
    expect(screen.getByText('Schedule New Appointment')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Search patient by name or MRN...')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('Schedule New Appointment')).not.toBeInTheDocument()
  })

  it('launches telehealth for an in-progress video visit', async () => {
    const user = userEvent.setup()
    renderWithRouter(<SchedulePage />)
    await user.click(screen.getByRole('button', { name: /Join/ }))
    expect(screen.getByText('Launching video visit...')).toBeInTheDocument()
  })
})
