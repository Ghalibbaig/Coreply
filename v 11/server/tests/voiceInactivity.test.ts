import test from 'node:test';
import assert from 'node:assert/strict';
import { VoiceInactivity } from '../../utils/voiceInactivity';

test('reminds after 15 seconds and disconnects after 20 seconds of listening', () => {
  const timer = new VoiceInactivity();
  assert.equal(timer.tick(30_000, false), null);
  timer.assistantTurnEnded();
  assert.equal(timer.tick(30_000, false), null);
  assert.equal(timer.tick(44_999, false), null);
  assert.equal(timer.tick(45_000, false), 'remind');
  assert.equal(timer.tick(55_000, false), null);
  timer.assistantTurnStarted();
  timer.assistantTurnEnded();
  assert.equal(timer.tick(60_000, true), null);
  assert.equal(timer.tick(61_000, false), null);
  assert.equal(timer.tick(65_999, false), null);
  assert.equal(timer.tick(66_000, false), 'disconnect');
  assert.equal(timer.tick(70_000, false), null);
});

test('caller activity starts a fresh inactivity period, including after a reminder', () => {
  const timer = new VoiceInactivity();
  timer.assistantTurnEnded();
  timer.tick(0, false);
  assert.equal(timer.tick(15_000, false), 'remind');
  timer.userActivity();
  assert.equal(timer.tick(16_000, false), null);
  assert.equal(timer.tick(30_999, false), null);
  assert.equal(timer.tick(31_000, false), 'remind');
});

test('mute and assistant speech do not count as listening time', () => {
  const timer = new VoiceInactivity();
  timer.assistantTurnEnded();
  timer.tick(0, false);
  timer.tick(5_000, false);
  timer.tick(25_000, true);
  timer.tick(30_000, false);
  assert.equal(timer.tick(39_999, false), null);
  assert.equal(timer.tick(40_000, false), 'remind');
  timer.reset();
  assert.equal(timer.tick(90_000, false), null);
});

test('a normal assistant response starts a new listening period', () => {
  const timer = new VoiceInactivity();
  timer.assistantTurnEnded();
  timer.tick(0, false);
  timer.tick(12_000, false);
  timer.assistantTurnStarted();
  timer.assistantTurnEnded();
  timer.tick(20_000, false);
  assert.equal(timer.tick(34_999, false), null);
  assert.equal(timer.tick(35_000, false), 'remind');
});
