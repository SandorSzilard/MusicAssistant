import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { join } from 'node:path';

function flatten(value, prefix = '', output = {}) {
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === 'object' && !Array.isArray(child)) {
      flatten(child, path, output);
    } else {
      output[path] = child;
    }
  }
  return output;
}

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(path) : [path];
  });
}

test('all translation files contain the complete English key structure', () => {
  const languages = ['en', 'de', 'hu', 'ro'];
  const translations = languages.map((language) => ({
    language,
    json: JSON.parse(readFileSync(`public/i18n/${language}.json`, 'utf8'))
  }));
  const englishKeys = Object.keys(flatten(translations[0].json)).sort();
  const englishLeaves = flatten(translations[0].json);
  for (const [key, value] of Object.entries(englishLeaves)) {
    assert.equal(typeof value, 'string', `en.json translation ${key} is not text`);
    assert.notEqual(value.trim(), '', `en.json translation ${key} is empty`);
  }

  for (const { language, json } of translations) {
    const localeLeaves = flatten(json);
    assert.deepEqual(
      Object.keys(localeLeaves).sort(),
      englishKeys,
      `${language}.json has a different key structure`
    );
    if (language !== 'en') {
      for (const [key, value] of Object.entries(localeLeaves)) {
        assert.notEqual(value, '*not translated*', `${language}.json translation ${key} must not remain a placeholder`);
      }
    }
  }
});

test('all statically referenced translation keys exist in English', () => {
  const english = JSON.parse(readFileSync('public/i18n/en.json', 'utf8'));
  const englishKeys = new Set(Object.keys(flatten(english)));
  const files = sourceFiles('src/app').filter((file) => /\.(html|ts)$/.test(file) && !file.endsWith('.spec.ts'));
  const missing = [];

  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/['"]((?:brand|tabs|common|app|shortcuts|library|practice|live|midi|settings|status)\.(?:[\w-]+(?:\.[\w-]+)*))['"]/g)) {
      if (!englishKeys.has(match[1])) {
        missing.push(`${file}: ${match[1]}`);
      }
    }
  }

  assert.deepEqual(missing, [], 'source references missing English translation keys');
});
