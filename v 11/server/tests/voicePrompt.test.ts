import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVoiceIdentityContext, buildVoiceSystemInstruction } from '../../utils/voicePrompt';

test('voice identity survives the server instruction limit with a long agent prompt', () => {
  const identity = buildVoiceIdentityContext({ name: 'Test Visitor', phone: '+60123456789' });
  const prompt = buildVoiceSystemInstruction(identity, 'Call policy', 'Agent instructions '.repeat(300), '', '');
  const sentToModel = prompt.slice(0, 2000);

  assert.match(sentToModel, /name="Test Visitor"/);
  assert.match(sentToModel, /phone="\+60123456789"/);
  assert.match(sentToModel, /Call policy/);
});

test('voice identity only includes details supplied by the visitor', () => {
  assert.equal(buildVoiceIdentityContext(), '');
  const identity = buildVoiceIdentityContext({ name: 'Test Visitor' });
  assert.match(identity, /name="Test Visitor"/);
  assert.doesNotMatch(identity, /phone=/);
});
