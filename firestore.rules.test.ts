import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const rulesText = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('Global safety net deny-all rule exists at top', () => {
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
});

test('Email spoofing guard enforces email_verified == true', () => {
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
});

test('Users collection blocks hard delete and restricts list to admin', () => {
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*?allow list: if isAdmin\(\);/);
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*?allow delete: if false;/);
});

test('Blocked or removed users cannot update their own profile', () => {
  assert.match(rulesText, /existing\(\)\.status == 'active'/);
});

test('Policies and activityLogs are admin-protected', () => {
  assert.match(rulesText, /match \/policies\/\{policyId\}[\s\S]*?allow create, update: if isAdmin\(\)/);
  assert.match(rulesText, /match \/activityLogs\/\{logId\}[\s\S]*?allow get: if isAdmin\(\)/);
});

test('Path variable hardening isValidId enforces length and regex', () => {
  assert.match(rulesText, /function isValidId\(id\)/);
  assert.match(rulesText, /id\.size\(\) <= 128/);
});
