import test from 'node:test';
import assert from 'node:assert/strict';

import {
  dmyToIsoDate,
  isoToDmyDate,
  isValidIsoDate,
  validatePatientForm,
  createEmptyPatientForm,
} from '../src/components/patient/patient-utils.ts';
import {
  formatIsoDate,
  isSlotPassed,
  classifyDiagnosticRow,
  parseAllergyText,
  serializeAllergyGroups,
  parseAppointmentStartDate,
  computeReminderDate,
} from '../src/utils/clinical-pure.ts';

test('DMY <-> ISO date conversion and validation', () => {
  assert.equal(isoToDmyDate('1990-05-20T00:00:00.000Z'), '20-05-1990');
  assert.equal(dmyToIsoDate('20-05-1990'), '1990-05-20');
  assert.equal(dmyToIsoDate('5/3/2022'), '2022-03-05');
  assert.equal(dmyToIsoDate('31-02-2025'), null);
  assert.equal(dmyToIsoDate('2025-05-20'), null);
  assert.equal(isValidIsoDate('1990-05-20'), true);
  assert.equal(isValidIsoDate('2099-01-01'), false);
  assert.equal(isValidIsoDate('1899-12-31'), false);
});

test('validatePatientForm validates required fields and converts DOB to ISO', () => {
  const empty = createEmptyPatientForm();
  assert.ok(validatePatientForm(empty).error);

  const valid = validatePatientForm({
    ...empty,
    fullName: 'Nguyễn Văn A',
    dateOfBirth: '20-05-1990',
    identityNumber: '079090001234',
    phoneNumber: '0901234567',
    email: 'a@example.com',
  });
  assert.equal(valid.error, null);
  assert.equal(valid.payload?.dateOfBirth, '1990-05-20');

  const badDob = validatePatientForm({
    ...empty,
    fullName: 'Nguyễn Văn A',
    dateOfBirth: '31-02-1990',
    identityNumber: '079090001234',
    phoneNumber: '0901234567',
  });
  assert.ok(badDob.error);
});

test('formatIsoDate uses local calendar date and isSlotPassed checks today slots', () => {
  const localMorning = new Date(2026, 11, 15, 0, 30, 0); // 00:30 local
  assert.equal(formatIsoDate(localMorning), '2026-12-15');

  const now = new Date(2026, 11, 28, 10, 15, 0);
  assert.equal(isSlotPassed('1970-01-01T09:30:00.000Z', '2026-12-28', now), true);
  assert.equal(isSlotPassed('1970-01-01T10:30:00.000Z', '2026-12-28', now), false);
  assert.equal(isSlotPassed('1970-01-01T08:00:00.000Z', '2026-12-29', now), false);
  assert.equal(isSlotPassed('1970-01-01T23:00:00.000Z', '2026-12-27', now), true);
});

test('classifyDiagnosticRow categorizes ECG, X-Ray, Echo, and Lab accurately', () => {
  assert.equal(classifyDiagnosticRow({ modality: 'ECG' }), 'ecg');
  assert.equal(classifyDiagnosticRow({ serviceName: 'Đo điện tim 12 chuyển đạo' }), 'ecg');
  assert.equal(classifyDiagnosticRow({ serviceName: 'Chụp X-quang ngực thẳng' }), 'xray');
  assert.equal(classifyDiagnosticRow({ modality: 'ultrasound' }), 'echo');
  assert.equal(classifyDiagnosticRow({ serviceName: 'Tổng phân tích tế bào máu' }), 'lab');
});

test('parseAllergyText and serializeAllergyGroups round-trip and deduplicate', () => {
  const parsed = parseAllergyText('[DRUG] Penicillin, Aspirin; [FOOD] Tôm, tôm; [ENVIRONMENT] Phấn hoa');
  assert.deepEqual(parsed.DRUG, ['Penicillin', 'Aspirin']);
  assert.deepEqual(parsed.FOOD, ['Tôm']);
  assert.deepEqual(parsed.ENVIRONMENT, ['Phấn hoa']);
  assert.equal(
    serializeAllergyGroups(parsed),
    '[DRUG] Penicillin, Aspirin; [FOOD] Tôm; [ENVIRONMENT] Phấn hoa'
  );
  assert.equal(serializeAllergyGroups(parseAllergyText('')), '');
});

test('parseAppointmentStartDate and computeReminderDate handle UTC @db.Time and 1h lead', () => {
  const start = parseAppointmentStartDate('2026-12-28T00:00:00.000Z', '1970-01-01T09:30:00.000Z');
  assert.ok(start);
  assert.equal(start.getFullYear(), 2026);
  assert.equal(start.getMonth(), 11);
  assert.equal(start.getDate(), 28);
  assert.equal(start.getHours(), 9);
  assert.equal(start.getMinutes(), 30);

  const before = new Date(2026, 11, 28, 7, 0, 0).getTime();
  const reminder = computeReminderDate(start, before);
  assert.ok(reminder);
  assert.equal(reminder.getHours(), 8);
  assert.equal(reminder.getMinutes(), 30);

  const tooClose = new Date(2026, 11, 28, 8, 45, 0).getTime();
  assert.equal(computeReminderDate(start, tooClose), null);
});
