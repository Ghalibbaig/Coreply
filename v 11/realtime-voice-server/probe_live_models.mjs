import { spawn } from 'child_process';

const models = [
  'gemini-3.1-flash-live-preview',
  'gemini-2.5-flash-native-audio-latest',
  'gemini-2.5-flash-native-audio-preview-12-2025',
  'gemini-2.5-flash-native-audio-preview-09-2025',
];

for (const model of models) {
  console.log(`TEST_MODEL:${model}`);

  await new Promise((resolve) => {
    const child = spawn(process.execPath, ['min_live_test.mjs', model], {
      stdio: 'inherit',
      shell: false,
    });

    child.on('exit', () => resolve());
    child.on('error', () => resolve());
  });

  console.log(`TEST_DONE:${model}`);
}