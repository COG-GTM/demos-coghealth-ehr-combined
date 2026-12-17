import type { Patient } from '../types'

export const syntheticPatients: Patient[] = [
  { id: 101, mrn: 'TST000101', firstName: 'Alpha', lastName: 'Tester', dateOfBirth: '1970-01-01', gender: 'MALE', active: true, phoneMobile: '555-0101', address: { street1: '1 Test St', city: 'Testville', state: 'TS', zipCode: '00001' } },
  { id: 102, mrn: 'TST000102', firstName: 'Bravo', lastName: 'Sample', dateOfBirth: '1980-02-02', gender: 'FEMALE', active: true, phoneHome: '555-0102' },
  { id: 103, mrn: 'TST000103', firstName: 'Charlie', lastName: 'Mock', dateOfBirth: '1990-03-03', gender: 'OTHER', active: false },
  { id: 104, mrn: 'TST000104', firstName: 'Delta', lastName: 'Fixture', dateOfBirth: '1960-04-04', gender: 'FEMALE', active: true, deceased: true },
  { id: 105, mrn: 'TST000105', firstName: 'Echo', lastName: 'Stub', dateOfBirth: '1955-05-05', gender: 'MALE', active: true },
  { id: 106, mrn: 'TST000106', firstName: 'Foxtrot', lastName: 'Dummy', dateOfBirth: '1985-06-06', gender: 'MALE', active: true },
]

export function pageOf(patients: Patient[]) {
  return { content: patients, totalElements: patients.length, totalPages: 1, size: patients.length, number: 0 }
}
