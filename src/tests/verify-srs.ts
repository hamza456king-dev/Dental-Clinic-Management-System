import assert from 'node:assert/strict';
import {
  addDec,
  subDec,
  mulDec,
  divDec,
  cmpDec,
  formatDecimalString,
  calculateTargetPrice,
  calculateMarginPercent,
} from '../lib/decimal.ts';
import { computeLotUnitCost } from '../services/costing.ts';
import { getPermissionsForRole } from '../middleware/auth.ts';
import { formatMoney } from '../i18n/translations.ts';
import { isValidEmail, isValidPhone, validatePasswordPolicy } from '../lib/passwordPolicy.ts';

// 1. Material Unit Cost & Consumption: 30 USD / 4g pack => 7.500000 USD/g; consume 0.3g => 2.2500 USD
const lotUnitCost = computeLotUnitCost({
  lineTotal: '30.0000',
  allocatedExtraCost: '0.0000',
  lineDiscount: '0.0000',
  totalBaseUnits: '4.0000',
});
assert.equal(lotUnitCost, '7.500000');
const consumedCost = mulDec(lotUnitCost, '0.3000', 4);
assert.equal(consumedCost, '2.2500');

// 2. Direct Labor: 20 USD/hr for 30 min => 10.0000 USD
const laborCost = mulDec('20.0000', divDec('30', '60', 6), 4);
assert.equal(laborCost, '10.0000');

// 3. Target Margin Pricing: Cost 23 USD, Target Margin 40% => 38.3333 USD
const targetPrice = calculateTargetPrice('23.0000', '40');
assert.equal(targetPrice, '38.3333');
assert.throws(() => calculateTargetPrice('23.0000', '100'), /less than 100%/);

// 4. Execution Profit & Margin: Revenue 45 USD, Cost 23 USD => Profit 22.0000 USD, Margin 48.89%
const profit = subDec('45.0000', '23.0000', 4);
assert.equal(profit, '22.0000');
const margin = calculateMarginPercent(profit, '45.0000');
assert.equal(margin, '48.89');
assert.equal(calculateMarginPercent('10.0000', '0.0000'), null);

// 5. Partial Payment Balance: Invoice 100 - Payment 35 => Balance 65.0000
const balanceDue = subDec('100.0000', '35.0000', 4);
assert.equal(balanceDue, '65.0000');

// 6. Unified FX Reporting Conversion: 1,350,000 SYP * 0.000074 => 99.9000 USD
const reportingUsd = mulDec('1350000', '0.000074', 4);
assert.equal(reportingUsd, '99.9000');

// 7. BigInt Precision Beyond IEEE-754 Safe Integer Limit (SYP large ledger sums)
const largeSyp = '9007199254740993123.0000'; // > Number.MAX_SAFE_INTEGER (9007199254740991)
assert.equal(formatDecimalString(largeSyp, 0, true), '9,007,199,254,740,993,123');
assert.equal(formatMoney(largeSyp, 'SYP'), '9,007,199,254,740,993,123 SYP');
assert.equal(formatMoney('1234.5678', 'USD'), '$1,234.57');
assert.equal(cmpDec('-25.5000', '0') < 0, true);

// 8. Weighted / Extra-Cost Lot Unit Cost: (100 + 20 - 10) / 22 => 5.000000
const extraLotCost = computeLotUnitCost({
  lineTotal: '100',
  allocatedExtraCost: '20',
  lineDiscount: '10',
  totalBaseUnits: '22',
});
assert.equal(extraLotCost, '5.000000');
assert.equal(addDec('2.2500', '10.0000', 4), '12.2500');

// 9. RBAC Isolation Check: Receptionist cannot read/write clinical notes or approve executions or change FX
const receptionistPerms = new Set(getPermissionsForRole('receptionist'));
assert.equal(receptionistPerms.has('clinical:read'), false);
assert.equal(receptionistPerms.has('clinical:write'), false);
assert.equal(receptionistPerms.has('execution:approve'), false);
assert.equal(receptionistPerms.has('finance:fx'), false);
assert.equal(receptionistPerms.has('appointments:manage'), true);

const dentistPerms = new Set(getPermissionsForRole('dentist'));
assert.equal(dentistPerms.has('clinical:write'), true);
assert.equal(dentistPerms.has('execution:approve'), true);
assert.equal(dentistPerms.has('finance:fx'), false);

// 10. Auth Password Policy & Input Validation Checks
assert.equal(validatePasswordPolicy('abc').isValid, false);
assert.equal(validatePasswordPolicy('Abcdefg1').isValid, false); // missing special char
assert.equal(validatePasswordPolicy('Abcdef1!').isValid, true);
assert.equal(validatePasswordPolicy('DentalOS#2026').tier, 'strong');
assert.equal(isValidEmail('dr.sara@clinic.com'), true);
assert.equal(isValidEmail('invalid-email'), false);
assert.equal(isValidPhone('+963 944 123 456'), true);
assert.equal(isValidPhone('12'), false);

console.log('Dental Clinic OS Unit, Auth Policy & Decimal Verification Suite: ALL CHECKS PASSED');
